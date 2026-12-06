import { randomInt } from 'node:crypto';
import { fail, audit } from '../http.js';
import { quoteDelivery } from './delivery.js';

/** Transitions autorisées entre statuts. */
export const TRANSITIONS = {
  recue: ['en_attente', 'confirmee', 'annulee'],
  en_attente: ['confirmee', 'annulee'],
  confirmee: ['preparation', 'livreur_affecte', 'annulee'],
  preparation: ['livreur_affecte', 'annulee'],
  livreur_affecte: ['en_livraison', 'preparation', 'annulee'],
  en_livraison: ['livree', 'annulee'],
  livree: [],
  annulee: [],
};

const BUCKETS = ['full_available', 'reserved', 'in_delivery', 'delivered', 'empty_returned', 'consigned', 'damaged'];

/** Déplace des bouteilles d'un état à un autre ("exterieur" = hors stock) et trace le mouvement. */
export async function moveStock(c, { productId, quantity, source, destination, userId, orderId = null, note = null }) {
  for (const b of [source, destination])
    if (b !== 'exterieur' && !BUCKETS.includes(b)) fail(400, `Emplacement de stock inconnu : ${b}`);
  if (source === destination) fail(400, 'Origine et destination identiques');
  if (source !== 'exterieur') {
    const r = await c.query(`UPDATE stock SET ${source}=${source}-$1 WHERE product_id=$2 AND ${source}>=$1`, [quantity, productId]);
    if (!r.rowCount && !r.affectedRows) fail(409, 'Stock insuffisant');
  }
  if (destination !== 'exterieur')
    await c.query(`UPDATE stock SET ${destination}=${destination}+$1 WHERE product_id=$2`, [quantity, productId]);
  await c.query(
    `INSERT INTO stock_movements (product_id, quantity, source, destination, note, user_id, order_id) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [productId, quantity, source, destination, note, userId, orderId],
  );
}

const itemsOf = async (c, orderId) =>
  (await c.query('SELECT product_id, quantity FROM order_items WHERE order_id=$1 ORDER BY product_id', [orderId])).rows;

export async function createOrder(db, clientId, input) {
  const { rows: [existing] } = await db.query(
    'SELECT * FROM orders WHERE client_id=$1 AND idempotency_key=$2', [clientId, input.idempotency_key]);
  if (existing) return existing;

  const { rows: [address] } = await db.query(
    `SELECT a.latitude, a.longitude, z.active FROM addresses a JOIN zones z ON z.id=a.zone_id
     WHERE a.id=$1 AND a.user_id=$2`, [input.address_id, clientId]);
  if (!address) fail(404, 'Adresse introuvable');
  if (!address.active) fail(409, 'Zone temporairement indisponible');
  const deliveryQuote = await quoteDelivery({ latitude: address.latitude, longitude: address.longitude });

  return db.tx(async (c) => {
    const existing = await c.query('SELECT * FROM orders WHERE client_id=$1 AND idempotency_key=$2', [clientId, input.idempotency_key]);
    if (existing.rows[0]) return existing.rows[0];

    const { rows: [zone] } = await c.query(
      `SELECT z.* FROM addresses a JOIN zones z ON z.id=a.zone_id WHERE a.id=$1 AND a.user_id=$2`,
      [input.address_id, clientId]);
    if (!zone) fail(404, 'Adresse introuvable');
    if (!zone.active) fail(409, 'Zone temporairement indisponible');

    // Fusion des doublons, tri pour verrouiller le stock toujours dans le même ordre.
    const wanted = new Map();
    for (const i of input.items) wanted.set(i.product_id, (wanted.get(i.product_id) ?? 0) + i.quantity);
    const lines = [];
    for (const [productId, quantity] of [...wanted].sort((a, b) => a[0] - b[0])) {
      const { rows: [p] } = await c.query('SELECT price FROM products WHERE id=$1 AND active', [productId]);
      if (!p) fail(404, 'Produit indisponible');
      lines.push({ productId, quantity, price: p.price });
    }
    const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);

    let discount = 0;
    if (input.promo_code) {
      const { rows: [promo] } = await c.query(
        'SELECT discount FROM promo_codes WHERE code=$1 AND active AND (expires_at IS NULL OR expires_at>now())',
        [input.promo_code.toUpperCase()]);
      if (!promo) fail(400, 'Code promotionnel invalide');
      discount = Math.min(promo.discount, subtotal);
    }
    const total = subtotal + deliveryQuote.delivery_fee - discount;
    const code = String(randomInt(0, 10000)).padStart(4, '0');

    const { rows: [order] } = await c.query(
      `INSERT INTO orders (client_id, address_id, payment_method, subtotal, delivery_fee, discount, total, instructions, delivery_code, idempotency_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [clientId, input.address_id, input.payment_method, subtotal, deliveryQuote.delivery_fee, discount, total, input.instructions ?? null, code, input.idempotency_key]);
    for (const l of lines) {
      await c.query('INSERT INTO order_items VALUES ($1,$2,$3,$4)', [order.id, l.productId, l.quantity, l.price]);
      await moveStock(c, { productId: l.productId, quantity: l.quantity, source: 'full_available', destination: 'reserved', userId: clientId, orderId: order.id });
    }
    return order;
  });
}

async function lockOrder(c, id) {
  const { rows: [o] } = await c.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id]);
  if (!o) fail(404, 'Commande introuvable');
  return o;
}

/**
 * Change le statut d'une commande et applique les effets sur le stock.
 * `check` valide les droits sur la commande verrouillée.
 */
export async function changeStatus(db, orderId, next, userId, { check, driverId, reason, cash, emptiesReturned = 0 } = {}) {
  return db.tx(async (c) => {
    const o = await lockOrder(c, orderId);
    if (check) await check(o, c);
    const reassign = next === 'livreur_affecte' && o.status === 'livreur_affecte';
    if (!reassign && !TRANSITIONS[o.status].includes(next)) fail(409, `Passage impossible : ${o.status} → ${next}`);

    const prepaid = o.payment_method !== 'especes';
    if (prepaid && ['livreur_affecte', 'en_livraison'].includes(next) && o.payment_status !== 'paye')
      fail(409, 'Paiement mobile non confirmé');

    const items = await itemsOf(c, o.id);
    const move = async (source, destination) => {
      for (const i of items)
        await moveStock(c, { productId: i.product_id, quantity: i.quantity, source, destination, userId, orderId: o.id });
    };
    const set = { status: next };

    if (next === 'livreur_affecte') {
      const { rows: [d] } = await c.query(
        'SELECT 1 FROM drivers d JOIN users u ON u.id=d.user_id WHERE d.user_id=$1 AND d.available AND u.active', [driverId]);
      if (!d) fail(409, 'Livreur indisponible');
      set.driver_id = driverId;
    }
    if (next === 'preparation') set.driver_id = null;
    if (next === 'en_livraison') await move('reserved', 'in_delivery');
    if (next === 'annulee') {
      if (!reason) fail(400, 'Motif obligatoire');
      await move(o.status === 'en_livraison' ? 'in_delivery' : 'reserved', 'full_available');
      set.failure_reason = reason;
      if (o.payment_status === 'paye') set.payment_status = 'a_rembourser';
    }
    if (next === 'livree') {
      await move('in_delivery', 'delivered');
      const totalQty = items.reduce((s, i) => s + i.quantity, 0);
      if (emptiesReturned > totalQty) fail(400, 'Trop de bouteilles vides déclarées');
      if (emptiesReturned > 0)
        await moveStock(c, { productId: items[0].product_id, quantity: emptiesReturned, source: 'exterieur', destination: 'empty_returned', userId, orderId: o.id });
      if (o.payment_method === 'especes') {
        if (cash === undefined) fail(400, 'Montant encaissé obligatoire');
        set.cash_collected = cash;
        // Un encaissement partiel reste "en_attente" pour le rapprochement comptable.
        if (cash >= o.total) set.payment_status = 'paye';
        await c.query('INSERT INTO payments (order_id, method, amount, reference, status) VALUES ($1,$2,$3,$4,$5)',
          [o.id, 'especes', cash, `ESP-${o.id}`, 'encaisse']);
      }
      const { rows: [d] } = await c.query(
        `SELECT d.*, z.driver_fee FROM drivers d, addresses a JOIN zones z ON z.id=a.zone_id WHERE d.user_id=$1 AND a.id=$2`,
        [o.driver_id, o.address_id]);
      set.driver_commission = d.kind === 'salarie' ? 0
        : d.commission_type === 'fixe' ? d.commission_value
        : d.commission_type === 'pourcentage' ? Math.round(o.subtotal * d.commission_value / 100)
        : d.driver_fee;
      set.delivered_at = new Date().toISOString();
    }

    const keys = Object.keys(set);
    const { rows: [updated] } = await c.query(
      `UPDATE orders SET ${keys.map((k, i) => `${k}=$${i + 2}`).join(', ')} WHERE id=$1 RETURNING *`,
      [o.id, ...keys.map((k) => set[k])]);
    await audit(c, userId, 'statut_commande', `#${o.id} ${o.status} → ${next}`);
    return updated;
  });
}

import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { route, fail } from '../http.js';

/**
 * Notification serveur-à-serveur du prestataire de paiement.
 * Format générique : à adapter à la documentation de l'agrégateur retenu.
 */
export default function paymentRoutes({ db, webhookSecret, paymentGateway, authenticate }) {
  const r = Router();
  r.get('/methods', (req, res) => res.json({
    available_methods: ['especes', ...(paymentGateway?.supports('wave') ? ['wave'] : []),
      ...(paymentGateway?.supports('orange_money') ? ['orange_money'] : [])],
  }));
  r.post('/initiate', authenticate('client'), route(async (req, res) => {
    const { order_id } = z.object({ order_id: z.number().int().positive() }).parse(req.body);
    const { rows: [order] } = await db.query(
      'SELECT o.*, u.phone FROM orders o JOIN users u ON u.id=o.client_id WHERE o.id=$1 AND o.client_id=$2',
      [order_id, req.user.id]);
    if (!order) fail(404, 'Commande introuvable');
    if (order.payment_method === 'especes') fail(400, 'Cette commande est payable en espèces');
    if (order.status === 'annulee' || order.payment_status === 'paye') fail(409, 'Cette commande ne peut plus être payée');
    if (!paymentGateway?.supports(order.payment_method)) fail(503, 'Ce moyen de paiement mobile n’est pas encore configuré');

    const { rows: [previous] } = await db.query(
      `SELECT reference, checkout_url FROM payments WHERE order_id=$1 AND status='en_attente' AND checkout_url IS NOT NULL
       ORDER BY id DESC LIMIT 1`, [order.id]);
    if (previous) return res.json({ reference: previous.reference, checkout_url: previous.checkout_url });

    const checkout = await paymentGateway.createCheckout({
      orderId: order.id, amount: order.total, method: order.payment_method, phone: order.phone,
    });
    if (!checkout?.reference || !checkout?.checkout_url) fail(502, 'Le prestataire n’a pas créé le paiement');
    await db.query(
      `INSERT INTO payments (order_id, method, amount, reference, status, checkout_url)
       VALUES ($1,$2,$3,$4,'en_attente',$5)`,
      [order.id, order.payment_method, order.total, checkout.reference, checkout.checkout_url]);
    res.json({ reference: checkout.reference, checkout_url: checkout.checkout_url });
  }));

  r.post('/webhook', route(async (req, res) => {
    let b;
    if (req.headers['wave-signature'] && paymentGateway?.verifyWebhook) {
      b = await paymentGateway.verifyWebhook(req);
    } else {
      const expected = createHmac('sha256', webhookSecret).update(req.rawBody ?? '').digest();
      const received = Buffer.from(String(req.headers['x-signature'] ?? ''), 'hex');
      if (received.length !== expected.length || !timingSafeEqual(received, expected)) fail(401, 'Signature invalide');
      b = req.body;
    }
    b = z.object({
      order_id: z.number().int(), reference: z.string().min(3), amount: z.number().int(), status: z.enum(['success', 'failed']),
      method: z.enum(['wave', 'orange_money']).optional(),
    }).parse(b);

    await db.tx(async (c) => {
      const { rows: [o] } = await c.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [b.order_id]);
      if (!o || o.payment_method === 'especes') fail(404, 'Commande introuvable');
      if (b.method && b.method !== o.payment_method) fail(409, 'Le moyen de paiement ne correspond pas à la commande');
      const { rows: [existing] } = await c.query('SELECT * FROM payments WHERE reference=$1', [b.reference]);
      if (existing && existing.order_id !== o.id) fail(409, 'Référence de paiement déjà utilisée');
      if (existing?.status === 'confirme' || (existing?.status === 'echoue' && b.status === 'failed')) return;
      const ok = b.status === 'success' && b.amount === o.total;
      if (existing) await c.query('UPDATE payments SET amount=$2, status=$3 WHERE reference=$1',
        [b.reference, b.amount, ok ? 'confirme' : 'echoue']);
      else await c.query('INSERT INTO payments (order_id, method, amount, reference, status) VALUES ($1,$2,$3,$4,$5)',
        [o.id, o.payment_method, b.amount, b.reference, ok ? 'confirme' : 'echoue']);
      if (['paye', 'a_rembourser', 'rembourse'].includes(o.payment_status)) return;
      const status = !ok ? 'echoue' : o.status === 'annulee' ? 'a_rembourser' : 'paye';
      await c.query('UPDATE orders SET payment_status=$2 WHERE id=$1', [o.id, status]);
    });
    res.json({ received: true });
  }));
  return r;
}

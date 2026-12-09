import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { route, fail, audit, PERMISSIONS, passwordSchema } from '../http.js';
import { changeStatus, moveStock } from '../services/orders.js';
import { syncCatalog } from '../services/catalog.js';
import { currentPeriod, recordSubscription } from '../services/subscriptions.js';
import { notifyOrderStatus } from '../services/notify.js';

const int = z.number().int().min(0);

export default function adminRoutes({ db, authenticate, notifier, paymentGateway }) {
  const r = Router();
  const can = (p) => authenticate(...PERMISSIONS[p]);
  const list = (path, perm, sql) => r.get(path, can(perm), route(async (req, res) => res.json((await db.query(sql)).rows)));

  r.get('/setup', can('catalog'), route(async (req, res) => {
    const { rows: [counts] } = await db.query(`SELECT
      (SELECT count(*)::int FROM products WHERE active) AS products,
      (SELECT COALESCE(sum(s.full_available),0)::int FROM stock s JOIN products p ON p.id=s.product_id WHERE p.active) AS available_stock,
      (SELECT count(*)::int FROM zones WHERE active) AS zones,
      (SELECT count(*)::int FROM users WHERE role='livreur' AND active AND verified) AS drivers,
      (SELECT count(*)::int FROM users WHERE role='client' AND active AND verified) AS clients,
      (SELECT count(*)::int FROM orders WHERE status='livree') AS delivered`);
    res.json({ ...counts, sms_configured: notifier?.smsConfigured === true, mobile_payments: ['wave','orange_money'].filter(m => paymentGateway?.supports(m)) });
  }));

  r.get('/dashboard', can('dashboard'), route(async (req, res) => {
    const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
    const today = new Date().toISOString().slice(0, 10); // Abidjan = UTC
    const { from = today, to = today } = z.object({ from: date.optional(), to: date.optional() }).parse(req.query);
    const range = [from, to];
    const where = `created_at >= $1::date AND created_at < $2::date + 1`;
    const q = async (sql, p) => (await db.query(sql, p)).rows;
    res.json({
      from, to,
      statuses: await q(`SELECT status, count(*)::int AS n FROM orders WHERE ${where} GROUP BY status`, range),
      revenue: (await q(`SELECT coalesce(sum(total),0)::int AS v FROM orders WHERE status='livree' AND ${where}`, range))[0].v,
      payments: await q(`SELECT payment_method, count(*)::int AS n FROM orders WHERE status<>'annulee' AND ${where} GROUP BY payment_method`, range),
      clients: (await q(`SELECT count(*)::int AS v FROM users WHERE role='client' AND verified`))[0].v,
      available_drivers: (await q(`SELECT count(*)::int AS v FROM drivers WHERE available`))[0].v,
      stock: await q(`SELECT p.name, s.* FROM stock s JOIN products p ON p.id=s.product_id ORDER BY p.weight_kg`),
    });
  }));

  list('/orders', 'orders_read',
    `SELECT o.id, o.status, o.total, o.subtotal, o.delivery_fee, o.discount, o.payment_method, o.payment_status,
            o.cash_collected, o.driver_id, o.created_at, o.instructions, o.failure_reason,
            u.full_name AS client_name, u.phone AS client_phone, z.commune, a.quartier, a.landmark,
            (SELECT json_agg(json_build_object('name', p.name, 'quantity', oi.quantity, 'unit_price', oi.unit_price)
               ORDER BY p.weight_kg) FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=o.id) AS items
     FROM orders o JOIN users u ON u.id=o.client_id JOIN addresses a ON a.id=o.address_id JOIN zones z ON z.id=a.zone_id
     ORDER BY o.id DESC LIMIT 200`);
  r.post('/orders/:id/status', can('orders_write'), route(async (req, res) => {
    const b = z.object({
      status: z.enum(['en_attente', 'confirmee', 'preparation', 'livreur_affecte', 'annulee']),
      driver_id: z.number().int().optional(), reason: z.string().optional(),
    }).parse(req.body);
    const order = await changeStatus(db, Number(req.params.id) || 0, b.status, req.user.id, { driverId: b.driver_id, reason: b.reason });
    await notifyOrderStatus(db, notifier, order.id, order.status);
    res.json(order);
  }));

  list('/drivers', 'orders_write',
    `SELECT u.id, u.full_name, u.phone, u.active, d.kind, d.available, d.commission_type, d.commission_value
     FROM drivers d JOIN users u ON u.id=d.user_id ORDER BY u.full_name`);
  r.post('/drivers', can('drivers'), route(async (req, res) => {
    const b = z.object({
      full_name: z.string().min(2), phone: z.string().regex(/^0\d{9}$/), password: passwordSchema,
      kind: z.enum(['salarie', 'independant']), commission_type: z.enum(['fixe', 'pourcentage', 'zone']).default('fixe'),
      commission_value: int.default(0),
    }).parse(req.body);
    if (b.commission_type === 'pourcentage' && b.commission_value > 100) fail(400, 'Pourcentage invalide');
    const hash = await bcrypt.hash(b.password, 12);
    const created = await db.tx(async (c) => {
      const { rows: [u] } = await c.query(
        `INSERT INTO users (full_name, phone, password_hash, role, verified) VALUES ($1,$2,$3,'livreur',TRUE) RETURNING id`,
        [b.full_name, b.phone, hash]);
      await c.query('INSERT INTO drivers (user_id, kind, commission_type, commission_value) VALUES ($1,$2,$3,$4)',
        [u.id, b.kind, 'pourcentage', 5]);
      await audit(c, req.user.id, 'creation_livreur', `#${u.id}`);
      return u;
    });
    res.status(201).json(created);
  }));

  list('/products', 'dashboard', 'SELECT p.*, s.full_available FROM products p LEFT JOIN stock s ON s.product_id=p.id ORDER BY p.weight_kg,p.name');
  r.post('/products/sync', can('catalog'), route(async (req, res) => {
    const result = await db.tx(async c => {
      const summary = await syncCatalog(c);
      await audit(c, req.user.id, 'synchronisation_catalogue', JSON.stringify(summary));
      return summary;
    });
    res.json(result);
  }));
  const product = z.object({
    name: z.string().min(2), brand: z.string().min(2).nullish(), weight_kg: z.number().int().positive(), price: int,
    description: z.string().nullish(), photo_url: z.string().url().nullish(), active: z.boolean().default(true),
  });
  const cols = (b) => [b.name, b.brand ?? null, b.weight_kg, b.price, b.description ?? null, b.photo_url ?? null, b.active];
  r.post('/products', can('catalog'), route(async (req, res) => {
    const b = product.parse(req.body);
    const p = await db.tx(async (c) => {
      const { rows: [p] } = await c.query(
        'INSERT INTO products (name, brand, weight_kg, price, description, photo_url, active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *', cols(b));
      await c.query('INSERT INTO stock (product_id) VALUES ($1)', [p.id]);
      return p;
    });
    res.status(201).json(p);
  }));
  r.put('/products/:id', can('catalog'), route(async (req, res) => {
    const b = product.parse(req.body);
    const { rows: [p] } = await db.query(
      'UPDATE products SET name=$1, brand=$2, weight_kg=$3, price=$4, description=$5, photo_url=$6, active=$7 WHERE id=$8 RETURNING *',
      [...cols(b), Number(req.params.id) || 0]);
    if (!p) fail(404, 'Produit introuvable');
    await audit(db, req.user.id, 'modification_produit', `#${p.id} prix ${p.price}`);
    res.json(p);
  }));

  list('/zones', 'dashboard', 'SELECT * FROM zones ORDER BY commune');
  r.put('/zones/:id', can('catalog'), route(async (req, res) => {
    const b = z.object({ delivery_fee: int, driver_fee: int, delay_minutes: int, active: z.boolean() }).parse(req.body);
    const { rows: [zone] } = await db.query(
      'UPDATE zones SET delivery_fee=$1, driver_fee=$2, delay_minutes=$3, active=$4 WHERE id=$5 RETURNING *',
      [b.delivery_fee, b.driver_fee, b.delay_minutes, b.active, Number(req.params.id) || 0]);
    if (!zone) fail(404, 'Zone introuvable');
    res.json(zone);
  }));

  list('/stock/movements', 'stock',
    `SELECT m.*, p.name FROM stock_movements m JOIN products p ON p.id=m.product_id ORDER BY m.id DESC LIMIT 100`);
  r.post('/stock/movements', can('stock'), route(async (req, res) => {
    // Les états liés aux commandes (réservé, en livraison) ne sont pas modifiables à la main.
    const place = z.enum(['exterieur', 'full_available', 'empty_returned', 'consigned', 'damaged']);
    const b = z.object({ product_id: z.number().int(), quantity: z.number().int().positive(), source: place, destination: place, note: z.string().optional() }).parse(req.body);
    await db.tx((c) => moveStock(c, { ...b, productId: b.product_id, userId: req.user.id }));
    res.status(201).json({ ok: true });
  }));

  r.get('/subscriptions', can('finance'), route(async (req,res) => {
    const period = currentPeriod();
    const {rows} = await db.query(`SELECT u.id,u.full_name,u.role,
       CASE WHEN u.role='livreur' THEN 700 ELSE 1200 END AS amount,
       (s.user_id IS NOT NULL) AS paid,s.paid_at,s.reference
       FROM users u LEFT JOIN subscription_receipts s ON s.user_id=u.id AND s.period=$1
       WHERE u.active AND u.verified AND u.role IN ('livreur','resp_stocks') ORDER BY u.role,u.full_name`,[period]);
    res.json({period,accounts:rows});
  }));
  r.post('/subscriptions/:id/record', can('finance'), route(async (req,res) => {
    const b=z.object({period:z.string().regex(/^\d{4}-\d{2}$/),reference:z.string().trim().min(3).max(200),confirmed:z.literal(true)}).parse(req.body);
    const userId=Number(req.params.id);
    if(!Number.isSafeInteger(userId)||userId<=0) fail(400,'Compte invalide');
    res.status(201).json(await recordSubscription(db,userId,req.user.id,b.period,b.reference));
  }));
  list('/finance', 'finance',
    `SELECT u.id AS driver_id, u.full_name, count(o.id)::int AS deliveries,
            coalesce(sum(o.cash_collected),0)::int AS cash_collected, coalesce(sum(o.driver_commission),0)::int AS commissions
     FROM drivers d JOIN users u ON u.id=d.user_id LEFT JOIN orders o ON o.driver_id=u.id AND o.status='livree'
     GROUP BY u.id, u.full_name ORDER BY u.full_name`);
  list('/clients', 'clients', `SELECT id, full_name, phone, email, active, verified, created_at FROM users WHERE role='client' ORDER BY id DESC LIMIT 200`);

  // Provisionnement manuel de test, réservé aux administrateurs.
  // Ne jamais écraser un compte existant ni vérifier automatiquement un numéro public.
  r.post('/clients/test', can('catalog'), route(async (req, res) => {
    const b = z.object({
      full_name: z.string().trim().min(2).max(150),
      phone: z.string().regex(/^0\d{9}$/),
      password: passwordSchema,
      confirmed_control: z.literal(true),
    }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 12);
    const result = await db.tx(async c => {
      const { rows: [created] } = await c.query(
        `INSERT INTO users (full_name, phone, password_hash, role, verified)
         VALUES ($1,$2,$3,'client',TRUE) ON CONFLICT (phone) DO NOTHING RETURNING id`,
        [b.full_name,b.phone,hash]);
      let id = created?.id;
      if (!id) {
        const { rows: [pending] } = await c.query('SELECT id,role,active,verified,password_hash FROM users WHERE phone=$1 FOR UPDATE', [b.phone]);
        if (!pending || pending.role !== 'client' || !pending.active || pending.verified ||
            !(await bcrypt.compare(b.password,pending.password_hash))) {
          fail(409, 'Compte existant : utilisez un autre numéro ou le mot de passe exact de votre inscription client non vérifiée.');
        }
        id = pending.id;
        await c.query('UPDATE users SET verified=TRUE WHERE id=$1', [id]);
      }
      await c.query('DELETE FROM otp_codes WHERE phone=$1', [b.phone]);
      await audit(c, req.user.id, 'provisionnement_client_test', '#' + id);
      return { id, activated_existing: !created };
    });
    res.status(201).json(result);
  }));
  list('/incidents', 'orders_read', `SELECT i.*, u.full_name AS reporter FROM incidents i JOIN users u ON u.id=i.reporter_id ORDER BY i.id DESC LIMIT 100`);
  return r;
}

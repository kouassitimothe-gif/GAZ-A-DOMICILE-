import { Router } from 'express';
import { z } from 'zod';
import { route, fail } from '../http.js';
import { changeStatus } from '../services/orders.js';
import { notifyOrderStatus } from '../services/notify.js';

export default function driverRoutes({ db, authenticate, notifier }) {
  const r = Router();
  r.use(authenticate('livreur'));

  r.get('/earnings', route(async (req,res) => {
    const {rows:[row]} = await db.query(`SELECT count(*)::int AS deliveries, COALESCE(sum(driver_commission),0)::int AS commissions
      FROM orders WHERE driver_id=$1 AND status='livree'
      AND date_trunc('month', delivered_at AT TIME ZONE 'UTC')=date_trunc('month', now() AT TIME ZONE 'UTC')`,[req.user.id]);
    res.json(row);
  }));
  r.get('/profile', route(async (req, res) => {
    const { rows: [d] } = await db.query('SELECT * FROM drivers WHERE user_id=$1', [req.user.id]);
    res.json(d);
  }));
  r.put('/availability', route(async (req, res) => {
    const { available } = z.object({ available: z.boolean() }).parse(req.body);
    await db.query('UPDATE drivers SET available=$2 WHERE user_id=$1', [req.user.id, available]);
    res.json({ available });
  }));
  r.get('/missions', route(async (req, res) => {
    // Le code de réception n'est jamais transmis au livreur.
    const { rows } = await db.query(
      `SELECT o.id, o.status, o.total, o.subtotal, o.payment_method, o.payment_status, o.instructions, o.driver_commission, o.created_at,
              u.full_name AS client_name, u.phone AS client_phone, z.commune, a.quartier, a.landmark, a.latitude, a.longitude,
              (SELECT string_agg(oi.quantity || ' × ' || p.weight_kg || ' kg', ', ') FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=o.id) AS items
       FROM orders o JOIN users u ON u.id=o.client_id JOIN addresses a ON a.id=o.address_id JOIN zones z ON z.id=a.zone_id
       WHERE o.driver_id=$1 ORDER BY o.id DESC LIMIT 100`, [req.user.id]);
    res.json(rows);
  }));

  const own = (req) => (o) => { if (o.driver_id !== req.user.id) fail(404, 'Mission introuvable'); };
  const orderId = (req) => Number(req.params.id) || 0;

  r.post('/missions/:id/start', route(async (req, res) => {
    const o = await changeStatus(db, orderId(req), 'en_livraison', req.user.id, { check: own(req) });
    await notifyOrderStatus(db, notifier, o.id, o.status);
    res.json({ id: o.id, status: o.status });
  }));
  r.post('/missions/:id/refuse', route(async (req, res) => {
    const o = await changeStatus(db, orderId(req), 'preparation', req.user.id, {
      check: (o) => { own(req)(o); if (o.status !== 'livreur_affecte') fail(409, 'Mission déjà commencée'); },
    });
    res.json({ id: o.id, status: o.status });
  }));
  r.post('/missions/:id/deliver', route(async (req, res) => {
    const b = z.object({
      code: z.string(), cash_collected: z.number().int().min(0).optional(), empties_returned: z.number().int().min(0).default(0),
    }).parse(req.body);
    // Compteur d'essais validé hors de la transaction de livraison, pour qu'il ne soit pas annulé en cas d'échec.
    const { rows: [m] } = await db.query(
      'UPDATE orders SET code_attempts=code_attempts+1 WHERE id=$1 AND driver_id=$2 RETURNING code_attempts, delivery_code', [orderId(req), req.user.id]);
    if (!m) fail(404, 'Mission introuvable');
    if (m.code_attempts > 5) fail(429, 'Trop d’essais : contactez l’administration');
    if (m.delivery_code !== b.code) fail(400, 'Code de réception incorrect');
    const o = await changeStatus(db, orderId(req), 'livree', req.user.id, { check: own(req), cash: b.cash_collected, emptiesReturned: b.empties_returned });
    await notifyOrderStatus(db, notifier, o.id, o.status);
    res.json({ id: o.id, status: o.status });
  }));
  r.post('/missions/:id/fail', route(async (req, res) => {
    const { reason } = z.object({ reason: z.string().min(3) }).parse(req.body);
    const o = await changeStatus(db, orderId(req), 'annulee', req.user.id, {
      reason, check: (o) => { own(req)(o); if (o.status !== 'en_livraison') fail(409, 'Mission non démarrée'); },
    });
    await notifyOrderStatus(db, notifier, o.id, o.status);
    res.json({ id: o.id, status: o.status });
  }));
  r.post('/incidents', route(async (req, res) => {
    const b = z.object({ order_id: z.number().int().optional(), kind: z.string().min(2), description: z.string().min(3) }).parse(req.body);
    if (b.order_id) {
      const { rows } = await db.query('SELECT 1 FROM orders WHERE id=$1 AND driver_id=$2', [b.order_id, req.user.id]);
      if (!rows[0]) fail(404, 'Mission introuvable');
    }
    await db.query('INSERT INTO incidents (order_id, reporter_id, kind, description) VALUES ($1,$2,$3,$4)',
      [b.order_id ?? null, req.user.id, b.kind, b.description]);
    res.status(201).json({ ok: true });
  }));
  return r;
}

import { Router } from 'express';
import { z } from 'zod';
import { route, fail } from '../http.js';
import { createOrder, changeStatus } from '../services/orders.js';
import { quoteDelivery } from '../services/delivery.js';

const id = z.number().int().positive();

export default function clientRoutes({ db, authenticate, notifier }) {
  const r = Router();

  r.get('/products', route(async (req, res) => {
    const { rows } = await db.query(
      `SELECT p.*, s.full_available > 0 AS in_stock FROM products p JOIN stock s ON s.product_id=p.id WHERE p.active ORDER BY p.weight_kg`);
    res.json(rows);
  }));
  r.get('/zones', route(async (req, res) => {
    res.json((await db.query('SELECT id, commune, delivery_fee, delay_minutes, opens, closes FROM zones WHERE active ORDER BY commune')).rows);
  }));

  const mine = Router();
  mine.use(authenticate('client'));

  mine.get('/delivery-quote', route(async (req, res) => {
    const { address_id: addressId } = z.object({ address_id: z.coerce.number().int().positive() }).parse(req.query);
    const { rows: [address] } = await db.query(
      'SELECT latitude, longitude FROM addresses WHERE id=$1 AND user_id=$2', [addressId, req.user.id]);
    if (!address) fail(404, 'Adresse introuvable.');
    res.json(await quoteDelivery({ latitude: address.latitude, longitude: address.longitude }));
  }));

  mine.get('/addresses', route(async (req, res) => {
    res.json((await db.query(
      'SELECT a.*, z.commune, z.delivery_fee FROM addresses a JOIN zones z ON z.id=a.zone_id WHERE user_id=$1 ORDER BY a.id DESC', [req.user.id])).rows);
  }));
  mine.post('/addresses', route(async (req, res) => {
    const b = z.object({
      zone_id: id, quartier: z.string().min(2), landmark: z.string().optional(),
      latitude: z.number().min(-90).max(90).optional(), longitude: z.number().min(-180).max(180).optional(),
    }).parse(req.body);
    const { rows: [a] } = await db.query(
      'INSERT INTO addresses (user_id, zone_id, quartier, landmark, latitude, longitude) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [req.user.id, b.zone_id, b.quartier, b.landmark ?? null, b.latitude ?? null, b.longitude ?? null]);
    res.status(201).json(a);
  }));
  mine.put('/addresses/:id', route(async (req, res) => {
    const b = z.object({
      zone_id: id, quartier: z.string().min(2), landmark: z.string().optional(),
      latitude: z.number().min(-90).max(90).nullable().optional(), longitude: z.number().min(-180).max(180).nullable().optional(),
    }).parse(req.body);
    const { rows: [a] } = await db.query(
      `UPDATE addresses SET zone_id=$3, quartier=$4, landmark=$5, latitude=$6, longitude=$7
       WHERE id=$1 AND user_id=$2 RETURNING *`,
      [Number(req.params.id) || 0, req.user.id, b.zone_id, b.quartier, b.landmark ?? null, b.latitude ?? null, b.longitude ?? null]);
    if (!a) fail(404, 'Adresse introuvable');
    res.json(a);
  }));
  mine.delete('/addresses/:id', route(async (req, res) => {
    const addressId = Number(req.params.id) || 0;
    const { rows: [address] } = await db.query(
      `SELECT EXISTS(SELECT 1 FROM orders WHERE address_id=a.id) AS linked
       FROM addresses a WHERE a.id=$1 AND a.user_id=$2`, [addressId, req.user.id]);
    if (!address) fail(404, 'Adresse introuvable');
    const linked = address.linked;
    if (linked) fail(409, 'Cette adresse est liée à une commande et ne peut pas être supprimée');
    const { rowCount } = await db.query('DELETE FROM addresses WHERE id=$1 AND user_id=$2', [addressId, req.user.id]);
    if (!rowCount) fail(404, 'Adresse introuvable');
    res.status(204).end();
  }));

  mine.post('/orders', route(async (req, res) => {
    const b = z.object({
      address_id: id,
      items: z.array(z.object({ product_id: id, quantity: id.max(50) })).min(1),
      payment_method: z.enum(['orange_money', 'mtn_momo', 'wave', 'moov_money', 'especes']),
      promo_code: z.string().optional(), instructions: z.string().max(500).optional(),
      idempotency_key: z.string().min(8).max(100),
    }).parse(req.body);
    const order = await createOrder(db, req.user.id, b);
    notifier.send(req.user.phone, `Commande #${order.id} reçue. Code de réception : ${order.delivery_code}`).catch(console.error);
    res.status(201).json(order);
  }));
  mine.get('/orders', route(async (req, res) => {
    const { rows } = await db.query(
      `SELECT o.*, a.latitude, a.longitude,
              COALESCE((SELECT json_agg(json_build_object(
                'product_id', p.id, 'name', p.name, 'brand', p.brand, 'weight_kg', p.weight_kg,
                'quantity', oi.quantity, 'unit_price', oi.unit_price
              ) ORDER BY p.weight_kg, p.brand)
              FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=o.id), '[]'::json) AS items
       FROM orders o JOIN addresses a ON a.id=o.address_id AND a.user_id=o.client_id WHERE o.client_id=$1 ORDER BY o.id DESC`, [req.user.id]);
    res.json(rows);
  }));
  mine.post('/orders/:id/cancel', route(async (req, res) => {
    res.json(await changeStatus(db, Number(req.params.id) || 0, 'annulee', req.user.id, {
      reason: 'Annulation par le client',
      check: (o) => {
        if (o.client_id !== req.user.id) fail(404, 'Commande introuvable');
        if (!['recue', 'en_attente'].includes(o.status)) fail(409, 'Contactez le service client pour annuler');
      },
    }));
  }));

  r.use('/me', mine);
  return r;
}

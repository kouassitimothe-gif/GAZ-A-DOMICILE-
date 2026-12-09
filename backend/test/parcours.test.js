import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHmac } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';

let api, db, lastSms;
const secret = 's'.repeat(40), webhookSecret = 'w'.repeat(40);
const tokens = {};
const originalFetch = globalThis.fetch;

after(() => { globalThis.fetch = originalFetch; });
before(async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ code: 'Ok', routes: [{ distance: 5500 }] }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  });
  const pg = new PGlite();
  for (const f of ['schema.sql', 'seed.sql']) await pg.exec(await readFile(new URL(`../db/${f}`, import.meta.url), 'utf8'));
  db = { query: (s, p) => pg.query(s, p), tx: (fn) => pg.transaction(fn) };
  await db.query(`INSERT INTO users (full_name, phone, password_hash, role, verified) VALUES ('Admin','0700000000',$1,'super_admin',TRUE)`,
    [await bcrypt.hash('motdepasse-admin', 4)]);
  api = request(createApp({ db, secret, webhookSecret, notifier: { send: async (p, m) => { lastSms = m; } } }));
});

const as = (who, method, url) => api[method](url).set('Authorization', `Bearer ${tokens[who]}`);
const ok = async (req, status = 200) => { const r = await req; assert.equal(r.status, status, JSON.stringify(r.body)); return r.body; };
const stockOf = async (id) => (await db.query('SELECT * FROM stock WHERE product_id=$1', [id])).rows[0];
let addressId, driverId;
const newOrder = (method, key, quantity = 2) => as('client', 'post', '/api/me/orders')
  .send({ address_id: addressId, items: [{ product_id: 1, quantity }], payment_method: method, idempotency_key: key });
const setStatus = (id, status, extra = {}) => as('admin', 'post', `/api/admin/orders/${id}/status`).send({ status, ...extra });

test('catalogue : les 10 marques existent en 6 kg et 12 kg', async () => {
  const products = await ok(api.get('/api/products'));
  const brands = ['Shell Gaz', 'Pétro Ivoire', 'Oryx Gaz', 'Ola Energy', 'Total', 'Corlay', 'Petroci', 'SIMAM Gaz', 'Saphyr Gaz', 'Kama Gaz'];
  for (const brand of brands) {
    assert.deepEqual(products.filter((product) => product.brand === brand).map((product) => product.weight_kg).sort((a, b) => a - b), [6, 12]);
  }
  assert.equal(products.some((product) => product.brand === 'BAAO Energy'), false);
});

test('inscription, OTP et connexion', async () => {
  await ok(api.post('/api/auth/register').send({ full_name: 'Awa Koné', phone: '0701020304', password: 'secret-123' }), 201);
  await ok(api.post('/api/auth/login').send({ phone: '0701020304', password: 'secret-123' }), 401);
  tokens.client = (await ok(api.post('/api/auth/verify').send({ phone: '0701020304', code: lastSms.match(/\d{6}/)[0] }))).token;
  tokens.admin = (await ok(api.post('/api/auth/login').send({ phone: '0700000000', password: 'motdepasse-admin' }))).token;
});

test('préparation : stock, livreur, adresse', async () => {
  await ok(as('admin', 'post', '/api/admin/stock/movements').send({ product_id: 1, quantity: 10, source: 'exterieur', destination: 'full_available' }), 201);
  driverId = (await ok(as('admin', 'post', '/api/admin/drivers').send({ full_name: 'Yao', phone: '0505050505', password: 'livreur-123', kind: 'independant', commission_type: 'pourcentage', commission_value: 10 }), 201)).id;
  tokens.driver = (await ok(api.post('/api/auth/login').send({ phone: '0505050505', password: 'livreur-123' }))).token;
  await ok(as('driver', 'put', '/api/driver/availability').send({ available: true }));
  addressId = (await ok(as('client', 'post', '/api/me/addresses').send({ zone_id: 6, quartier: 'Angré', latitude: 5.39, longitude: -3.99 }), 201)).id;
});

test('commande en espèces jusqu’à la livraison', async () => {
  const o = await ok(newOrder('especes', 'cle-commande-1'), 201);
  assert.equal(o.total, 2 * 2500 + 1000);
  const [clientOrder] = await ok(as('client', 'get', '/api/me/orders'));
  assert.equal(clientOrder.items[0].brand, 'Shell Gaz');
  assert.equal(clientOrder.items[0].weight_kg, 6);
  assert.equal(clientOrder.items[0].quantity, 2);
  assert.equal((await ok(newOrder('especes', 'cle-commande-1'), 201)).id, o.id, 'pas de doublon');
  assert.equal((await stockOf(1)).reserved, 2);
  await ok(setStatus(o.id, 'confirmee'));
  await ok(setStatus(o.id, 'livreur_affecte', { driver_id: driverId }));
  const [mission] = await ok(as('driver', 'get', '/api/driver/missions'));
  assert.equal(mission.delivery_code, undefined);
  await ok(as('driver', 'post', `/api/driver/missions/${o.id}/start`));
  const wrong = o.delivery_code === '0000' ? '1111' : '0000';
  await ok(as('driver', 'post', `/api/driver/missions/${o.id}/deliver`).send({ code: wrong, cash_collected: 5000 }), 400);
  await ok(as('driver', 'post', `/api/driver/missions/${o.id}/deliver`).send({ code: o.delivery_code, cash_collected: 5000, empties_returned: 2 }));
  const s = await stockOf(1);
  assert.deepEqual([s.full_available, s.reserved, s.in_delivery, s.delivered, s.empty_returned], [8, 0, 0, 2, 2]);
  const [f] = await ok(as('admin', 'get', '/api/admin/finance'));
  assert.deepEqual([f.cash_collected, f.commissions], [5000, 250]);
});

test('paiement mobile : confirmation signée obligatoire', async () => {
  const o = await ok(newOrder('wave', 'cle-commande-2', 1), 201);
  await ok(setStatus(o.id, 'confirmee'));
  await ok(setStatus(o.id, 'livreur_affecte', { driver_id: driverId }), 409);
  const body = JSON.stringify({ order_id: o.id, reference: 'TX-1', amount: o.total, status: 'success' });
  const hook = (sig) => api.post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-signature', sig).send(body);
  await ok(hook('00'), 401);
  const sig = createHmac('sha256', webhookSecret).update(body).digest('hex');
  await ok(hook(sig));
  await ok(hook(sig));
  await ok(setStatus(o.id, 'livreur_affecte', { driver_id: driverId }));
  const cancelled = await ok(setStatus(o.id, 'annulee', { reason: 'Test' }));
  assert.equal(cancelled.payment_status, 'a_rembourser');
  assert.equal((await stockOf(1)).full_available, 8);
});

test('stock insuffisant : rien n’est enregistré', async () => {
  await ok(newOrder('especes', 'cle-commande-3', 50), 409);
  assert.equal((await stockOf(1)).reserved, 0);
});

test('permissions et tableau de bord', async () => {
  await ok(as('client', 'get', '/api/admin/orders'), 403);
  await ok(api.get('/api/admin/orders'), 401);
  const d = await ok(as('admin', 'get', '/api/admin/dashboard?from=2000-01-01&to=2100-01-01'));
  assert.equal(d.revenue, 6000);
});


test('OTP de récupération distinct, usage unique, révocation après changement de mot de passe', async () => {
  const phone = '0701020304';
  const old = tokens.client;
  await ok(api.post('/api/auth/forgot').send({ phone }));
  const code = lastSms.match(/\d{6}/)[0];
  await ok(api.post('/api/auth/verify').send({ phone, code }), 400);
  await ok(api.post('/api/auth/reset').send({ phone, code, password: 'nouveau-secret-123' }));
  await ok(api.get('/api/auth/me').set('Authorization', 'Bearer ' + old), 401);
  await ok(api.post('/api/auth/reset').send({ phone, code, password: 'autre-secret-123' }), 400);
  const logged = await ok(api.post('/api/auth/login').send({ phone, password: 'nouveau-secret-123' }));
  const me = await ok(api.get('/api/auth/me').set('Authorization', 'Bearer ' + logged.token));
  assert.equal(me.password_hash, undefined);
  assert.equal(me.role, 'client');
});
test('réinscription trop rapide ne remplace pas le mot de passe', async () => {
  const phone = '0701020305';
  const payload = { full_name: 'Client test', phone, password: 'secret-initial' };
  await ok(api.post('/api/auth/register').send(payload), 201);
  const code = lastSms.match(/\d{6}/)[0];
  await ok(api.post('/api/auth/register').send({ ...payload, password: 'secret-change' }), 429);
  await ok(api.post('/api/auth/verify').send({ phone, code }));
  await ok(api.post('/api/auth/login').send({ phone, password: payload.password }));
  await ok(api.post('/api/auth/login').send({ phone, password: 'secret-change' }), 401);
});

test('synchronisation catalogue : droits, anciens prix et stocks, alias et répétition', async () => {
  const login = await ok(api.post('/api/auth/login').send({ phone: '0701020304', password: 'nouveau-secret-123' }));
  await ok(api.post('/api/admin/products/sync').set('Authorization', 'Bearer ' + login.token), 403);
  const { rows: [shell] } = await db.query("SELECT id FROM products WHERE brand='Shell Gaz' AND weight_kg=6");
  const { rows: [simam] } = await db.query("SELECT id FROM products WHERE brand='SIMAM Gaz' AND weight_kg=6");
  await db.query('UPDATE products SET price=2777 WHERE id=$1', [shell.id]);
  await db.query("UPDATE products SET brand='SIMAM' WHERE id=$1", [simam.id]);
  // Retirer une référence neuve non utilisée pour simuler une ancienne base.
  const { rows: [missing] } = await db.query("SELECT id FROM products WHERE brand='Kama Gaz' AND weight_kg=12");
  await db.query('DELETE FROM stock WHERE product_id=$1', [missing.id]);
  await db.query('DELETE FROM products WHERE id=$1', [missing.id]);
  const { rows: [legacy] } = await db.query("INSERT INTO products (brand,name,weight_kg,price) VALUES ('BAAO Energy','Ancienne bouteille',6,2500) RETURNING id");
  await db.query('INSERT INTO stock (product_id,full_available) VALUES ($1,3)', [legacy.id]);
  const beforeStock = await stockOf(shell.id);
  const result = await ok(as('admin', 'post', '/api/admin/products/sync'));
  assert.equal(result.added, 1);
  assert.equal(result.preserved, 19);
  assert.equal(result.deactivated, 1);
  assert.equal(result.duplicates, 0);
  assert.deepEqual(await stockOf(shell.id), beforeStock);
  assert.equal((await db.query('SELECT price FROM products WHERE id=$1', [shell.id])).rows[0].price, 2777);
  assert.equal((await stockOf(legacy.id)).full_available, 3);
  assert.equal((await db.query('SELECT active FROM products WHERE id=$1', [legacy.id])).rows[0].active, false);
  assert.equal((await ok(as('admin', 'post', '/api/admin/products/sync'))).added, 0);
});

test('préparation du lancement : accès administrateur et état sans secrets', async () => {
  const d = await ok(as('admin', 'get', '/api/admin/setup'));
  assert.equal(d.products, 20);
  assert.equal(d.sms_configured, false);
  assert.deepEqual(d.mobile_payments, []);
  assert.ok(d.available_stock >= 0);
  await ok(api.get('/api/admin/setup'), 401);
});

test('client de test sans SMS : administrateur uniquement, pas de remplacement des comptes vérifiés', async () => {
  const payload = { full_name:'Client de test', phone:'0701020311', password:'test-prive-1234', confirmed_control:true };
  const smsBefore = lastSms;
  await ok(api.post('/api/admin/clients/test').send(payload),401);
  await ok(as('driver','post','/api/admin/clients/test').send(payload),403);
  await ok(as('admin','post','/api/admin/clients/test').send({...payload,confirmed_control:false}),400);
  const created = await ok(as('admin','post','/api/admin/clients/test').send(payload),201);
  assert.equal(created.activated_existing,false);
  const session = await ok(api.post('/api/auth/login').send({phone:payload.phone,password:payload.password}));
  assert.equal(session.user.role,'client');
  await ok(as('admin','post','/api/admin/clients/test').send({...payload,password:'autre-pass-123'}),409);
  assert.equal(lastSms,smsBefore);
  const pending = {...payload, phone:'0701020312'};
  await ok(api.post('/api/auth/register').send(pending),201);
  await ok(as('admin','post','/api/admin/clients/test').send({...pending,password:'incorrect-123'}),409);
  const activated = await ok(as('admin','post','/api/admin/clients/test').send(pending),201);
  assert.equal(activated.activated_existing,true);
  await ok(api.post('/api/auth/login').send({phone:pending.phone,password:pending.password}));
  assert.equal((await db.query('SELECT * FROM otp_codes WHERE phone=$1',[pending.phone])).rows.length,0);
});

test('inscription autonome sur invitation : client et livreur, aucun SMS, aucun rôle privilégié', async () => {
  const privateInvite = 'invite-uniquement-pour-test-1234';
  const testApi = request(createApp({db,secret,webhookSecret,testInvite:privateInvite,notifier:{send:async()=>{throw new Error('SMS inattendu');}}}));
  const input = {full_name:'Client autonome',phone:'0701020320',password:'test-prive-1234',role:'client',invite:privateInvite};
  assert.equal((await ok(api.get('/api/auth/registration-options'))).test_registration,false);
  await ok(api.post('/api/auth/register-test').send(input),403);
  assert.equal((await ok(testApi.get('/api/auth/registration-options'))).test_registration,true);
  await ok(testApi.post('/api/auth/register-test').send({...input,invite:'incorrect'}),403);
  await ok(testApi.post('/api/auth/register-test').send({...input,role:'admin'}),400);
  const client = await ok(testApi.post('/api/auth/register-test').send(input),201);
  assert.equal(client.user.role,'client');
  await ok(testApi.post('/api/auth/register-test').send(input),409);
  const driver = await ok(testApi.post('/api/auth/register-test').send({...input,phone:'0701020321',role:'livreur'}),201);
  assert.equal(driver.user.role,'livreur');
  const d = (await db.query('SELECT * FROM drivers WHERE user_id=$1',[driver.user.id])).rows[0];
  assert.equal(d.available,false);
  assert.equal(d.commission_value,5);
  await ok(testApi.get('/api/admin/clients').set('Authorization','Bearer '+driver.token),403);
});

test('abonnements du mois : tarifs par rôle, règlement manuel et protection contre les doublons', async () => {
  const mine = await ok(as('driver','get','/api/subscription/me'));
  assert.equal(mine.amount,700);
  assert.equal(mine.paid,false);
  const {rows:[depot]}=await db.query("INSERT INTO users (full_name,phone,password_hash,role,verified) VALUES ('Dépôt test','0701020331',$1,'resp_stocks',TRUE) RETURNING id",[await bcrypt.hash('depot-test-123',4)]);
  const depotLogin=await ok(api.post('/api/auth/login').send({phone:'0701020331',password:'depot-test-123'}));
  const d=await ok(api.get('/api/subscription/me').set('Authorization','Bearer '+depotLogin.token));
  assert.equal(d.amount,1200);
  await ok(as('driver','get','/api/admin/subscriptions'),403);
  const payload={period:mine.period,reference:'Reçu test 001',confirmed:true};
  await ok(as('driver','post','/api/admin/subscriptions/'+driverId+'/record').send(payload),403);
  const recorded=await ok(as('admin','post','/api/admin/subscriptions/'+driverId+'/record').send(payload),201);
  assert.equal(recorded.amount,700);
  await ok(as('admin','post','/api/admin/subscriptions/'+driverId+'/record').send(payload),409);
  assert.equal((await ok(as('driver','get','/api/subscription/me'))).paid,true);
  assert.equal((await ok(as('admin','post','/api/admin/subscriptions/'+depot.id+'/record').send({...payload,reference:'Reçu test 002'}),201)).amount,1200);
  const summary=await ok(as('driver','get','/api/driver/earnings'));
  assert.equal(summary.commissions,250);
});

test('healthcheck vérifie aussi la base de données', async () => {
  assert.deepEqual(await ok(api.get('/api/health')), {ok:true});
  const unavailable=request(createApp({db:{query:async()=>{throw new Error('DB indisponible')}},secret,webhookSecret}));
  assert.deepEqual(await ok(unavailable.get('/api/health'),503),{ok:false});
});

import 'dotenv/config';
import { createApp } from './app.js';
import { createPgDb } from './db.js';
import { createNotifier } from './services/notify.js';
import { subscriptionDDL } from './services/subscriptions.js';
import { createWaveGateway } from './services/payments/wave.js';

const { PORT = 4000, DATABASE_URL, JWT_SECRET, PAYMENT_WEBHOOK_SECRET, CORS_ORIGIN = 'http://localhost:5173' } = process.env;
for (const [k, v] of Object.entries({ DATABASE_URL, JWT_SECRET, PAYMENT_WEBHOOK_SECRET }))
  if (!v || (k !== 'DATABASE_URL' && v.length < 32)) throw new Error(`Variable ${k} absente ou trop courte`);
const waveConfig = [process.env.WAVE_API_KEY, process.env.WAVE_WEBHOOK_SECRET, process.env.PUBLIC_WEB_URL];
if (waveConfig.some(Boolean) && !waveConfig.every(Boolean)) throw new Error('Configurer WAVE_API_KEY, WAVE_WEBHOOK_SECRET et PUBLIC_WEB_URL ensemble');
if (process.env.WAVE_WEBHOOK_SECRET && process.env.WAVE_WEBHOOK_SECRET.length < 32)
  throw new Error('WAVE_WEBHOOK_SECRET doit contenir au moins 32 caractères');
if (process.env.PUBLIC_WEB_URL && new URL(process.env.PUBLIC_WEB_URL).protocol !== 'https:')
  throw new Error('PUBLIC_WEB_URL doit utiliser HTTPS pour le paiement Wave');

const db = createPgDb(DATABASE_URL);
// Migration additive : conserve les commandes et les comptes déjà enregistrés.
await db.tx(async c => {
  await c.query('SELECT pg_advisory_xact_lock(428502)');
  await c.query(subscriptionDDL);
});
createApp({
  db, secret: JWT_SECRET, webhookSecret: PAYMENT_WEBHOOK_SECRET,
  notifier: createNotifier(), corsOrigin: CORS_ORIGIN,
  testInvite: process.env.TEST_REGISTRATION_INVITE,
  trustProxy: process.env.TRUST_PROXY === '1' ? 1 : false,
  paymentGateway: waveConfig.every(Boolean)
    ? createWaveGateway({ apiKey: process.env.WAVE_API_KEY, webhookSecret: process.env.WAVE_WEBHOOK_SECRET, publicWebUrl: process.env.PUBLIC_WEB_URL })
    : null,
}).listen(PORT, '0.0.0.0', () => console.log(`API sur http://localhost:${PORT}`));

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { auth, HttpError } from './http.js';
import authRoutes from './routes/auth.js';
import clientRoutes from './routes/client.js';
import driverRoutes from './routes/driver.js';
import adminRoutes from './routes/admin.js';
import { subscriptionStatus } from './services/subscriptions.js';
import { route } from './http.js';
import paymentRoutes from './routes/payments.js';

export function createApp({ db, secret, webhookSecret, notifier, corsOrigin, paymentGateway, testInvite, trustProxy = false }) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(helmet(), cors({ origin: corsOrigin?.split(',').map(origin => origin.trim()).filter(Boolean) }));
  app.use(express.json({ limit: '100kb', verify: (req, res, buf) => { req.rawBody = buf; } }));
  const deps = { db, secret, webhookSecret, notifier, paymentGateway, testInvite, authenticate: auth(db, secret) };
  app.get('/api/health', async (req,res) => {
    try { await db.query('SELECT 1'); res.json({ok:true}); }
    catch { res.status(503).json({ok:false}); }
  });
  app.get('/api/subscription/me', deps.authenticate('livreur','resp_stocks'), route(async (req,res) => res.json(await subscriptionStatus(db,req.user.id,req.user.role))));
  app.use('/api/auth', authRoutes(deps));
  app.use('/api/payments', paymentRoutes(deps));
  app.use('/api/driver', driverRoutes(deps));
  app.use('/api/admin', adminRoutes(deps));
  app.use('/api', clientRoutes(deps));
  app.use((err, req, res, next) => {
    if (err instanceof ZodError)
      return res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join(', ') });
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.code === '23505') return res.status(409).json({ error: 'Cet enregistrement existe déjà' });
    if (err.code === '23503') return res.status(400).json({ error: 'Référence inconnue' });
    if (err.type) return res.status(err.status ?? 400).json({ error: 'Requête invalide' });
    console.error(err);
    res.status(500).json({ error: 'Erreur interne' });
  });
  return app;
}

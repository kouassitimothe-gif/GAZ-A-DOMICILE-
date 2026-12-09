import jwt from 'jsonwebtoken';
import { createHmac } from 'node:crypto';
import { z } from 'zod';

export const passwordSchema = z.string().min(8).refine(p => Buffer.byteLength(p, 'utf8') <= 72, 'Mot de passe : 72 octets maximum');
export const credentialVersion = (hash, secret) => createHmac('sha256', secret).update('credential-version:' + hash).digest('hex');

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

export const STAFF = ['super_admin', 'admin', 'resp_commandes', 'resp_stocks', 'resp_livreurs', 'comptable', 'service_client'];
const ADMINS = ['super_admin', 'admin'];
export const PERMISSIONS = {
  dashboard: STAFF,
  orders_read: [...ADMINS, 'resp_commandes', 'resp_livreurs', 'comptable', 'service_client'],
  orders_write: [...ADMINS, 'resp_commandes', 'resp_livreurs'],
  catalog: ADMINS,
  stock: [...ADMINS, 'resp_stocks'],
  drivers: [...ADMINS, 'resp_livreurs'],
  finance: [...ADMINS, 'comptable'],
  clients: [...ADMINS, 'service_client'],
};

/** Vérifie le jeton puis relit le compte : un compte désactivé perd l'accès immédiatement. */
export function auth(db, secret) {
  return (...roles) => async (req, res, next) => {
    try {
      const token = req.headers.authorization?.replace(/^Bearer /, '');
      let claims;
      try { claims = jwt.verify(token, secret, { algorithms: ['HS256'] }); } catch { fail(401, 'Authentification requise'); }
      if (typeof claims.sub !== 'string' || !/^\d+$/.test(claims.sub) || typeof claims.cv !== 'string') fail(401, 'Session expirée');
      const { rows: [u] } = await db.query('SELECT id, full_name, phone, role, active, verified, password_hash FROM users WHERE id=$1', [claims.sub]);
      if (!u || !u.active || !u.verified) fail(401, 'Compte inactif');
      if (roles.length && !roles.includes(u.role)) fail(403, 'Accès refusé');
      if (claims.cv !== credentialVersion(u.password_hash, secret)) fail(401, 'Session expirée');
      const { password_hash, ...safeUser } = u;
      req.user = safeUser;
      next();
    } catch (e) { next(e); }
  };
}
export const route = (fn) => (req, res, next) => fn(req, res).catch(next);
export const audit = (c, userId, action, detail) =>
  c.query('INSERT INTO audit_log (user_id, action, detail) VALUES ($1,$2,$3)', [userId, action, detail]);

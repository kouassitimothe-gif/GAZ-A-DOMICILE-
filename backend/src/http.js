import jwt from 'jsonwebtoken';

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
      let id;
      try { id = jwt.verify(token, secret).sub; } catch { fail(401, 'Authentification requise'); }
      const { rows: [u] } = await db.query('SELECT id, full_name, phone, role, active, verified FROM users WHERE id=$1', [id]);
      if (!u || !u.active || !u.verified) fail(401, 'Compte inactif');
      if (roles.length && !roles.includes(u.role)) fail(403, 'Accès refusé');
      req.user = u;
      next();
    } catch (e) { next(e); }
  };
}
export const route = (fn) => (req, res, next) => fn(req, res).catch(next);
export const audit = (c, userId, action, detail) =>
  c.query('INSERT INTO audit_log (user_id, action, detail) VALUES ($1,$2,$3)', [userId, action, detail]);

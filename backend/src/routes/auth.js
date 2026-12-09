import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { randomInt, createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { route, fail, credentialVersion, passwordSchema, audit } from '../http.js';

const phone = z.string().regex(/^0\d{9}$/, 'Numéro ivoirien à 10 chiffres attendu');
const otp = z.string().regex(/^\d{6}$/, 'Code à 6 chiffres attendu');
const password = passwordSchema;
const profile = ({ id, full_name, role }) => ({ id, full_name, role });

export default function authRoutes({ db, secret, notifier, authenticate, testInvite }) {
  const r = Router();
  r.use(rateLimit({ windowMs: 15 * 60_000, limit: 50, standardHeaders: 'draft-7', legacyHeaders: false }));
  const perPhone = rateLimit({
    windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
    skip: (req) => !/^0\d{9}$/.test(typeof req.body?.phone === 'string' ? req.body.phone : ''),
    keyGenerator: (req) => req.body.phone,
  });

  // The purpose is part of the hash, so an OTP cannot be reused for another operation.
  async function issueOtp(c, number, purpose) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const hash = await bcrypt.hash(purpose + ':' + code, 8);
    const { rows } = await c.query(
      `INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES ($1,$2, now() + interval '10 minutes')
       ON CONFLICT (phone) DO UPDATE SET code_hash=$2, expires_at=now() + interval '10 minutes', attempts=0
       WHERE otp_codes.expires_at <= now() + interval '9 minutes' RETURNING phone`,
      [number, hash]);
    return rows.length ? code : null;
  }
  async function deliverOtp(number, code) {
    await notifier.send(number, 'GAZ À DOMICILE : votre code est ' + code);
  }
  // Called in a transaction after locking the account. Invalid attempts must commit.
  async function consumeOtp(c, number, purpose, code) {
    const { rows: [o] } = await c.query(
      'UPDATE otp_codes SET attempts=attempts+1 WHERE phone=$1 AND expires_at>now() AND attempts<5 RETURNING *', [number]);
    if (!o || !(await bcrypt.compare(purpose + ':' + code, o.code_hash))) return false;
    await c.query('DELETE FROM otp_codes WHERE phone=$1', [number]);
    return true;
  }
  const token = (u) => jwt.sign({ sub: String(u.id), cv: credentialVersion(u.password_hash, secret) },
    secret, { algorithm: 'HS256', expiresIn: '24h' });
  const loginResult = (u) => ({ token: token(u), user: profile(u) });

  const testEnabled = typeof testInvite === 'string' && testInvite.length >= 16;
  r.get('/registration-options', (req,res) => res.json({ test_registration: testEnabled }));

  // Test interne : invitation privée, jamais de contournement de SMS ouvert au public.
  r.post('/register-test', perPhone, route(async (req,res) => {
    if (!testEnabled) fail(403, 'Les inscriptions de test sont désactivées.');
    const b = z.object({ full_name:z.string().trim().min(2).max(150), phone, password,
      role:z.enum(['client','livreur']), invite:z.string().min(1).max(256) }).parse(req.body);
    const digest = s => createHash('sha256').update(s).digest();
    if (!timingSafeEqual(digest(b.invite),digest(testInvite))) fail(403,'Code d’invitation incorrect.');
    const hash = await bcrypt.hash(b.password,12);
    const user = await db.tx(async c => {
      const {rows:[created]} = await c.query(
        `INSERT INTO users (full_name,phone,password_hash,role,verified)
          VALUES ($1,$2,$3,$4,TRUE) ON CONFLICT (phone) DO NOTHING RETURNING *`,
        [b.full_name,b.phone,hash,b.role]);
      let u = created;
      if (!u) {
        const {rows:[pending]} = await c.query('SELECT * FROM users WHERE phone=$1 FOR UPDATE',[b.phone]);
        if (!pending || b.role !== 'client' || pending.role !== 'client' || !pending.active || pending.verified ||
            !(await bcrypt.compare(b.password,pending.password_hash))) fail(409,'Ce numéro possède déjà un compte. Connectez-vous ou utilisez un autre numéro.');
        const result = await c.query('UPDATE users SET verified=TRUE WHERE id=$1 RETURNING *',[pending.id]);
        u = result.rows[0];
      }
      if (b.role === 'livreur') await c.query("INSERT INTO drivers (user_id,kind,available,commission_type,commission_value) VALUES ($1,'independant',FALSE,'pourcentage',5)",[u.id]);
      await c.query('DELETE FROM otp_codes WHERE phone=$1',[b.phone]);
      await audit(c,u.id,'inscription_test',b.role);
      return u;
    });
    res.status(201).json(loginResult(user));
  }));

  r.post('/register', perPhone, route(async (req, res) => {
    const b = z.object({ full_name: z.string().min(2).max(150), phone, password, email: z.string().email().optional() }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 12);
    const code = await db.tx(async (c) => {
      const { rows } = await c.query(
        `INSERT INTO users (full_name, phone, email, password_hash) VALUES ($1,$2,$3,$4)
         ON CONFLICT (phone) DO UPDATE SET full_name=$1, email=$3, password_hash=$4
         WHERE NOT users.verified AND users.active AND users.role='client' RETURNING id`,
        [b.full_name, b.phone, b.email ?? null, hash]);
      if (!rows[0]) fail(409, 'Ce numéro possède déjà un compte');
      const code = await issueOtp(c, b.phone, 'register');
      if (!code) fail(429, 'Veuillez patienter une minute avant de redemander un code');
      return code;
    });
    try { await deliverOtp(b.phone, code); }
    catch { fail(503, 'Envoi SMS indisponible. Réessayez ultérieurement.'); }
    res.status(201).json({ message: 'Code envoyé' });
  }));

  r.post('/verify', perPhone, route(async (req, res) => {
    const b = z.object({ phone, code: otp }).parse(req.body);
    const u = await db.tx(async (c) => {
      const { rows: [u] } = await c.query(
        "SELECT * FROM users WHERE phone=$1 AND active AND NOT verified AND role='client' FOR UPDATE", [b.phone]);
      if (!u || !(await consumeOtp(c, b.phone, 'register', b.code))) return null;
      await c.query('UPDATE users SET verified=TRUE WHERE id=$1', [u.id]);
      return u;
    });
    if (!u) fail(400, 'Code invalide ou expiré');
    res.json(loginResult(u));
  }));

  r.post('/login', perPhone, route(async (req, res) => {
    const b = z.object({ phone, password }).parse(req.body);
    const { rows: [u] } = await db.query('SELECT * FROM users WHERE phone=$1 AND active AND verified', [b.phone]);
    if (!u || !(await bcrypt.compare(b.password, u.password_hash))) fail(401, 'Identifiants incorrects');
    res.json(loginResult(u));
  }));

  r.post('/forgot', perPhone, route(async (req, res) => {
    const b = z.object({ phone }).parse(req.body);
    const code = await db.tx(async (c) => {
      const { rows: [u] } = await c.query('SELECT id FROM users WHERE phone=$1 AND active AND verified FOR UPDATE', [b.phone]);
      return u ? issueOtp(c, b.phone, 'reset') : null;
    });
    if (code) {
      try { await deliverOtp(b.phone, code); }
      catch { console.error('Échec envoi OTP de récupération'); }
    }
    res.json({ message: 'Si ce compte existe, un code a été envoyé' });
  }));

  r.post('/reset', perPhone, route(async (req, res) => {
    const b = z.object({ phone, code: otp, password }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 12);
    const changed = await db.tx(async (c) => {
      const { rows: [u] } = await c.query('SELECT id FROM users WHERE phone=$1 AND active AND verified FOR UPDATE', [b.phone]);
      if (!u || !(await consumeOtp(c, b.phone, 'reset', b.code))) return false;
      await c.query('UPDATE users SET password_hash=$2 WHERE id=$1', [u.id, hash]);
      return true;
    });
    if (!changed) fail(400, 'Code invalide ou expiré');
    res.json({ message: 'Mot de passe modifié' });
  }));

  r.get('/me', authenticate(), (req, res) => res.json(req.user));
  return r;
}

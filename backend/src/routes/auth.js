import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { route, fail } from '../http.js';

const phone = z.string().regex(/^0\d{9}$/, 'Numéro ivoirien à 10 chiffres attendu');
const password = z.string().min(8).max(72);

export default function authRoutes({ db, secret, notifier, authenticate }) {
  const r = Router();
  r.use(rateLimit({ windowMs: 15 * 60_000, limit: 50 }));

  async function sendOtp(number) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await db.query(
      `INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES ($1,$2, now() + interval '10 minutes')
       ON CONFLICT (phone) DO UPDATE SET code_hash=$2, expires_at=now() + interval '10 minutes', attempts=0`,
      [number, await bcrypt.hash(code, 8)]);
    await notifier.send(number, `GAZ À DOMICILE : votre code est ${code}`);
  }
  async function checkOtp(number, code) {
    const { rows: [o] } = await db.query(
      'UPDATE otp_codes SET attempts=attempts+1 WHERE phone=$1 AND expires_at>now() RETURNING *', [number]);
    if (!o || o.attempts > 5 || !(await bcrypt.compare(code, o.code_hash))) fail(400, 'Code invalide ou expiré');
    await db.query('DELETE FROM otp_codes WHERE phone=$1', [number]);
  }
  const token = (id) => jwt.sign({ sub: id }, secret, { expiresIn: '7d' });

  r.post('/register', route(async (req, res) => {
    const b = z.object({ full_name: z.string().min(2), phone, password, email: z.string().email().optional() }).parse(req.body);
    const hash = await bcrypt.hash(b.password, 12);
    // Un compte non vérifié peut être réinscrit ; un compte vérifié ne peut pas être écrasé.
    const { rows } = await db.query(
      `INSERT INTO users (full_name, phone, email, password_hash) VALUES ($1,$2,$3,$4)
       ON CONFLICT (phone) DO UPDATE SET full_name=$1, email=$3, password_hash=$4 WHERE NOT users.verified RETURNING id`,
      [b.full_name, b.phone, b.email ?? null, hash]);
    if (!rows[0]) fail(409, 'Ce numéro possède déjà un compte');
    await sendOtp(b.phone);
    res.status(201).json({ message: 'Code envoyé' });
  }));

  r.post('/verify', route(async (req, res) => {
    const b = z.object({ phone, code: z.string() }).parse(req.body);
    await checkOtp(b.phone, b.code);
    const { rows: [u] } = await db.query('UPDATE users SET verified=TRUE WHERE phone=$1 RETURNING id, full_name, role', [b.phone]);
    res.json({ token: token(u.id), user: u });
  }));

  r.post('/login', route(async (req, res) => {
    const b = z.object({ phone, password: z.string() }).parse(req.body);
    const { rows: [u] } = await db.query('SELECT * FROM users WHERE phone=$1 AND active AND verified', [b.phone]);
    if (!u || !(await bcrypt.compare(b.password, u.password_hash))) fail(401, 'Identifiants incorrects');
    res.json({ token: token(u.id), user: { id: u.id, full_name: u.full_name, role: u.role } });
  }));

  r.post('/forgot', route(async (req, res) => {
    const b = z.object({ phone }).parse(req.body);
    const { rows } = await db.query('SELECT 1 FROM users WHERE phone=$1 AND active AND verified', [b.phone]);
    if (rows[0]) await sendOtp(b.phone);
    res.json({ message: 'Si ce compte existe, un code a été envoyé' });
  }));

  r.post('/reset', route(async (req, res) => {
    const b = z.object({ phone, code: z.string(), password }).parse(req.body);
    await checkOtp(b.phone, b.code);
    await db.query('UPDATE users SET password_hash=$2 WHERE phone=$1', [b.phone, await bcrypt.hash(b.password, 12)]);
    res.json({ message: 'Mot de passe modifié' });
  }));

  r.get('/me', authenticate(), (req, res) => res.json(req.user));
  return r;
}

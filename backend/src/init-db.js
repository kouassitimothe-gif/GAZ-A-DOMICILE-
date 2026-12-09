import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { createPgDb } from './db.js';

const { DATABASE_URL, ADMIN_PHONE, ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL obligatoire');
const db = createPgDb(DATABASE_URL);
const sql = (f) => readFile(new URL('../db/' + f, import.meta.url), 'utf8');
try {
  await db.tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(428501)');
    const { rows: [state] } = await c.query("SELECT to_regclass('public.users') AS users");
    if (state.users) {
      console.log('Base existante conservée ; initialisation ignorée.');
      return;
    }
    if (!/^0\d{9}$/.test(ADMIN_PHONE ?? '') || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10 || Buffer.byteLength(ADMIN_PASSWORD) > 72)
      throw new Error('ADMIN_PHONE ivoirien et ADMIN_PASSWORD de 10 à 72 octets requis pour une nouvelle base');
    await c.query(await sql('schema.sql'));
    await c.query(await sql('seed.sql'));
    await c.query(
      "INSERT INTO users (full_name, phone, password_hash, role, verified) VALUES ('Super administrateur',$1,$2,'super_admin',TRUE)",
      [ADMIN_PHONE, await bcrypt.hash(ADMIN_PASSWORD, 12)]);
    console.log('Base initialisée.');
  });
} finally {
  await db.close();
}

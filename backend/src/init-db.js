import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { createPgDb } from './db.js';

const { DATABASE_URL, ADMIN_PHONE, ADMIN_PASSWORD } = process.env;
if (!ADMIN_PHONE || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10)
  throw new Error('Définissez ADMIN_PHONE et ADMIN_PASSWORD (10 caractères minimum) dans .env');

const db = createPgDb(DATABASE_URL);
const sql = (f) => readFile(new URL(`../db/${f}`, import.meta.url), 'utf8');
await db.tx(async (c) => {
  await c.query(await sql('schema.sql'));
  await c.query(await sql('seed.sql'));
  await c.query(
    `INSERT INTO users (full_name, phone, password_hash, role, verified) VALUES ('Super administrateur',$1,$2,'super_admin',TRUE)`,
    [ADMIN_PHONE, await bcrypt.hash(ADMIN_PASSWORD, 12)],
  );
});
await db.close();
console.log('Base initialisée.');

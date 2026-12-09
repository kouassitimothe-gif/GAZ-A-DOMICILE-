import { fail, audit } from '../http.js';
export const SUBSCRIPTION_FEES = { livreur: 700, resp_stocks: 1200 };
export const currentPeriod = () => new Date().toISOString().slice(0,7); // Abidjan = UTC
export const subscriptionDDL = `CREATE TABLE IF NOT EXISTS subscription_receipts (
  user_id INT NOT NULL REFERENCES users(id),
  period TEXT NOT NULL CHECK (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount INT NOT NULL CHECK (amount > 0),
  reference TEXT NOT NULL,
  recorded_by INT NOT NULL REFERENCES users(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,period)
);`;
export async function subscriptionStatus(db,userId,role) {
  const amount = SUBSCRIPTION_FEES[role];
  if (!amount) fail(403,'Aucun abonnement pour ce profil');
  const period = currentPeriod();
  const {rows:[receipt]} = await db.query('SELECT amount,paid_at,reference FROM subscription_receipts WHERE user_id=$1 AND period=$2',[userId,period]);
  return {period,amount,paid:Boolean(receipt),receipt:receipt??null};
}
export async function recordSubscription(db,userId,actorId,period,reference) {
  if (period !== currentPeriod()) fail(409,'Le mois a changé : actualisez la page.');
  return db.tx(async c => {
    const {rows:[u]} = await c.query('SELECT role,active,verified FROM users WHERE id=$1 FOR UPDATE',[userId]);
    const amount = SUBSCRIPTION_FEES[u?.role];
    if (!amount || !u.active || !u.verified) fail(404,'Compte abonné introuvable');
    const {rows:[receipt]} = await c.query(
      'INSERT INTO subscription_receipts (user_id,period,amount,reference,recorded_by) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING *',
      [userId,period,amount,reference,actorId]);
    if (!receipt) fail(409,'Règlement déjà enregistré pour ce mois');
    await audit(c,actorId,'reglement_abonnement','#'+userId+' '+period+' '+amount+' FCFA');
    return receipt;
  });
}

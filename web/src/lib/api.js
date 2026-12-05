export const getToken = () => { try { return localStorage.getItem('token'); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem('token', t) : localStorage.removeItem('token'); } catch {} };
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(getToken() && { Authorization: `Bearer ${getToken()}` }) },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'Erreur réseau');
  if (res.status !== 204 && data === null)
    throw new Error('API non disponible. Le site est en aperçu; les commandes seront activées après configuration du serveur.');
  return data ?? {};
}
export const fcfa = (n) => `${Number(n).toLocaleString('fr-FR')} FCFA`;
export const STATUS = {
  recue: 'Commande reçue', en_attente: 'En attente de validation', confirmee: 'Confirmée', preparation: 'En préparation',
  livreur_affecte: 'Livreur affecté', en_livraison: 'En cours de livraison', livree: 'Livrée', annulee: 'Annulée / échouée',
};
export const PAYMENTS = { especes: 'Espèces à la livraison', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', wave: 'Wave', moov_money: 'Moov Money' };


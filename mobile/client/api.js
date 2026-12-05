import * as SecureStore from 'expo-secure-store';

const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000/api';
let token = null;
export async function loadToken() { token = await SecureStore.getItemAsync('token'); return token; }
export async function setToken(t) {
  token = t;
  if (t) await SecureStore.setItemAsync('token', t);
  else await SecureStore.deleteItemAsync('token');
}
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur réseau');
  return data;
}
export const fcfa = (n) => `${Number(n).toLocaleString('fr-FR')} FCFA`;
export const STATUS = {
  recue: 'Commande reçue', en_attente: 'En attente', confirmee: 'Confirmée', preparation: 'En préparation',
  livreur_affecte: 'Livreur affecté', en_livraison: 'En cours de livraison', livree: 'Livrée', annulee: 'Annulée / échouée',
};

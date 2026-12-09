import React, { useMemo, useState } from 'react';
import { api, fcfa } from '../lib/api.js';
import SubscriptionCard from '../components/SubscriptionCard.jsx';
import { useData } from '../lib/useData.js';

const LOCATIONS = {
  exterieur: 'Fournisseur', full_available: 'Pleines disponibles', empty_returned: 'Bouteilles vides',
  consigned: 'Consignées', damaged: 'Endommagées', reserved: 'Réservées', in_delivery: 'En livraison', delivered: 'Livrées',
};
const STOCK_PLACES = Object.entries(LOCATIONS).slice(0, 5);

export default function DepotManager({ user, onLogout }) {
  const subscription = useData('/subscription/me');
  const dashboard = useData('/admin/dashboard');
  const products = useData('/admin/products');
  const movements = useData('/admin/stock/movements');
  const [form, setForm] = useState({ product_id: '', quantity: 1, source: 'exterieur', destination: 'full_available', note: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const stock = dashboard.data?.stock || [];
  const lowStock = stock.filter((item) => Number(item.full_available) <= Number(item.low_threshold));
  const totals = useMemo(() => stock.reduce((out, item) => ({
    full: out.full + Number(item.full_available || 0), reserved: out.reserved + Number(item.reserved || 0),
    empty: out.empty + Number(item.empty_returned || 0),
  }), { full: 0, reserved: 0, empty: 0 }), [stock]);

  const refresh = () => { dashboard.reload(); products.reload(); movements.reload(); subscription.reload(); };
  const submitMovement = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await api('/admin/stock/movements', { method: 'POST', body: {
        ...form, product_id: Number(form.product_id), quantity: Number(form.quantity), note: form.note || undefined,
      } });
      setMessage('Mouvement de stock enregistré.');
      setForm({ ...form, quantity: 1, note: '' });
      refresh();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return <div className="depot-page"><div className="session-actions"><button type="button" className="session-logout" onClick={onLogout}>Se déconnecter</button></div>
    <header className="depot-welcome"><div><p className="dashboard-eyebrow">ESPACE DÉPÔT</p><h2>Bonjour{user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''} 👋</h2><p>Gérez les bouteilles, enregistrez les entrées et surveillez les seuils de stock.</p></div><button className="depot-refresh" onClick={refresh}>↻ Actualiser</button></header>
    {(dashboard.error || products.error || movements.error) && <p className="depot-alert" role="status">Données non disponibles : {dashboard.error || products.error || movements.error}. Vérifiez la connexion au serveur.</p>}
    <SubscriptionCard subscription={subscription}/>
    <section className="depot-kpis">
      <article className="depot-kpi"><span>Produits au catalogue</span><b>{products.data?.length ?? '—'}</b><small>Références actives et inactives</small></article>
      <article className="depot-kpi"><span>Bouteilles pleines</span><b>{dashboard.data ? totals.full : '—'}</b><small>Disponibles pour les commandes</small></article>
      <article className="depot-kpi"><span>Bouteilles réservées</span><b>{dashboard.data ? totals.reserved : '—'}</b><small>En attente de préparation</small></article>
      <article className={`depot-kpi ${lowStock.length ? 'has-alert' : ''}`}><span>Alertes de stock</span><b>{dashboard.data ? lowStock.length : '—'}</b><small>{lowStock.length ? 'Réapprovisionnement à prévoir' : 'Aucun seuil dépassé'}</small></article>
    </section>

    <div className="depot-grid">
      <section className="depot-card">
        <div className="depot-section-head"><div><h3>Enregistrer un mouvement</h3><p>Tracez une entrée ou un transfert de bouteilles.</p></div><span className="depot-symbol">＋</span></div>
        <form className="depot-form" onSubmit={submitMovement}>
          <label>Produit<select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}><option value="">Choisir un produit</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>Quantité<input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })}/></label>
          <label>Origine<select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>{STOCK_PLACES.map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
          <label>Destination<select value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })}>{STOCK_PLACES.map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
          <label className="depot-note">Note (facultatif)<input maxLength="200" placeholder="Ex. Réception fournisseur" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}/></label>
          <button className="depot-submit" disabled={busy || !products.data?.length}>{busy ? 'Enregistrement…' : 'Enregistrer le mouvement'}</button>
          {error && <p className="error depot-message">{error}</p>}{message && <p className="depot-success" role="status">{message}</p>}
        </form>
      </section>

      <section className="depot-card depot-stock-card">
        <div className="depot-section-head"><div><h3>État du stock</h3><p>Stock disponible par format et marque.</p></div><span className={`depot-alert-count ${lowStock.length ? 'is-alert' : ''}`}>{dashboard.data ? `${lowStock.length} alerte${lowStock.length > 1 ? 's' : ''}` : '—'}</span></div>
        <div className="table-wrap"><table><thead><tr><th>Produit</th><th>Pleines</th><th>Réservées</th><th>En livraison</th><th>Vides</th><th>Seuil</th></tr></thead><tbody>
          {stock.map((item) => { const isLow = Number(item.full_available) <= Number(item.low_threshold); return <tr key={item.product_id}><td><b>{item.name}</b></td><td>{item.full_available}</td><td>{item.reserved}</td><td>{item.in_delivery}</td><td>{item.empty_returned}</td><td><span className={`status-pill ${isLow ? 'danger' : 'success'}`}>{isLow ? 'À réapprovisionner' : 'OK'}</span></td></tr>; })}
          {dashboard.data && !stock.length && <tr><td colSpan="6">Aucun article en stock pour le moment.</td></tr>}
        </tbody></table></div>
        {lowStock.length > 0 && <div className="depot-low-notice"><b>Réapprovisionnement nécessaire</b><span>{lowStock.map((item) => `${item.name} (${item.full_available} dispo.)`).join(' · ')}</span></div>}
      </section>
    </div>

    <section className="depot-card depot-movements"><div className="depot-section-head"><div><h3>Derniers mouvements</h3><p>Historique des entrées et transferts enregistrés.</p></div><button className="depot-refresh small" onClick={movements.reload}>Actualiser</button></div>
      <div className="table-wrap"><table><thead><tr><th>Date et heure</th><th>Produit</th><th>Quantité</th><th>Depuis</th><th>Vers</th><th>Note</th></tr></thead><tbody>
        {movements.data?.slice(0, 8).map((item) => <tr key={item.id}><td>{new Date(item.created_at).toLocaleString('fr-FR')}</td><td>{item.name}</td><td><b>{item.quantity}</b></td><td>{LOCATIONS[item.source] || item.source}</td><td>{LOCATIONS[item.destination] || item.destination}</td><td>{item.note || '—'}</td></tr>)}
        {movements.data && !movements.data.length && <tr><td colSpan="6">Aucun mouvement enregistré.</td></tr>}
      </tbody></table></div>
    </section>
    <p className="depot-footnote">Les mouvements sont enregistrés dans l’historique du stock. Les indicateurs se mettent à jour après chaque opération.</p>
  </div>;
}

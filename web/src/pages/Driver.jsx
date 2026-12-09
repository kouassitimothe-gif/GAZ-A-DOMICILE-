import React, { useEffect, useMemo, useState } from 'react';
import { api, fcfa } from '../lib/api.js';
import GoogleDeliveryMap, {coordinates, mapsDirections} from '../components/GoogleDeliveryMap.jsx';
import SubscriptionCard from '../components/SubscriptionCard.jsx';
import { useData } from '../lib/useData.js';

const DEMO_MISSION = {
  id: 1042, status: 'en_livraison', total: 8200, payment_method: 'especes', payment_status: 'a_payer',
  client_name: 'Awa K.', client_phone: '07 00 00 00 00', commune: 'Cocody', quartier: 'Angré', landmark: 'près de la pharmacie',
  items: '1 × 6 kg, 1 × 12 kg', instructions: 'Appeler à l’arrivée', latitude: 5.35, longitude: -3.99,
};
const DRIVER_STATUS = { livreur_affecte: 'À prendre en charge', en_livraison: 'En cours de livraison', livree: 'Livrée', annulee: 'Échec / annulée' };

export default function Driver({ user, onLogout }) {
  const subscription = useData('/subscription/me');
  const earnings = useData('/driver/earnings');
  const profile = useData('/driver/profile');
  const missions = useData('/driver/missions');
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('');
  const [empties, setEmpties] = useState('0');
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [incident, setIncident] = useState({ kind: 'retard', description: '' });
  const isDemo = Boolean(profile.error || missions.error);
  useEffect(() => { if (profile.data) setAvailable(Boolean(profile.data.available)); }, [profile.data]);
  const mission = useMemo(() => missions.data?.find((item) => ['livreur_affecte', 'en_livraison'].includes(item.status)), [missions.data]);
  const demoMission = isDemo && !mission ? DEMO_MISSION : null;
  const current = mission || demoMission;
  const completed = missions.data?.filter((item) => ['livree', 'annulee'].includes(item.status)) || [];
  const refresh = () => { profile.reload(); missions.reload(); subscription.reload(); earnings.reload(); };

  const action = async (path, body = {}) => {
    setBusy(true); setError(''); setMessage('');
    try { await api(path, { method: 'POST', body }); setMessage('Mise à jour enregistrée.'); refresh(); return true; }
    catch (e) { setError(e.message); return false; }
    finally { setBusy(false); }
  };
  const updateAvailability = async (value) => {
    setAvailable(value); setError(''); setMessage('');
    try { await api('/driver/availability', { method: 'PUT', body: { available: value } }); profile.reload(); }
    catch (e) { setAvailable(!value); setError(e.message); }
  };
  const confirmDelivery = async (event) => {
    event.preventDefault();
    if (!current || !mission) { setMessage('Aperçu uniquement : aucune mission réelle à confirmer.'); return; }
    if (await action(`/driver/missions/${mission.id}/deliver`, { code, cash_collected: Number(amount || 0), empties_returned: Number(empties) })) {
      setCode(''); setAmount(''); setEmpties('0');
    }
  };
  const reportIncident = async (event) => {
    event.preventDefault();
    if (isDemo) { setMessage('Aperçu uniquement : le signalement ne sera pas envoyé.'); return; }
    if (await api('/driver/incidents', { method: 'POST', body: { order_id: mission?.id, ...incident } }).then(() => true).catch((e) => { setError(e.message); return false; })) {
      setMessage('Incident signalé à l’équipe.'); setIncident({ kind: 'retard', description: '' }); setIncidentOpen(false);
    }
  };

  return <div className="driver-app"><div className="session-actions"><button type="button" className="session-logout" onClick={onLogout}>Se déconnecter</button></div>
    <header className="driver-head"><div><p className="driver-kicker">GAZ À DOMICILE · LIVRAISON</p><h1>Espace livreur</h1><span>Bonjour, {user?.full_name?.split(' ')[0] || 'Yao'}</span></div><label className="availability"><input type="checkbox" checked={available} disabled={!profile.data || busy} onChange={(e) => updateAvailability(e.target.checked)}/><span><i className={available ? 'available-dot on' : 'available-dot'} />{available ? 'Disponible' : 'Indisponible'}</span></label></header>
    <main className="driver-main">
      <SubscriptionCard subscription={subscription}/>
      <section className="card subscription-card"><h3>Mes commissions du mois</h3><strong>{earnings.data ? fcfa(earnings.data.commissions) : '—'}</strong><p>{earnings.data?.deliveries ?? '—'} livraison(s) terminée(s)</p><small>5 % du prix des bouteilles, hors frais de livraison. Montant acquis, pas nécessairement déjà versé.</small></section>
      {isDemo && <p className="driver-demo-banner"><b>Mode aperçu</b> {profile.error || missions.error}. La mission affichée est fictive et aucune action ne sera envoyée.</p>}
      {!isDemo && error && <p className="error driver-feedback">{error}</p>}
      {message && <p className="driver-feedback success-feedback" role="status">{message}</p>}
      <section className="driver-overview"><div><span className="driver-eyebrow">VOTRE JOURNÉE</span><h2>{mission ? 'Mission à effectuer' : 'Prêt pour une mission ?'}</h2><p>{mission ? 'Consultez les détails et mettez à jour la commande.' : 'Activez votre disponibilité pour recevoir des commandes.'}</p></div><button className="driver-refresh" onClick={refresh}>↻ Actualiser</button></section>
      {current ? <article className="driver-mission-card">
        <div className="driver-mission-top"><div><small>COMMANDE</small><h3>#{current.id}</h3></div><span className={`driver-status ${current.status === 'en_livraison' ? 'in-progress' : ''}`}>{DRIVER_STATUS[current.status] || current.status}</span></div>
        <div className="driver-route"><div className="route-point"><i className="route-pin pickup"/><div><small>CLIENT · {current.commune}</small><b>{current.client_name}</b><span>{current.quartier}{current.landmark ? ` · ${current.landmark}` : ''}</span></div></div><div className="route-line"/><div className="route-point"><i className="route-pin drop"/><div><small>ARTICLES À LIVRER</small><b>{current.items || 'Bouteilles de gaz'}</b><span>{current.instructions || 'Suivre les indications du client'}</span></div></div></div>
        <div className="driver-order-bottom"><div><small>À encaisser</small><b>{current.payment_method === 'especes' && current.payment_status !== 'paye' ? fcfa(current.total) : current.payment_status === 'paye' ? 'Déjà payé' : 'Paiement mobile à vérifier'}</b></div><div><small>Commune</small><b>{current.commune}</b></div>{mission && <div><small>Commission estimée (5 %)</small><b>{fcfa(Math.round(current.subtotal * 0.05))}</b></div>}</div>
        <div className="driver-actions"><a href={`tel:${current.client_phone?.replaceAll(' ', '') || ''}`}>☎ &nbsp; Appeler le client</a><a href={mapsDirections(coordinates(current) || `${current.quartier} ${current.commune} Abidjan, Côte d’Ivoire`)} target="_blank" rel="noreferrer">↗ &nbsp; Itinéraire</a></div>
        {mission?.status === 'livreur_affecte' && <div className="driver-action-row"><button className="driver-primary-action" disabled={busy} onClick={() => action(`/driver/missions/${mission.id}/start`)}>Commencer la livraison</button><button className="driver-secondary-action" disabled={busy} onClick={() => action(`/driver/missions/${mission.id}/refuse`)}>Refuser</button></div>}
        {mission && <GoogleDeliveryMap destination={mission} title="Destination du client" navigation/>}
      </article> : <article className="driver-empty"><span>✓</span><h3>Aucune mission en cours</h3><p>Gardez votre statut disponible pour recevoir une nouvelle livraison.</p></article>}

      {mission?.status === 'en_livraison' && <form className="driver-form-card" onSubmit={confirmDelivery}><div className="driver-section-head"><h3>Confirmer la livraison</h3><span>Code client requis</span></div><label>Code de réception à 4 chiffres<input required inputMode="numeric" pattern="[0-9]{4}" maxLength="4" placeholder="Ex. 4827" value={code} onChange={(e) => setCode(e.target.value.replace(/\\D/g, '').slice(0, 4))}/></label><div className="driver-form-grid"><label>Espèces encaissées (FCFA)<input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)}/></label><label>Bouteilles vides récupérées<input type="number" min="0" value={empties} onChange={(e) => setEmpties(e.target.value)}/></label></div><button className="driver-primary-action" disabled={busy || isDemo}>{busy ? 'Confirmation…' : 'Valider la livraison'}</button></form>}
      {demoMission && <div className="driver-form-card driver-demo-form"><div className="driver-section-head"><h3>Confirmer la livraison</h3><span>Exemple seulement</span></div><label>Code de réception à 4 chiffres<input placeholder="Code client" disabled/></label><div className="driver-form-grid"><label>Espèces encaissées<input placeholder="8 200 FCFA" disabled/></label><label>Bouteilles vides<input placeholder="0" disabled/></label></div><button disabled className="driver-primary-action">Valider la livraison</button></div>}
      <section className="driver-support"><div><b>Un problème pendant la tournée ?</b><span>Prévenez l’équipe d’assistance.</span></div><button onClick={() => setIncidentOpen(!incidentOpen)}>Signaler un incident</button></section>
      {incidentOpen && <form className="driver-form-card" onSubmit={reportIncident}><label>Type d’incident<select value={incident.kind} onChange={(e) => setIncident({ ...incident, kind: e.target.value })}><option value="retard">Retard</option><option value="client_absent">Client absent</option><option value="adresse">Adresse introuvable</option><option value="stock">Problème de bouteille</option><option value="autre">Autre</option></select></label><label>Description<textarea required minLength="3" rows="3" value={incident.description} onChange={(e) => setIncident({ ...incident, description: e.target.value })}/></label><button className="driver-primary-action" disabled={busy || isDemo}>Envoyer le signalement</button></form>}
      {completed.length > 0 && <section className="driver-history"><div className="driver-section-head"><h3>Livraisons récentes</h3><span>{completed.length} terminée(s)</span></div>{completed.slice(0, 5).map((item) => <div className="driver-history-row" key={item.id}><b>#{item.id}</b><span>{item.commune} · {item.quartier}</span><strong>{DRIVER_STATUS[item.status]}</strong></div>)}</section>}
      {isDemo && <p className="demo-caption">Démo d’interface seulement · les missions de production nécessitent la connexion à l’API.</p>}
    </main>
  </div>;
}

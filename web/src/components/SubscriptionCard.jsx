import React from 'react';
import {fcfa} from '../lib/api.js';
export default function SubscriptionCard({subscription}) {
  const s=subscription.data;
  return <section className="card subscription-card">
    <h3>Mon abonnement mensuel</h3>
    {s ? <><strong>{fcfa(s.amount)} / mois</strong><p>Mois : {s.period} · {s.paid?'Réglé':'À régler'}</p>
    {s.paid && <p>Référence : {s.receipt?.reference}</p>}
    <small>Le règlement est enregistré par l’administration après réception. Aucun prélèvement automatique.</small></> : <p>{subscription.error?'Abonnement indisponible.':'Chargement…'}</p>}
    <button type="button" className="account-button" onClick={subscription.reload}>Actualiser</button>
  </section>;
}

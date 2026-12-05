import React, { useState } from 'react';

export default function Driver({ user }) {
  const [available, setAvailable] = useState(true);
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('');
  const [empties, setEmpties] = useState('0');
  const [message, setMessage] = useState('');
  return <div className="driver-app">
    <header className="driver-head"><div><h1>Espace livreur</h1><span>Bonjour, {user?.full_name?.split(' ')[0] || 'Yao'}</span></div><label className="availability"><input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)}/><span>{available ? 'Disponible' : 'Indisponible'}</span></label></header>
    <main className="driver-main"><h2>Mission en cours</h2><article className="driver-mission card">
      <div className="mission-heading"><span>Commande n°1042</span><b>En livraison</b></div>
      <p><strong>Awa K.</strong> · 1 × 6 kg, 1 × 12 kg</p><p>Cocody, Angré · Repère : près de la pharmacie</p>
      <div className="cash-due">À encaisser : 8 200 FCFA</div>
      <div className="driver-actions"><a href="tel:+225000000000">Appeler</a><a href="https://maps.google.com/?q=Cocody+Angre+Abidjan" target="_blank" rel="noreferrer">Itinéraire</a></div>
    </article>
    <article className="card delivery-form"><label>Code de réception du client<input inputMode="numeric" maxLength="4" placeholder="4 chiffres" value={code} onChange={(e) => setCode(e.target.value)}/></label><label>Montant encaissé (FCFA)<input type="number" placeholder="8200" value={amount} onChange={(e) => setAmount(e.target.value)}/></label><label>Bouteilles vides récupérées<input type="number" min="0" value={empties} onChange={(e) => setEmpties(e.target.value)}/></label></article>
    <button className="primary-cta" onClick={() => setMessage('Aperçu livreur : la confirmation sera enregistrée lorsque le serveur sera relié.')}>Confirmer la livraison</button>
    <button className="incident-button" onClick={() => setMessage('Le signalement sera envoyé après connexion au serveur.')}>Signaler un incident</button>
    {message && <p className="notice" role="status">{message}</p>}
    <p className="demo-caption">Mission de démonstration · aucune livraison réelle n’est affectée.</p></main>
  </div>;
}


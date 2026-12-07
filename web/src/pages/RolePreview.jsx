import React, { useState } from 'react';

const ROLES = [
  { id: 'client', label: 'Client', icon: '◎' },
  { id: 'livreur', label: 'Livreur', icon: '↗' },
  { id: 'depot', label: 'Gérant de dépôt', icon: '▧' },
];

export default function RolePreview() {
  const [role, setRole] = useState('client');
  return <div className="role-preview">
    <header className="preview-header"><div className="preview-brand">GAZ <b>À DOMICILE</b><span>APERÇU DES ESPACES</span></div><div className="preview-readonly">Démo visuelle · aucune donnée réelle</div></header>
    <main className="preview-main"><div className="preview-intro"><p className="dashboard-eyebrow">UNE APPLICATION, TROIS ESPACES</p><h1>Choisissez un espace à prévisualiser</h1><p>En production, l’espace s’ouvrira automatiquement selon le rôle du compte connecté.</p></div>
      <nav className="preview-role-tabs" aria-label="Prévisualiser un rôle">{ROLES.map((item) => <button key={item.id} className={role === item.id ? 'active' : ''} onClick={() => setRole(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav>
      {role === 'client' ? <ClientPreview/> : role === 'livreur' ? <DriverPreview/> : <DepotPreview/>}
    </main>
  </div>;
}

function ClientPreview() {
  return <section className="preview-dashboard client-preview"><div className="preview-greeting"><div><span className="preview-kicker">ESPACE CLIENT</span><h2>Bonjour, Awa 👋</h2><p>Votre gaz livré chez vous, sans déplacement.</p></div><span className="preview-avatar">AK</span></div>
    <div className="preview-client-grid"><article className="preview-card active-order-card"><div className="preview-card-heading"><div><small>COMMANDE EN COURS</small><h3>Commande n°1042</h3></div><span className="preview-chip blue-chip">En livraison</span></div><div className="preview-progress"><i/><i/><i/><i className="pending"/></div><div className="preview-order-details"><b>2 bouteilles de gaz</b><span>1 × 6 kg · 1 × 12 kg</span><span>Livraison à Cocody, Angré</span></div><button className="preview-primary">Suivre ma commande　↗</button></article>
      <article className="preview-card client-shortcuts"><h3>Commander à nouveau</h3><p>Choisissez votre format habituel.</p><div className="preview-gas-products"><div><span className="mini-bottle">6</span><b>Gaz 6 kg</b><small>À partir de 2 500 FCFA</small></div><div><span className="mini-bottle tall">12</span><b>Gaz 12 kg</b><small>À partir de 5 500 FCFA</small></div></div><button className="preview-outline">Voir le catalogue</button></article></div>
    <article className="preview-card preview-history"><div className="preview-card-heading"><h3>Mes dernières commandes</h3><span className="preview-link">Tout afficher　→</span></div><div className="preview-list-row"><b>#1042</b><span>2 bouteilles · 07 déc. 2026</span><strong>8 200 FCFA</strong><em>En cours</em></div><div className="preview-list-row"><b>#1031</b><span>Gaz 12 kg · 29 nov. 2026</span><strong>6 000 FCFA</strong><em className="done">Livrée</em></div></article>
    <div className="preview-note">Aperçu client : catalogue, panier, paiement et suivi détaillé sont déjà dans l’application.</div>
  </section>;
}

function DriverPreview() {
  return <section className="preview-dashboard driver-preview"><div className="preview-greeting"><div><span className="preview-kicker">ESPACE LIVREUR</span><h2>Bonjour, Yao 👋</h2><p>Voici votre tournée du jour.</p></div><span className="availability-demo"><i/> Disponible</span></div><div className="driver-preview-stats"><article className="preview-card"><small>MISSIONS DU JOUR</small><b>6</b><span>1 en cours</span></article><article className="preview-card"><small>LIVRAISONS TERMINÉES</small><b>5</b><span>sur votre tournée</span></article><article className="preview-card"><small>COMMISSIONS ESTIMÉES</small><b>12 500 FCFA</b><span>aujourd’hui</span></article></div>
    <article className="preview-card preview-mission"><div className="preview-card-heading"><div><small>MISSION EN COURS · COMMANDE #1042</small><h3>Livrer à Cocody, Angré</h3></div><span className="preview-chip blue-chip">En livraison</span></div><div className="preview-mission-grid"><div><small>CLIENT</small><b>Awa K.</b><span>Appeler à l’arrivée</span></div><div><small>ARTICLES</small><b>1 × 6 kg, 1 × 12 kg</b><span>2 bouteilles</span></div><div><small>À ENCAISSER</small><b>8 200 FCFA</b><span>Espèces à la livraison</span></div></div><div className="preview-mission-actions"><button className="preview-primary">☎ Appeler le client</button><button className="preview-outline">↗ Ouvrir l’itinéraire</button></div><div className="preview-code-row"><label>Code de réception client <span>4 chiffres</span></label><div><span>• • • •</span><button>Confirmer la livraison</button></div></div></article>
    <div className="preview-note">Aperçu livreur : missions affectées, disponibilité, confirmation par code et signalement d’incident.</div>
  </section>;
}

function DepotPreview() {
  return <section className="preview-dashboard depot-preview"><div className="preview-greeting"><div><span className="preview-kicker">ESPACE GÉRANT DE DÉPÔT</span><h2>Bonjour, Koffi 👋</h2><p>Surveillez le stock et les mouvements du dépôt.</p></div><button className="preview-outline">↻ Actualiser</button></div><div className="depot-preview-stats"><article className="preview-card"><small>BOUTEILLES PLEINES</small><b>56</b><span>disponibles</span></article><article className="preview-card"><small>BOUTEILLES RÉSERVÉES</small><b>10</b><span>à préparer</span></article><article className="preview-card"><small>VIDES RÉCUPÉRÉES</small><b>37</b><span>retours clients</span></article><article className="preview-card warning-stat"><small>ALERTES DE STOCK</small><b>1</b><span>réapprovisionnement requis</span></article></div>
    <div className="preview-depot-grid"><article className="preview-card"><div className="preview-card-heading"><div><h3>Stock par produit</h3><small>Disponibilité actuelle</small></div><span className="preview-chip warn-chip">1 alerte</span></div><div className="preview-stock-row"><b>Gaz 6 kg · Petroci</b><span>48 pleines</span><em className="done">Disponible</em></div><div className="preview-stock-row"><b>Gaz 12 kg · Corlay</b><span>8 pleines</span><em className="low">Stock faible</em></div><div className="preview-stock-row"><b>Gaz 12 kg · Petroci</b><span>11 pleines</span><em className="done">Disponible</em></div></article>
    <article className="preview-card preview-movement"><div className="preview-card-heading"><div><h3>Mouvement rapide</h3><small>Enregistrer une entrée fournisseur</small></div><span className="movement-plus">＋</span></div><label>Produit<select defaultValue=""> <option value="">Choisir un produit</option><option>Gaz 6 kg · Petroci</option><option>Gaz 12 kg · Corlay</option></select></label><label>Quantité<input type="number" placeholder="Ex. 20 bouteilles"/></label><button className="preview-primary">Enregistrer l’entrée</button></article></div>
    <article className="preview-card preview-history"><div className="preview-card-heading"><h3>Derniers mouvements</h3><span className="preview-link">Historique complet　→</span></div><div className="preview-list-row"><b>Entrée fournisseur</b><span>Gaz 6 kg · aujourd’hui, 09:42</span><strong>+20</strong><em className="done">Enregistré</em></div><div className="preview-list-row"><b>Réapprovisionnement</b><span>Gaz 12 kg · hier, 16:10</span><strong>+12</strong><em className="done">Enregistré</em></div></article>
    <div className="preview-note">Aperçu dépôt : accès réservé au rôle « Responsable stocks » ; les opérations réelles passent par l’API sécurisée.</div>
  </section>;
}

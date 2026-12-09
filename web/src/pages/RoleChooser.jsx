import React from 'react';

const SPACES = [
  { id: 'client', icon: '⌂', title: 'Je suis client', body: 'Commander une bouteille, suivre mes livraisons et gérer mes adresses.', action: 'Commander du gaz', tone: 'customer', open: true },
  { id: 'livreur', icon: '↗', title: 'Je suis livreur', body: 'Accéder à mes missions, à mon itinéraire et aux confirmations de livraison.', action: 'Ouvrir mon espace livreur', tone: 'courier', open: false },
  { id: 'depot', icon: '▧', title: 'Je gère un dépôt', body: 'Suivre les stocks, signaler les entrées et consulter les mouvements.', action: 'Ouvrir l’espace dépôt', tone: 'depot', open: false },
];

export default function RoleChooser({ onSelect, onBack }) {
  return <div className="role-chooser-content">
    <div className="role-chooser-brand"><span>♨</span><div><b>GAZ À DOMICILE</b><small>La bonne flamme, livrée chez vous</small></div></div>
    <section className="role-chooser-card">
      <p className="dashboard-eyebrow">BIENVENUE</p><h1>Quel espace souhaitez-vous ouvrir ?</h1><p className="role-chooser-intro">Choisissez votre profil pour continuer.</p>
      <div className="role-choice-list">{SPACES.map((space) => <button type="button" className={`role-choice ${space.tone}`} key={space.id} onClick={() => onSelect(space.id)}>
        <span className="role-choice-icon" aria-hidden="true">{space.icon}</span><span className="role-choice-copy"><b>{space.title}</b><small>{space.body}</small><strong>{space.action} <i>→</i></strong></span><span className="role-choice-arrow" aria-hidden="true">›</span>
      </button>)}</div>
      <p className="role-chooser-security">Les inscriptions de test sont possibles sur invitation privée pour les clients et les livreurs. L’espace dépôt reste réservé aux comptes autorisés. Le choix d’un espace ne change pas les droits de votre compte.</p>
    </section>
  </div>;
}

import React, { useEffect, useState } from 'react';
import { api, setToken } from '../lib/api.js';

const SPACE_NAMES = { client: 'client', livreur: 'livreur', depot: 'gérant de dépôt' };
const matchesSpace = (space, userRole) => space === 'depot'
  ? ['resp_stocks', 'admin', 'super_admin'].includes(userRole)
  : space === userRole;

export default function Auth({ onLogin, expectedRole = 'client' }) {
  const [testRegistration, setTestRegistration] = useState(false);
  useEffect(() => { let active = true; api('/auth/registration-options').then(d => { if(active) setTestRegistration(d.test_registration === true); }).catch(() => {}); return () => {active=false;}; }, []);
  const allowRegistration = expectedRole === 'client' || (expectedRole === 'livreur' && testRegistration);
  const [mode, setMode] = useState('login'); // login | register | verify | forgot | reset
  const [f, setF] = useState({ full_name: '', phone: '', password: '', code: '', invite: '' });
  const [error, setError] = useState('');
  const field = (name, label, type = 'text') =>
    <input type={type} placeholder={label} aria-label={label} required value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} />;
  const done = (d) => {
    if (!matchesSpace(expectedRole, d.user.role)) {
      const actual = d.user.role === 'client' ? 'client' : d.user.role === 'livreur' ? 'livreur' : d.user.role === 'resp_stocks' ? 'gérant de dépôt' : 'administrateur';
      setError(`Ce compte est enregistré comme ${actual}. Choisis l’espace correspondant pour te connecter.`);
      return;
    }
    setToken(d.token); onLogin(d.user);
  };

  async function submit(e) {
    e.preventDefault(); setError('');
    const { full_name, phone, password, code } = f;
    try {
      if (mode === 'login') done(await api('/auth/login', { method: 'POST', body: { phone, password } }));
      if (mode === 'register') {
        if (testRegistration && ['client','livreur'].includes(expectedRole)) done(await api('/auth/register-test', { method:'POST', body:{full_name,phone,password,role:expectedRole,invite:f.invite} }));
        else { await api('/auth/register', { method: 'POST', body: { full_name, phone, password } }); setMode('verify'); }
      }
      if (mode === 'verify') done(await api('/auth/verify', { method: 'POST', body: { phone, code } }));
      if (mode === 'forgot') { await api('/auth/forgot', { method: 'POST', body: { phone } }); setF({ ...f, password: '' }); setMode('reset'); }
      if (mode === 'reset') { await api('/auth/reset', { method: 'POST', body: { phone, code, password } }); setMode('login'); }
    } catch (err) { setError(mode === 'register' && /SMS indisponible/i.test(err.message) ? 'SMS indisponible. Pour les tests internes, demande à ton administrateur de créer ou activer ton compte de test sans SMS.' : err.message); }
  }
  const titles = { login: 'Connexion', register: 'Créer un compte ' + expectedRole, verify: 'Code reçu par SMS', forgot: 'Mot de passe oublié', reset: 'Nouveau mot de passe' };
  return (
    <form className="card auth-form" onSubmit={submit}>
      <p className="auth-space-label">ESPACE {expectedRole === 'depot' ? 'GÉRANT DE DÉPÔT' : expectedRole.toUpperCase()}</p>
      <h2>{titles[mode]}</h2>
      {mode === 'register' && field('full_name', 'Nom et prénom')}
      {['login', 'register', 'forgot'].includes(mode) && field('phone', 'Téléphone (10 chiffres)', 'tel')}
      {['verify', 'reset'].includes(mode) && field('code', 'Code à 6 chiffres')}
      {['login', 'register', 'reset'].includes(mode) && field('password', 'Mot de passe (8 caractères min.)', 'password')}
      {mode === 'register' && testRegistration && <>{field('invite', 'Code privé d’invitation', 'password')}<p className="auth-access-note">Phase de test : aucun SMS nécessaire. Utilise uniquement un numéro que tu contrôles.</p></>}
      {error && <p className="error" role="alert">{error}</p>}
      {!allowRegistration && mode === 'login' && <p className="auth-access-note">Cet espace est réservé aux comptes créés par l’administration. Si tu n’as pas encore tes identifiants, contacte ton responsable.</p>}
      <div className="tabs">
        <button>Valider</button>
        {allowRegistration && <button type="button" className="alt" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
          {mode === 'login' ? 'Créer un compte ' + expectedRole : 'Se connecter'}</button>}
        {mode === 'login' && <button type="button" className="alt" onClick={() => { setError(''); setMode('forgot'); }}>Mot de passe oublié</button>}
        {mode !== 'login' && mode !== 'register' && <button type="button" className="alt" onClick={() => { setError(''); setMode('login'); }}>Retour à la connexion</button>}
      </div>
    </form>
  );
}

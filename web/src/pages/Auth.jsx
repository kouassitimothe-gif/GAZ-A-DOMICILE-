import React, { useState } from 'react';
import { api, setToken } from '../lib/api.js';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login'); // login | register | verify | forgot | reset
  const [f, setF] = useState({ full_name: '', phone: '', password: '', code: '' });
  const [error, setError] = useState('');
  const field = (name, label, type = 'text') =>
    <input type={type} placeholder={label} aria-label={label} required value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} />;
  const done = (d) => { setToken(d.token); onLogin(d.user); };

  async function submit(e) {
    e.preventDefault(); setError('');
    const { full_name, phone, password, code } = f;
    try {
      if (mode === 'login') done(await api('/auth/login', { method: 'POST', body: { phone, password } }));
      if (mode === 'register') { await api('/auth/register', { method: 'POST', body: { full_name, phone, password } }); setMode('verify'); }
      if (mode === 'verify') done(await api('/auth/verify', { method: 'POST', body: { phone, code } }));
      if (mode === 'forgot') { await api('/auth/forgot', { method: 'POST', body: { phone } }); setF({ ...f, password: '' }); setMode('reset'); }
      if (mode === 'reset') { await api('/auth/reset', { method: 'POST', body: { phone, code, password } }); setMode('login'); }
    } catch (err) { setError(err.message); }
  }
  const titles = { login: 'Connexion', register: 'Créer un compte', verify: 'Code reçu par SMS', forgot: 'Mot de passe oublié', reset: 'Nouveau mot de passe' };
  return (
    <form className="card" onSubmit={submit}>
      <h2>{titles[mode]}</h2>
      {mode === 'register' && field('full_name', 'Nom et prénom')}
      {['login', 'register', 'forgot'].includes(mode) && field('phone', 'Téléphone (10 chiffres)', 'tel')}
      {['verify', 'reset'].includes(mode) && field('code', 'Code à 6 chiffres')}
      {['login', 'register', 'reset'].includes(mode) && field('password', 'Mot de passe (8 caractères min.)', 'password')}
      {error && <p className="error">{error}</p>}
      <div className="tabs">
        <button>Valider</button>
        <button type="button" className="alt" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'Créer un compte' : 'Se connecter'}</button>
        {mode === 'login' && <button type="button" className="alt" onClick={() => setMode('forgot')}>Mot de passe oublié</button>}
      </div>
    </form>
  );
}

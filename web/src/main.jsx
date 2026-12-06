import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getToken, setToken } from './lib/api.js';
import Auth from './pages/Auth.jsx';
import Shop from './pages/Shop.jsx';
import Admin from './pages/Admin.jsx';
import Driver from './pages/Driver.jsx';
import './styles.css';

function App() {
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  useEffect(() => { if (getToken()) api('/auth/me').then(setUser).catch(() => setToken(null)); }, []);
  const staff = user && !['client', 'livreur'].includes(user.role);
  return (
    !user && showAuth ? <div className="auth-page"><button className="auth-back" onClick={() => setShowAuth(false)}>‹ Retour au catalogue</button><img src={`${import.meta.env.BASE_URL}logo-gaz-a-domicile.jpg`} alt="GAZ À DOMICILE"/><Auth onLogin={(u) => { setUser(u); setShowAuth(false); }} /></div>
      : staff ? <Admin role={user.role} />
      : user?.role === 'livreur' ? <Driver user={user} />
      : <Shop user={user} askLogin={() => setShowAuth(true)} />
  );
}
createRoot(document.getElementById('root')).render(<App />);


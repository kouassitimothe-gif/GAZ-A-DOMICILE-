import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getToken, setToken } from './lib/api.js';
import Auth from './pages/Auth.jsx';
import Shop from './pages/Shop.jsx';
import Admin from './pages/Admin.jsx';
import './styles.css';

function App() {
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  useEffect(() => { if (getToken()) api('/auth/me').then(setUser).catch(() => setToken(null)); }, []);
  const logout = () => { setToken(null); setUser(null); };
  const staff = user && !['client', 'livreur'].includes(user.role);
  return (
    <>
      <header>
        <strong>🔥 GAZ À DOMICILE</strong>
        {user ? <><span>{user.full_name}</span><button onClick={logout}>Déconnexion</button></>
          : <button onClick={() => setShowAuth(!showAuth)}>{showAuth ? 'Catalogue' : 'Connexion'}</button>}
      </header>
      <main>
        {!user && showAuth ? <Auth onLogin={(u) => { setUser(u); setShowAuth(false); }} />
          : staff ? <Admin role={user.role} />
          : user?.role === 'livreur' ? <p className="card">Les livreurs utilisent l’application mobile livreur.</p>
          : <Shop user={user} askLogin={() => setShowAuth(true)} />}
      </main>
    </>
  );
}
createRoot(document.getElementById('root')).render(<App />);

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getToken, setToken } from './lib/api.js';
import Auth from './pages/Auth.jsx';
import Shop from './pages/Shop.jsx';
import Admin from './pages/Admin.jsx';
import Driver from './pages/Driver.jsx';
import DepotManager from './pages/DepotManager.jsx';
import RolePreview from './pages/RolePreview.jsx';
import RoleChooser from './pages/RoleChooser.jsx';
import './styles.css';

function App() {
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authSpace, setAuthSpace] = useState(null);
  const params = new URLSearchParams(window.location.search);
  const rolePreview = params.get('apercu') === 'espaces';
  useEffect(() => { if (!rolePreview && getToken()) api('/auth/me').then(setUser).catch(() => setToken(null)); }, [rolePreview]);
  const staff = user && !['client', 'livreur'].includes(user.role);
  if (rolePreview) return <RolePreview />;
  const askLogin = () => { setAuthSpace(null); setShowAuth(true); };
  const closeAuth = () => { setShowAuth(false); setAuthSpace(null); };
  const logout = () => { setToken(null); setUser(null); closeAuth(); };
  return (
    !user && showAuth ? <div className="auth-page auth-flow"><button className="auth-back" onClick={closeAuth}>‹ Retour à l’accueil</button>
      {!authSpace ? <RoleChooser onSelect={setAuthSpace} onBack={closeAuth} /> : <>
        <img src={`${import.meta.env.BASE_URL}logo-gaz-a-domicile.jpg`} alt="GAZ À DOMICILE"/>
        <button className="auth-change-space" onClick={() => setAuthSpace(null)}>‹ Changer d’espace</button>
        <Auth expectedRole={authSpace} onLogin={(u) => { setUser(u); closeAuth(); }} />
      </>}
    </div>
      : user?.role === 'resp_stocks' ? <DepotManager user={user} onLogout={logout} />
      : user?.role === 'livreur' ? <Driver user={user} onLogout={logout} />
      : staff ? <Admin role={user.role} onLogout={logout} />
      : <Shop key={user?.id ?? 'guest'} user={user} askLogin={askLogin} onLogout={logout} />
  );
}
class AppErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error('Erreur d’affichage GAZ À DOMICILE', error, info); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="auth-page"><section className="card auth-form" role="alert">
      <h2>GAZ À DOMICILE</h2><p>Une erreur d’affichage est survenue. Rechargez l’application pour réessayer.</p>
      <button type="button" className="primary-cta" onClick={() => window.location.reload()}>Recharger l’application</button>
      <button type="button" className="account-button" onClick={() => { setToken(null); window.location.replace(window.location.pathname); }}>Revenir à l’accueil et se reconnecter</button>
    </section></main>;
  }
}
createRoot(document.getElementById('root')).render(<AppErrorBoundary><App /></AppErrorBoundary>);

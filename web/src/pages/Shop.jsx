import React, { useEffect, useState } from 'react';
import { api, fcfa, STATUS, PAYMENTS } from '../lib/api.js';
import { useData } from '../lib/useData.js';
import GoogleDeliveryMap from '../components/GoogleDeliveryMap.jsx';
import SatelliteTrackingMap from '../components/SatelliteTrackingMap.jsx';

const BRAND_PROFILES = [
  { label: 'Shell Gaz', aliases: ['shell', 'shell gas'], color: '#173d7a', colorName: 'Bleu nuit', logo: 'brand-logos/shell.png', outline: '#102b5b', base: '#0b2858', bottlePhotos: { 6: 'bottle-photos/shell-6kg.webp', 12: 'bottle-photos/shell-12kg.webp' } },
  { label: 'Pétro Ivoire', aliases: ['petro ivoire'], color: '#7546cf', colorName: 'Bleu violacé', logo: 'brand-logos/petro-ivoire.png', outline: '#5631a4', base: '#442883' },
  { label: 'Oryx Gaz', aliases: ['oryx'], color: '#41a9ec', colorName: 'Bleu clair', logo: 'brand-logos/oryx.png', outline: '#2082c6', base: '#166da8' },
  { label: 'Ola Energy', aliases: ['ola', 'oilibya', 'oilybia'], color: '#7d1c2e', colorName: 'Rouge bordeaux', logo: 'brand-logos/ola-energy.png', outline: '#5d1422', base: '#4d101d' },
  { label: 'Total', aliases: ['total', 'totalenergies'], color: '#f27a21', colorName: 'Orange', logo: 'brand-logos/totalenergies.png', outline: '#c85b14', base: '#ac4a0f', bottlePhotos: { 6: 'bottle-photos/total-6kg.webp', 12: 'bottle-photos/total-12kg.webp' } },
  { label: 'Corlay', aliases: ['corlay'], color: '#07934e', colorName: 'Vert', logo: 'brand-logos/corlay.png', outline: '#06743d', base: '#075c34', bottlePhotos: { 6: 'bottle-photos/corlay-6kg.webp', 12: 'bottle-photos/corlay-12kg.webp' } },
  { label: 'Petroci', aliases: ['petroci', 'petro ci'], color: '#9a9da3', colorName: 'Gris (ancienne référence)', logo: 'brand-logos/petroci.png', outline: '#73777e', base: '#62666d' },
  { label: 'SIMAM Gaz', aliases: ['simam'], color: '#f2c524', colorName: 'Jaune', logo: 'brand-logos/simam.png', outline: '#d19e0b', base: '#ad8108', bottlePhotos: { 6: 'bottle-photos/simam-6kg.webp', 12: 'bottle-photos/simam-12kg.webp' } },
  { label: 'Saphyr Gaz', aliases: ['saphyr'], color: '#1553b4', colorName: 'Bleu et blanc', logo: 'brand-logos/saphyr-crop.jpg', outline: '#0e3f91', base: '#103675', band: true },
  { label: 'Kama Gaz', aliases: ['kama'], color: '#f4f3ef', colorName: 'Blanc', logo: 'brand-logos/kama.png', outline: '#afb5be', base: '#838b96' },
];
const normalizeBrand = (name = '') => String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const getBrandProfile = (brand = '') => {
  const name = normalizeBrand(brand);
  return BRAND_PROFILES.find((profile) => profile.aliases.some((alias) => name.includes(normalizeBrand(alias))))
    || { label: brand || 'Gaz butane', color: '#1044bb', colorName: 'Couleur standard', outline: '#0c2f7b', base: '#092d78' };
};
const getBottlePhoto = (brand = '', weight) => {
  const photo = getBrandProfile(brand).bottlePhotos?.[Number(weight)];
  return photo ? `${import.meta.env.BASE_URL}${photo}` : null;
};
const GAS_BRANDS = BRAND_PROFILES.map(({ label }) => label);
const isKnownBrand = (brand = '') => BRAND_PROFILES.some((profile) => profile.aliases.some((alias) => normalizeBrand(brand).includes(normalizeBrand(alias))));
const DEMO_PRODUCTS = [6, 12].flatMap((weight_kg) => BRAND_PROFILES.map((profile, index) => ({
  id: `${weight_kg}-${index + 1}`, brand: profile.label, weight_kg, name: `Gaz ${profile.label} ${weight_kg} kg`,
  description: weight_kg === 6 ? 'Format pratique pour les petits foyers.' : 'Format familial et professionnel.',
  price: weight_kg === 6 ? 2500 : 5500, in_stock: true,
})));
const supportDigits = (import.meta.env.VITE_SUPPORT_PHONE || '2250758375865').replace(/\D/g, '');
const SUPPORT_PHONE = /^0\d{9}$/.test(supportDigits) ? '225' + supportDigits : supportDigits || '2250758375865';
const TEST_DELIVERY_ORIGIN = {
  name: 'Abatta, Carrefour Cyber',
  latitude: Number(import.meta.env.VITE_DELIVERY_ORIGIN_LATITUDE || 5.35035),
  longitude: Number(import.meta.env.VITE_DELIVERY_ORIGIN_LONGITUDE || -3.92352),
};
const PAYMENT_OPTIONS = [
  { id: 'orange_money', name: 'Orange Money', logo: 'orange-money.svg' },
  { id: 'mtn_momo', name: 'MTN MoMo', logo: 'mtn-momo.png' },
  { id: 'wave', name: 'Wave', logo: 'wave-mark.png' },
  { id: 'moov_money', name: 'Moov Money', logo: 'moov-money.png' },
  { id: 'especes', name: 'Espèces à la livraison', logo: 'especes-livraison.png' },
];
const DEMO_ORDER = { id: 1042, status: 'en_livraison', client: 'Awa K.', driver: 'Yao K.', code: '4827', items: [{ id: 1, brand: 'Shell Gaz', name: 'Gaz Shell Gaz 6 kg', weight_kg: 6, quantity: 1, unit_price: 2500 }, { id: 2, brand: 'Oryx Gaz', name: 'Gaz Oryx Gaz 12 kg', weight_kg: 12, quantity: 1, unit_price: 5500 }] };

function deliveryFeeForDistance(distanceKm) {
  return 500 + Math.max(0, Math.ceil(distanceKm - 1)) * 100;
}

function Glyph({ name, size = 26 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v12h14V9M9 21v-7h6v7"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    cart: <><path d="M3 4h2l2.3 11.1a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.5L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
    truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"/><circle cx="7.5" cy="19" r="1.7"/><circle cx="18" cy="19" r="1.7"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
    back: <><path d="m15 18-6-6 6-6"/></>,
    cash: <><rect x="2.5" y="5" width="19" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 8h.01M18 16h.01"/></>,
    flame: <><path d="M12 22c5 0 8-3.6 8-8 0-3.6-2.2-6-4.4-8.1-.1 2.5-1.2 3.8-2.4 4.4C13.1 6.3 11.1 3 8.8 2 9.2 6.6 5 9.1 5 14c0 4.7 2.7 8 7 8Z"/><path d="M12 21c2.3 0 3.7-1.5 3.7-3.6 0-1.5-.8-2.7-1.8-3.7-.3 1.5-1.3 2.2-2.1 2.7-.2-1.5-1-2.5-2-3.2-.1 2.5-1.5 3.4-1.5 5.1 0 1.7 1.2 2.7 3.7 2.7Z" fill="currentColor" stroke="none"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function Bottle({ small = false, brand = '', weight, photoUrl }) {
  const [failed, setFailed] = useState('');
  const profile = getBrandProfile(brand);
  const custom = typeof photoUrl === 'string' && /^https:\/\//i.test(photoUrl) && failed !== photoUrl ? photoUrl : null;
  const photo = custom || getBottlePhoto(brand, weight);
  if (photo) return <span className={`bottle-photo${small ? ' small' : ''}`}><img src={photo} alt={`Visuel produit ${profile.label} ${weight} kg`} loading="lazy" onError={() => { if (custom) setFailed(custom); }} /></span>;
  return <svg className={`bottle-icon${small ? ' small' : ''}`} viewBox="0 0 110 180" role="img" aria-label={`Bouteille de gaz ${profile.label}, couleur ${profile.colorName}`}>
    <rect x="28" y="7" width="54" height="34" rx="10" fill={profile.base}/><rect x="37" y="16" width="36" height="17" rx="3" fill="white"/><rect x="46" y="23" width="18" height="14" fill="#c69120"/>
    <path d="M24 46c0-11 8-18 19-18h24c11 0 19 7 19 18v9c9 8 14 18 14 31v46c0 20-13 34-32 34H42c-19 0-32-14-32-34V86c0-13 5-23 14-31Z" fill={profile.color} stroke={profile.outline} strokeWidth="2"/>
    {profile.band && <rect x="17" y="101" width="76" height="20" rx="3" fill="#fff" stroke="#dce3ee" strokeWidth="1"/>}
    <path d="M55 70c4 16-12 22-12 35 0 9 6 16 16 16 11 0 19-8 19-19 0-8-4-15-11-22 0 8-3 12-7 15 0-11-2-19-5-25Z" fill={profile.band ? '#1d4d93' : 'white'}/>
    <rect x="23" y="163" width="64" height="12" rx="5" fill={profile.base}/>
  </svg>;
}

function BrandLogo({ brand }) {
  const profile = getBrandProfile(brand);
  return <span className="brand-logo-box"><img src={`${import.meta.env.BASE_URL}${profile.logo}`} alt={`${profile.label} logo`} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; if (event.currentTarget.nextSibling) event.currentTarget.nextSibling.hidden = false; }}/><span className="brand-wordmark" hidden>{profile.label}</span></span>;
}

function PageHeader({ title, onBack }) {
  return <div className="mobile-page-head"><button className="back-button" aria-label="Retour" onClick={onBack}><Glyph name="back" size={30}/></button><h1>{title}</h1></div>;
}

function BottomNav({ page, onNavigate, count }) {
  const tabs = [['home', 'Accueil', 'home'], ['catalogue', 'Catalogue', 'grid'], ['panier', 'Panier', 'cart'], ['suivi', 'Suivi', 'truck']];
  return <nav className="mobile-bottom-nav" aria-label="Navigation principale">{tabs.map(([id, label, icon]) => <button key={id} className={page === id ? 'active' : ''} onClick={() => onNavigate(id)}>
    <span className="nav-icon"><Glyph name={icon}/>{id === 'panier' && count > 0 && <i>{count}</i>}</span><span>{label}</span>
  </button>)}</nav>;
}

function AddressForm({ zones, addresses, selected, onBack, onSelect, onSaved }) {
  const [zone, setZone] = useState('');
  const [quarter, setQuarter] = useState('');
  const [landmark, setLandmark] = useState('');
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function locate() {
    if (!navigator.geolocation) { setError('GPS non disponible.'); return; }
    setError(''); setBusy(true);
    navigator.geolocation.getCurrentPosition(p => { setCoords({ latitude: p.coords.latitude, longitude: p.coords.longitude }); setBusy(false); }, () => { setError('Autorise la localisation GPS puis réessaie.'); setBusy(false); }, { enableHighAccuracy: true, timeout: 15000 });
  }
  async function save(e) {
    e.preventDefault();
    if (!coords || busy) return;
    setBusy(true); setError('');
    try { const result = await api('/me/addresses', { method: 'POST', body: { zone_id: Number(zone), quartier: quarter.trim(), landmark: landmark.trim(), ...coords } }); onSaved(result.id); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <><PageHeader title="Mes adresses" onBack={onBack}/><section className="card customer-address">
    <h2>Adresses enregistrées</h2>{addresses.map(a => <button type="button" className="account-button" key={a.id} disabled={a.latitude == null || a.longitude == null} onClick={() => onSelect(a.id)}>{a.id === selected ? '✓ ' : ''}{a.commune}, {a.quartier}{a.latitude == null || a.longitude == null ? ' — GPS manquant' : ''}</button>)}
    <form onSubmit={save}><h2>Nouvelle adresse</h2><label>Commune<select required value={zone} onChange={e => setZone(e.target.value)}><option value="">Choisir</option>{zones.map(z => <option key={z.id} value={z.id}>{z.commune}</option>)}</select></label>
    <label>Quartier<input required minLength="2" value={quarter} onChange={e => setQuarter(e.target.value)}/></label><label>Repère (facultatif)<input value={landmark} onChange={e => setLandmark(e.target.value)}/></label>
    <button type="button" className="account-button" disabled={busy} onClick={locate}>{coords ? '✓ Position enregistrée — actualiser' : 'Utiliser ma position GPS'}</button><small>Position utilisée pour calculer le trajet de livraison.</small>
    {coords && <GoogleDeliveryMap destination={coords} title="Vérifier ma position de livraison"/>}
    <button className="primary-cta" disabled={busy || !coords}>Enregistrer mon adresse</button>{error && <p role="alert">{error}</p>}</form></section></>;
}

export default function Shop({ user, askLogin, onLogout }) {
  const products = useData('/products');
  const paymentMethods = useData('/payments/methods');
  const zones = useData('/zones');
  const addresses = useData(user ? '/me/addresses' : null);
  const orders = useData(user ? '/me/orders' : null);
  const [cart, setCart] = useState({});
  const [page, setPage] = useState('home');
  const [payment, setPayment] = useState('especes');
  const [simulation, setSimulation] = useState(null);
  const [addressId, setAddressId] = useState(null);
  const [selectedBrands, setSelectedBrands] = useState({});
  const [promo, setPromo] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelp, setInstallHelp] = useState('');
  useEffect(() => {
    const captureInstall = (event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener('beforeinstallprompt', captureInstall);
    return () => window.removeEventListener('beforeinstallprompt', captureInstall);
  }, []);
  const installApp = async () => {
    if (!installPrompt) { setInstallHelp('Sur Android, ouvre le menu ⋮ ; sur iPhone, touche Partager. Choisis ensuite « Installer l’application » ou « Sur l’écran d’accueil ».'); return; }
    await installPrompt.prompt();
    setInstallPrompt(null);
  };
  const demoMode = !Array.isArray(products.data) || Boolean(products.error);
  // Montrer toutes les marques, sans créer de fausses références commandables.
  const catalog = DEMO_PRODUCTS.map(reference => {
    const candidates = Array.isArray(products.data) ? products.data.filter(p => Number(p.weight_kg) === reference.weight_kg && isKnownBrand(p.brand) && getBrandProfile(p.brand).label === reference.brand) : [];
    const product = candidates.find(p => p.in_stock) || candidates[0];
    return product ? { ...product, brand: reference.brand, product_id: Number(product.id), cartKey: String(product.id) }
      : { ...reference, product_id: null, cartKey: 'missing-' + reference.id, in_stock: false, unlisted: true };
  });
  const realAddress = addresses.data?.find(a => a.id === addressId) || addresses.data?.[0];
  const address = realAddress || { commune: 'Cocody', quartier: 'Angré', delivery_fee: 500 };
  const available = paymentMethods.data?.available_methods || ['especes'];
  const selectedPayment = payment;
  const simulatedPayment = selectedPayment !== 'especes' && !available.includes(selectedPayment);
  const cartLines = Object.entries(cart).filter(([, count]) => count > 0).map(([key, count]) => {
    const product = catalog.find((item) => item.cartKey === key);
    return product?.product_id ? { key, product, quantity: count } : null;
  }).filter(Boolean);
  const items = [...cartLines.reduce((grouped, line) => {
    grouped.set(line.product.product_id, (grouped.get(line.product.product_id) || 0) + line.quantity);
    return grouped;
  }, new Map())].map(([product_id, count]) => ({ product_id, quantity: count }));
  const quantity = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cartLines.reduce((sum, line) => sum + line.quantity * line.product.price, 0);
  const deliveryFee = deliveryQuote?.delivery_fee ?? address.delivery_fee;
  const total = subtotal + (quantity ? deliveryFee : 0);
  const qty = (id, delta) => setCart((current) => ({ ...current, [id]: Math.max(0, Math.min(50, (current[id] || 0) + delta)) }));
  const addToCart = (id) => { const p = catalog.find(p => p.cartKey === id); if (!p?.product_id || !p.in_stock || demoMode) { setMessage('Cette référence est indisponible.'); return; } qty(id, 1); setMessage(''); };
  const go = (next) => { setPage(next); setMessage(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const contactSupport = (channel) => {
    if (!SUPPORT_PHONE) { setMessage('Le numéro de contact GAZ À DOMICILE sera ajouté ici.'); return; }
    if (channel === 'phone') window.location.href = `tel:+${SUPPORT_PHONE}`;
    else window.open(`https://wa.me/${SUPPORT_PHONE}`, '_blank', 'noopener,noreferrer');
  };

  const calculateDelivery = async () => {
    setQuoteBusy(true); setQuoteError('');
    try {
      if (!demoMode && realAddress?.latitude != null && realAddress?.longitude != null) {
        setDeliveryQuote(await api(`/me/delivery-quote?address_id=${realAddress.id}`));
        return;
      }
      if (!demoMode && user) throw new Error('Enregistre une adresse avec sa position GPS avant de calculer la livraison.');
      if (!navigator.geolocation) throw new Error('La géolocalisation n’est pas disponible sur cet appareil.');
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true, timeout: 12000, maximumAge: 60000,
      }));
      const destination = position.coords;
      const routeUrl = new URL(`https://router.project-osrm.org/route/v1/driving/${TEST_DELIVERY_ORIGIN.longitude},${TEST_DELIVERY_ORIGIN.latitude};${destination.longitude},${destination.latitude}`);
      routeUrl.searchParams.set('overview', 'false');
      const response = await fetch(routeUrl);
      if (!response.ok) throw new Error('Le calcul du trajet est momentanément indisponible.');
      const result = await response.json();
      const meters = result.code === 'Ok' ? result.routes?.[0]?.distance : null;
      if (!Number.isFinite(meters)) throw new Error('Aucun trajet routier trouvé pour cette position.');
      const distanceKm = Number((meters / 1000).toFixed(2));
      setDeliveryQuote({ origin: TEST_DELIVERY_ORIGIN.name, distance_km: distanceKm, delivery_fee: deliveryFeeForDistance(distanceKm) });
    } catch (error) {
      setDeliveryQuote(null);
      setQuoteError(error.code === 1 ? 'Autorise la position GPS pour calculer le trajet.' : error.message || 'Impossible de calculer le trajet.');
    } finally { setQuoteBusy(false); }
  };

  const placeOrder = async () => {
    if (!items.length) return;
    if (simulatedPayment) {
      if (!deliveryQuote || cartLines.some(line => !line.product.in_stock)) { setMessage('Vérifie le tarif de livraison et la disponibilité des bouteilles.'); return; }
      // Démonstration locale exclusivement : aucun appel de création de commande, de paiement ou de webhook.
      setSimulation({
        id: 'TEST-' + Date.now().toString(36).toUpperCase(),
        method: selectedPayment, amount: total, step: 0,
        products: cartLines.map(line => ({name:line.product.name, quantity:line.quantity, price:line.product.price})),
        address: realAddress ? realAddress.commune + ', ' + realAddress.quartier : 'Adresse de démonstration',
        destination: realAddress ? {latitude:realAddress.latitude,longitude:realAddress.longitude} : null,
        fee: deliveryFee,
      });
      go('suivi-test'); return;
    }
    if (demoMode) { setMessage('Aperçu uniquement : aucun paiement ni commande réelle ne sera effectué.'); return; }
    if (!user) { askLogin(); return; }
    if (!realAddress || realAddress.latitude == null || realAddress.longitude == null) { go('adresse'); return; }
    if (!deliveryQuote || cartLines.some(line => !line.product.in_stock)) { setMessage('Vérifie le tarif de livraison et la disponibilité des bouteilles.'); return; }
    if (busy) return;
    setBusy(true);
    try {
    const brandNote = cartLines.map((line) => `${line.quantity} x ${line.product.brand} ${line.product.weight_kg} kg`).join(', ');
      const result = await api('/me/orders', { method: 'POST', body: { address_id: realAddress.id, items, instructions: `Marques choisies : ${brandNote}`, payment_method: selectedPayment, idempotency_key: crypto.randomUUID() } });
      if (selectedPayment !== 'especes') {
        const checkout = await api('/payments/initiate', { method: 'POST', body: { order_id: result.id } });
        window.location.assign(checkout.checkout_url); return;
      }
      setCart({}); await orders.reload(); setMessage(`Commande n°${result.id} enregistrée. Code de réception : ${result.delivery_code}`); go('suivi');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };

  const Home = () => <>
    <header className="home-topbar">
      <div className="home-wordmark"><span className="home-mark"><Glyph name="flame" size={22}/></span><span><b>GAZ À DOMICILE</b><small>La bonne flamme, livrée chez vous</small></span></div>
      <div className="customer-session"><button className="account-button" onClick={() => user ? go('adresse') : askLogin()}>{user ? 'Mes adresses' : 'Se connecter / Créer un compte'}</button>{user && <button className="session-logout" onClick={onLogout}>Déconnexion</button>}</div>
    </header>
    <img className="brand-hero" src={`${import.meta.env.BASE_URL}logo-gaz-a-domicile.jpg`} alt="Logo GAZ À DOMICILE avec bouteille de gaz et maison" />
    <h1 className="home-title">Votre gaz livré chez vous à Abidjan</h1>
    <p className="delivery-hours">Livraison de 8h à 18h</p>
    <p className="delivery-pricing-note">Livraison dès 500 FCFA, calculée selon le trajet.</p>
    {demoMode && (products.loading ? <p className="demo-caption" role="status">Chargement du catalogue…</p> : <div className="offline-notice" role="status">Impossible de charger le catalogue. <button type="button" className="account-button" onClick={products.reload}>Réessayer</button></div>)}
    <button className="address-card" onClick={() => user ? go('adresse') : askLogin()}><span className="pin-icon"><Glyph name="pin" size={24}/></span><span><b>{realAddress ? `${address.commune}, ${address.quartier}` : 'Ajouter mon adresse'}</b><small>Adresse de livraison</small></span></button>
    <button className="primary-cta" onClick={() => go('catalogue')}>Commander une bouteille</button>
    <section className="home-catalog-section"><div className="home-section-heading"><div><span>CHOISISSEZ VOTRE FORMAT</span><h2>Nos bouteilles de gaz</h2></div><small>Prix affichés en FCFA</small></div><div className="home-product-grid">{[6, 12].map((weight) => {
      const variants = catalog.filter((item) => Number(item.weight_kg) === weight);
      if (!variants.length) return null;
      const selected = variants.find((item) => item.cartKey === selectedBrands[weight]) || variants.find((item) => getBrandProfile(item.brand).label === 'Shell Gaz') || variants[0];
      return <article className="home-product-card" key={weight}>
        <div className="home-product-head"><span className="home-bottle-wrap"><Bottle small brand={selected.brand} weight={weight} photoUrl={selected.photo_url} /></span><div><span className="home-product-overline">FORMAT {weight} KG</span><h3>Gaz {selected.brand || 'butane'} {weight} kg</h3><p>{getBottlePhoto(selected.brand, weight) ? 'Visuel produit de la marque' : `${getBrandProfile(selected.brand).colorName} · couleur indicative`} · {weight === 6 ? 'petit format' : 'format familial'}</p></div></div>
        <label className="home-brand-select">Marque<select value={selected.cartKey} onChange={(event) => setSelectedBrands((current) => ({ ...current, [weight]: event.target.value }))}>{variants.map((product) => <option key={product.cartKey} value={product.cartKey}>{product.brand}{!product.in_stock ? ' — indisponible' : ''}</option>)}</select></label>
        <div className="home-product-bottom"><div><small>{selected.in_stock === false ? 'Indisponible' : (getBottlePhoto(selected.brand, weight) ? 'Visuel produit de la marque' : `${getBrandProfile(selected.brand).colorName} · indicatif`)}</small><strong>{selected.unlisted ? 'Prix à confirmer' : fcfa(selected.price)}</strong></div><button disabled={!selected.in_stock || demoMode} onClick={() => { addToCart(selected.cartKey); go('panier'); }}>{selected.in_stock === false ? 'Rupture' : 'Choisir'} <span>→</span></button></div>
      </article>;
    })}</div></section>
    <div className="home-contact-actions"><button className="call-button" onClick={() => contactSupport('phone')}>Appeler</button><button className="whatsapp-button" onClick={() => contactSupport('whatsapp')}>WhatsApp</button></div>
    <button className="install-app-button" onClick={installApp}>Installer GAZ À DOMICILE sur mon téléphone</button>
    {installHelp && <p className="install-help" role="status">{installHelp}</p>}
    {message && <p className="contact-message" role="status">{message}</p>}
    <section className="home-brand-section"><div className="home-section-heading"><div><span>LES GRANDES MARQUES</span><h2>Choisissez votre marque</h2></div><small>{GAS_BRANDS.length} marques</small></div><div className="brand-chips">{GAS_BRANDS.map((brand) => <button key={brand} type="button" aria-label={`Choisir ${brand}`} title={`Voir les bouteilles ${brand}`} onClick={() => {
      const selection = {};
      for (const weight of [6, 12]) {
        const product = catalog.find((item) => Number(item.weight_kg) === weight && getBrandProfile(item.brand).label === brand);
        if (product) selection[weight] = product.cartKey;
      }
      setSelectedBrands((current) => ({ ...current, ...selection })); go('catalogue');
    }}><BrandLogo brand={brand}/><b>{brand}</b></button>)}</div></section>
    <section className="how-it-works"><h2>Comment ça marche</h2><ol><li>Choisissez votre bouteille et la marque.</li><li>Indiquez votre adresse de livraison.</li><li>Recevez votre gaz et donnez votre code au livreur.</li></ol></section>
    <aside className="safety-card home-safety"><b>Sécurité</b><span>Gardez la bouteille debout, dans un endroit aéré, loin de toute flamme. En cas d’odeur de gaz, n’allumez rien, aérez et éloignez-vous.</span></aside>
    {demoMode && <p className="demo-caption">Prix indicatifs, à valider.</p>}
  </>;

  const Catalogue = () => <>
    <PageHeader title="Catalogue" onBack={() => go('home')}/>
    {products.error && <p className="demo-caption">Catalogue de démonstration · Prix indicatifs, à valider.</p>}
    <div className="catalogue-list">{[6, 12].map((weight) => {
      const variants = catalog.filter((product) => Number(product.weight_kg) === weight);
      if (!variants.length) return null;
      const selected = variants.find((product) => product.cartKey === selectedBrands[weight]) || variants.find((product) => getBrandProfile(product.brand).label === 'Shell Gaz') || variants[0];
      return <article className="product-card" key={weight}>
        <Bottle brand={selected.brand} weight={weight} photoUrl={selected.photo_url}/><div className="product-info"><h2>Gaz {selected.brand || 'butane'} {weight} kg</h2><p>{weight === 6 ? 'Format pratique pour les petits foyers.' : 'Format familial et professionnel.'}</p>
          <p className="catalog-color-note">{getBottlePhoto(selected.brand, weight) ? 'Visuel produit publié par la marque.' : <><i style={{ backgroundColor: getBrandProfile(selected.brand).color }} /> Couleur indicative : {getBrandProfile(selected.brand).colorName}</>}</p>
          <label className="brand-picker-label" htmlFor={`brand-${weight}`}>Marque</label>
          <select id={`brand-${weight}`} className="brand-picker" value={selected.cartKey} onChange={(event) => setSelectedBrands((current) => ({ ...current, [weight]: event.target.value }))}>
          {variants.map((product) => <option key={product.cartKey} value={product.cartKey}>{product.brand}{!product.in_stock ? ' — indisponible' : ''}</option>)}
          </select>
          <strong>{selected.unlisted ? 'Prix à confirmer' : fcfa(selected.price)}</strong><button className="primary-cta" disabled={!selected.in_stock || demoMode} onClick={() => addToCart(selected.cartKey)}>{selected.in_stock && !demoMode ? 'Ajouter au panier' : 'Indisponible'}</button>
        </div>
      </article>;
    })}</div>
    <aside className="safety-card"><b>Sécurité</b><span>Gardez la bouteille debout, dans un endroit aéré, loin de toute flamme.</span></aside>
    <p className="demo-caption">Prix indicatifs, à valider.</p>
  </>;

  const DeliveryEstimate = () => <section className="delivery-estimate">
    <div><b>Tarif selon le trajet routier</b><small>500 FCFA jusqu’à 1 km, puis +100 FCFA par kilomètre commencé.</small></div>
    {deliveryQuote && <p>{deliveryQuote.origin} · {deliveryQuote.distance_km} km</p>}
    {realAddress && <GoogleDeliveryMap destination={realAddress} origin={deliveryQuote?.origin_latitude != null ? {latitude:deliveryQuote.origin_latitude,longitude:deliveryQuote.origin_longitude} : null} title="Adresse et trajet de livraison"/>}
    <button type="button" className="delivery-estimate-button" disabled={quoteBusy} onClick={calculateDelivery}>
      {quoteBusy ? 'Calcul du trajet…' : deliveryQuote ? 'Actualiser le trajet GPS' : 'Calculer depuis ma position'}
    </button>
    <small className="delivery-location-note">Ta position sera envoyée au calculateur de trajet pour estimer la distance routière.</small>
    {quoteError && <small className="delivery-quote-error" role="status">{quoteError}</small>}
  </section>;

  const Cart = () => <>
    <PageHeader title="Mon panier" onBack={() => go('catalogue')}/>
    {!items.length ? <div className="empty-state"><span>🛒</span><h2>Ton panier est vide</h2><p>Choisis une bouteille dans le catalogue pour commencer.</p><button className="primary-cta" onClick={() => go('catalogue')}>Voir le catalogue</button></div> : <>
      <div className="cart-list">{cartLines.map(({ key, product, quantity: count }) => <article className="cart-row" key={key}><Bottle small brand={product.brand} weight={product.weight_kg} photoUrl={product.photo_url}/><div className="cart-product"><b>{product.name}</b><small className="cart-color-note">{getBottlePhoto(product.brand, product.weight_kg) ? 'Visuel produit de la marque' : `Couleur indicative : ${getBrandProfile(product.brand).colorName}`}</small><strong>{fcfa(product.price)}</strong></div><div className="quantity-control"><button aria-label="Retirer un article" onClick={() => qty(key, -1)}>−</button><b>{count}</b><button aria-label="Ajouter un article" onClick={() => qty(key, 1)}>+</button></div></article>)}</div>
      <div className="promo-card"><input placeholder="Code promo" value={promo} onChange={(event) => setPromo(event.target.value)}/><button className="navy-button" onClick={() => setMessage(promo ? 'Ce code promo sera vérifié à la connexion.' : 'Entre un code promo.')}>Appliquer</button></div>
      <DeliveryEstimate/>
      <div className="totals-card"><div><span>Produits</span><b>{fcfa(subtotal)}</b></div><div><span>{deliveryQuote ? `Livraison (${deliveryQuote.distance_km} km)` : 'Livraison (minimum)'}</span><b>{fcfa(deliveryFee)}</b></div><hr/><div className="grand-total"><b>Total</b><strong>{fcfa(total)}</strong></div></div>
      <button className="primary-cta" onClick={() => !user ? askLogin() : !realAddress || realAddress.latitude == null || realAddress.longitude == null ? go('adresse') : go('paiement')}>Passer au paiement</button>
      {message && <p className="demo-caption">{message}</p>}
    </>}
  </>;

  const Payment = () => <>
    <PageHeader title="Paiement" onBack={() => go('panier')}/><h2 className="section-title">Choisissez votre moyen de paiement</h2>
    <div className="payment-options">{PAYMENT_OPTIONS.map(({ id, name, logo }) => <button key={id} type="button" aria-label={name} disabled={busy} aria-pressed={selectedPayment === id} className={`payment-option${selectedPayment === id ? ' selected' : ''}`} onClick={() => { setPayment(id); setMessage(''); }}>
      {logo ? <img className={`payment-logo payment-logo-${id}`} src={`${import.meta.env.BASE_URL}payment-logos/${logo}`} alt=""/> : <Glyph name="cash" size={28}/>}
      <b>{name}</b>{!available.includes(id) && <small className="payment-test-label">Mode test</small>}<span className="radio-dot" aria-hidden="true">{selectedPayment === id ? '●' : ''}</span>
    </button>)}</div>
    <DeliveryEstimate/>
    <div className="totals-card payment-total"><div><span>{deliveryQuote ? `Livraison · ${deliveryQuote.distance_km} km` : 'Livraison · minimum'}</span><b>{fcfa(deliveryFee)}</b></div><div className="grand-total"><b>{simulatedPayment ? 'Montant simulé' : 'Total à payer'}</b><strong>{fcfa(total)}</strong></div></div>
    {simulatedPayment && <p className="notice">Mode test : aucun débit, aucune commande réelle, aucun mouvement de stock. Ce moyen de paiement n’est pas encore connecté à son opérateur.</p>}
    {demoMode && !simulatedPayment && <p className="notice">Mode aperçu : aucun paiement ne sera prélevé.</p>}
    <button className="primary-cta" disabled={busy || !deliveryQuote?.delivery_fee} onClick={placeOrder}>{busy ? 'Traitement…' : deliveryQuote?.delivery_fee ? (simulatedPayment ? `Valider le paiement test · ${fcfa(total)}` : selectedPayment === 'especes' ? 'Commander · paiement à la livraison' : `Payer ${fcfa(total)}`) : 'Calculez la livraison pour continuer'}</button>
    {simulation && <button type="button" className="account-button" onClick={()=>go('suivi-test')}>Voir la dernière commande de test</button>}
    {message && <p className="notice" role="status">{message}</p>}
  </>;

  const TestTracking = () => {
    if (!simulation) return <><PageHeader title="Suivi de test" onBack={()=>go('paiement')}/><p className="notice">Aucune simulation en cours.</p></>;
    const steps = ['Paiement validé (simulé)', 'Commande reçue', 'Commande confirmée', 'En préparation', 'Livreur affecté', 'En cours de livraison', 'Livraison terminée'];
    return <><PageHeader title="Suivi de commande test" onBack={()=>go('paiement')}/>
      <section className="card test-tracking">
        <p className="payment-test-label">DÉMONSTRATION — AUCUN DÉBIT RÉEL</p>
        <h2>{steps[simulation.step]}</h2><p>Commande fictive {simulation.id}</p>
        <div className="test-payment-summary"><b>{PAYMENTS[simulation.method]}</b><strong>{fcfa(simulation.amount)}</strong><span>Paiement simulé réussi</span></div>
        <p>Livraison : {simulation.address} · {fcfa(simulation.fee)}</p>
        {simulation.products.map((p,i)=><p key={i}>{p.quantity} × {p.name} — {fcfa(p.quantity*p.price)}</p>)}
        <ol className="test-tracking-steps">{steps.map((label,i)=><li key={label} className={i<simulation.step?'done':i===simulation.step?'current':'pending'}><span aria-hidden="true">{i<simulation.step?'✓':i+1}</span><b>{label}</b><small>{i<simulation.step?'Terminé':i===simulation.step?'Étape actuelle':'À venir'}</small></li>)}</ol>
        {simulation.step<steps.length-1 ? <button type="button" className="primary-cta" onClick={()=>setSimulation(old=>({...old,step:Math.min(old.step+1,steps.length-1)}))}>Simuler l’étape suivante</button> : <p role="status">Parcours de démonstration terminé.</p>}
        <SatelliteTrackingMap key={simulation.id} enabled={simulation.step>=5} onArrive={()=>setSimulation(old=>old?{...old,step:6}:old)}/>
        {simulation.destination && <GoogleDeliveryMap destination={simulation.destination} title="Adresse choisie pour le test"/>}
        <p className="notice">Les statuts et le déplacement de la moto sont simulés. Aucun livreur réel n’est affecté et aucune position en direct n’est affichée. Aucun stock, revenu ou abonnement n’est modifié.</p>
        <button type="button" className="account-button" onClick={()=>go('suivi')}>Voir mes vraies commandes</button>
        <button type="button" className="account-button" onClick={()=>{setSimulation(null);go('paiement');}}>Recommencer le test</button>
      </section></>;
  };

  const Tracking = () => {
    const order = orders.data?.[0];
    if (simulation && !order) return <><PageHeader title="Suivi des commandes" onBack={()=>go('home')}/><p className="notice">Une commande de démonstration est disponible.</p><button className="primary-cta" onClick={()=>go('suivi-test')}>Voir le suivi de test</button><p>Aucune commande réelle à afficher.</p></>;
    if (!user || !order) return <><PageHeader title="Suivi des commandes" onBack={() => go('home')}/><div className="empty-state"><h2>{orders.error ? 'Suivi indisponible' : !user ? 'Connecte-toi pour suivre tes commandes' : 'Aucune commande à afficher'}</h2>{!user && <button className="primary-cta" onClick={askLogin}>Se connecter</button>}{user && <button className="account-button" onClick={orders.reload}>Actualiser</button>}</div></>;
    return <><PageHeader title={'Commande n°' + order.id} onBack={() => go('home')}/><section className="card customer-address">{simulation && <button type="button" className="account-button" onClick={()=>go('suivi-test')}>Voir le suivi de test</button>}<h2>{STATUS[order.status] || order.status}</h2><p>Total : {fcfa(order.total)}</p><p>Paiement : {order.payment_status}</p><GoogleDeliveryMap destination={{latitude:order.latitude,longitude:order.longitude}} title="Destination de la commande"/><p>La carte indique l’adresse de livraison, pas la position en direct du livreur.</p><button className="account-button" onClick={orders.reload}>Actualiser le suivi</button>{order.status !== 'annulee' && order.status !== 'livree' && <div className="receipt-code"><span>Code de réception à donner uniquement lors de la livraison</span><strong>{order.delivery_code}</strong></div>}{order.items?.map(item => <p key={item.product_id}>{item.quantity} × {item.name}</p>)}</section></>;
  };

  const screens = { home: <Home/>, catalogue: <Catalogue/>, panier: <Cart/>, paiement: <Payment/>, suivi: <Tracking/>, 'suivi-test': page === 'suivi-test' ? TestTracking() : null, adresse: <AddressForm zones={zones.data || []} addresses={addresses.data || []} selected={realAddress?.id} onBack={() => go('home')} onSelect={id => { setAddressId(id); setDeliveryQuote(null); go(quantity ? 'panier' : 'home'); }} onSaved={id => { addresses.reload(); setAddressId(id); setDeliveryQuote(null); go(quantity ? 'panier' : 'home'); }} /> };
  return <div className="mobile-app-shell"><main className={`mobile-screen ${page === 'home' ? 'home-screen' : ''}`}>{screens[page]}</main><BottomNav page={page==='suivi-test'?'suivi':page} onNavigate={go} count={quantity}/></div>;
}

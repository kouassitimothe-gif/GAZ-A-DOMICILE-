import React, { useEffect, useState } from 'react';
import { api, fcfa } from '../lib/api.js';
import { useData } from '../lib/useData.js';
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
const SUPPORT_PHONE = (import.meta.env.VITE_SUPPORT_PHONE || '').replace(/\D/g, '');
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

export default function Shop({ user, askLogin }) {
  const products = useData('/products');
  const paymentMethods = useData('/payments/methods');
  const addresses = useData(user ? '/me/addresses' : null);
  const orders = useData(user ? '/me/orders' : null);
  const [cart, setCart] = useState({});
  const [page, setPage] = useState('home');
  const [payment, setPayment] = useState('wave');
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
  const catalog = (() => {
    if (!Array.isArray(products.data)) return DEMO_PRODUCTS.map((product) => ({ ...product, product_id: Number(product.id), cartKey: String(product.id) }));
    const rows = products.data;
    const normalized = [];
    for (const weight of [6, 12]) {
      const variants = rows.filter((product) => Number(product.weight_kg) === weight);
      if (!variants.length) continue;
      const branded = variants.filter((product) => isKnownBrand(product.brand));
      if (branded.length) {
        normalized.push(...branded.map((product) => ({ ...product, product_id: Number(product.id), cartKey: String(product.id) })));
      } else {
        normalized.push(...variants.filter((product) => !product.brand).map((product) => ({
          ...product, product_id: Number(product.id), cartKey: String(product.id), brand: '',
        })));
      }
    }
    return normalized;
  })();
  const demoMode = !Array.isArray(products.data) || Boolean(products.error);
  const realAddress = addresses.data?.[0];
  const address = realAddress || { commune: 'Cocody', quartier: 'Angré', delivery_fee: 500 };
  const available = paymentMethods.data?.available_methods || (demoMode ? PAYMENT_OPTIONS.map(({ id }) => id) : ['especes']);
  const cartLines = Object.entries(cart).filter(([, count]) => count > 0).map(([key, count]) => {
    const product = catalog.find((item) => item.cartKey === key);
    return product ? { key, product, quantity: count } : null;
  }).filter(Boolean);
  const items = [...cartLines.reduce((grouped, line) => {
    grouped.set(line.product.product_id, (grouped.get(line.product.product_id) || 0) + line.quantity);
    return grouped;
  }, new Map())].map(([product_id, count]) => ({ product_id, quantity: count }));
  const quantity = Object.values(cart).reduce((sum, n) => sum + n, 0);
  const subtotal = cartLines.reduce((sum, line) => sum + line.quantity * line.product.price, 0);
  const deliveryFee = deliveryQuote?.delivery_fee ?? address.delivery_fee;
  const total = subtotal + (quantity ? deliveryFee : 0);
  const qty = (id, delta) => setCart((current) => ({ ...current, [id]: Math.max(0, Math.min(50, (current[id] || 0) + delta)) }));
  const addToCart = (id) => { qty(id, 1); setMessage(''); };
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
    if (demoMode) { setMessage('Aperçu uniquement : aucun paiement ni commande réelle ne sera effectué.'); return; }
    if (!user) { askLogin(); return; }
    if (!realAddress) { setMessage('Ajoute d’abord une adresse de livraison depuis ton compte.'); return; }
    setBusy(true);
    try {
    const brandNote = cartLines.map((line) => `${line.quantity} x ${line.product.brand} ${line.product.weight_kg} kg`).join(', ');
      const result = await api('/me/orders', { method: 'POST', body: { address_id: realAddress.id, items, instructions: `Marques choisies : ${brandNote}`, payment_method: payment, idempotency_key: crypto.randomUUID() } });
      if (payment !== 'especes') {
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
      <button className="account-button" onClick={() => user ? go('panier') : askLogin()}>{user ? 'Mon compte' : 'Se connecter / Créer un compte'}</button>
    </header>
    <img className="brand-hero" src={`${import.meta.env.BASE_URL}logo-gaz-a-domicile.jpg`} alt="Logo GAZ À DOMICILE avec bouteille de gaz et maison" />
    <h1 className="home-title">Votre gaz livré chez vous à Abidjan</h1>
    <p className="delivery-hours">Livraison de 8h à 18h</p>
    <p className="delivery-pricing-note">Livraison dès 500 FCFA, calculée selon le trajet.</p>
    {demoMode && <p className="offline-notice">Commande en ligne momentanément indisponible : appelez-nous ou écrivez-nous sur WhatsApp.</p>}
    <button className="address-card" onClick={() => user ? go('panier') : askLogin()}><span className="pin-icon"><Glyph name="pin" size={24}/></span><span><b>{realAddress ? `${address.commune}, ${address.quartier}` : 'Ajouter mon adresse'}</b><small>Adresse de livraison</small></span></button>
    <button className="primary-cta" onClick={() => go('catalogue')}>Commander une bouteille</button>
    <section className="home-catalog-section"><div className="home-section-heading"><div><span>CHOISISSEZ VOTRE FORMAT</span><h2>Nos bouteilles de gaz</h2></div><small>Prix affichés en FCFA</small></div><div className="home-product-grid">{[6, 12].map((weight) => {
      const variants = catalog.filter((item) => Number(item.weight_kg) === weight);
      if (!variants.length) return null;
      const selected = variants.find((item) => item.cartKey === selectedBrands[weight]) || variants.find((item) => getBrandProfile(item.brand).label === 'Shell Gaz') || variants[0];
      return <article className="home-product-card" key={weight}>
        <div className="home-product-head"><span className="home-bottle-wrap"><Bottle small brand={selected.brand} weight={weight} photoUrl={selected.photo_url} /></span><div><span className="home-product-overline">FORMAT {weight} KG</span><h3>Gaz {selected.brand || 'butane'} {weight} kg</h3><p>{getBottlePhoto(selected.brand, weight) ? 'Visuel produit de la marque' : `${getBrandProfile(selected.brand).colorName} · couleur indicative`} · {weight === 6 ? 'petit format' : 'format familial'}</p></div></div>
        <label className="home-brand-select">Marque<select value={selected.cartKey} onChange={(event) => setSelectedBrands((current) => ({ ...current, [weight]: event.target.value }))}>{variants.map((product) => <option key={product.cartKey} value={product.cartKey}>{product.brand || product.name.replace(/^Gaz /, '').replace(new RegExp(`\\s+${weight} kg$`, 'i'), '')}</option>)}</select></label>
        <div className="home-product-bottom"><div><small>{selected.in_stock === false ? 'Indisponible' : (getBottlePhoto(selected.brand, weight) ? 'Visuel produit de la marque' : `${getBrandProfile(selected.brand).colorName} · indicatif`)}</small><strong>{fcfa(selected.price)}</strong></div><button disabled={selected.in_stock === false} onClick={() => { addToCart(selected.cartKey); go('panier'); }}>{selected.in_stock === false ? 'Rupture' : 'Choisir'} <span>→</span></button></div>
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
    }}><BrandLogo brand={brand}/><b>{brand}</b><small>{getBrandProfile(brand).colorName}</small></button>)}</div><p className="brand-color-disclaimer">Couleurs indicatives : elles peuvent varier selon le modèle et la période. Vérifiez la marque et l’étiquette de la bouteille.</p></section>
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
          {variants.map((product) => <option key={product.cartKey} value={product.cartKey}>{product.brand || product.name.replace(/^Gaz /, '').replace(/ \d+(?:[.,]\d+)? kg$/i, '')}</option>)}
          </select>
          <strong>{fcfa(selected.price)}</strong><button className="primary-cta" onClick={() => addToCart(selected.cartKey)}>Ajouter au panier</button>
        </div>
      </article>;
    })}</div>
    <aside className="safety-card"><b>Sécurité</b><span>Gardez la bouteille debout, dans un endroit aéré, loin de toute flamme.</span></aside>
    <p className="demo-caption">Prix indicatifs, à valider.</p>
  </>;

  const DeliveryEstimate = () => <section className="delivery-estimate">
    <div><b>Tarif selon le trajet routier</b><small>500 FCFA jusqu’à 1 km, puis +100 FCFA par kilomètre commencé.</small></div>
    {deliveryQuote && <p>{deliveryQuote.origin} · {deliveryQuote.distance_km} km</p>}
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
      <button className="primary-cta" onClick={() => go('paiement')}>Passer au paiement</button>
      {message && <p className="demo-caption">{message}</p>}
    </>}
  </>;

  const Payment = () => <>
    <PageHeader title="Paiement" onBack={() => go('panier')}/><h2 className="section-title">Choisissez votre moyen de paiement</h2>
    <div className="payment-options">{PAYMENT_OPTIONS.map(({ id, name, logo }) => <button key={id} type="button" aria-label={name} aria-pressed={payment === id} className={`payment-option${payment === id ? ' selected' : ''}`} onClick={() => setPayment(id)}>
      {logo ? <img className={`payment-logo payment-logo-${id}`} src={`${import.meta.env.BASE_URL}payment-logos/${logo}`} alt=""/> : <Glyph name="cash" size={28}/>}
      <b>{name}</b><span className="radio-dot" aria-hidden="true">{payment === id ? '●' : ''}</span>
    </button>)}</div>
    <DeliveryEstimate/>
    <div className="totals-card payment-total"><div><span>{deliveryQuote ? `Livraison · ${deliveryQuote.distance_km} km` : 'Livraison · minimum'}</span><b>{fcfa(deliveryFee)}</b></div><div className="grand-total"><b>Total à payer</b><strong>{fcfa(total)}</strong></div></div>
    {demoMode && <p className="notice">Mode aperçu : aucun paiement ne sera prélevé.</p>}
    <button className="primary-cta" disabled={busy || !deliveryQuote?.delivery_fee} onClick={placeOrder}>{busy ? 'Traitement…' : deliveryQuote?.delivery_fee ? `Payer ${fcfa(total)}` : 'Calculez la livraison pour continuer'}</button>
    {message && <p className="notice" role="status">{message}</p>}
  </>;

  const Tracking = () => {
    const activeOrder = orders.data?.[0];
    const orderedItems = activeOrder?.items || (demoMode ? DEMO_ORDER.items : []);
    return <>
      <PageHeader title={`Suivi · Commande n°${activeOrder?.id || DEMO_ORDER.id}`} onBack={() => go('home')}/>
      <SatelliteTrackingMap />
      <div className="timeline-card">{[['Commande confirmée','14:05',true],['Bouteilles préparées','14:12',true],['Livreur en route','Arrivée estimée : 15 min',true],['Livrée','En attente',false]].map(([title, sub, done]) => <div className={`timeline-step${done ? ' done' : ''}`} key={title}><span>{done ? '✓' : ''}</span><div><b>{title}</b><small>{sub}</small></div></div>)}</div>
      <div className="driver-card"><div><b>{activeOrder?.driver_name || DEMO_ORDER.driver}</b><small>Votre livreur</small></div><a href="tel:+225000000000" aria-label="Appeler le livreur">☎</a></div>
      <div className="receipt-code"><span>Code de réception</span><strong>{activeOrder?.delivery_code || DEMO_ORDER.code}</strong></div>
      {orderedItems.length > 0 && <section className="tracking-products"><h2>Bouteilles de la commande</h2>{orderedItems.map((item, index) => <div className="tracking-product-row" key={`${item.product_id || item.id || item.name}-${index}`}><Bottle small brand={item.brand} weight={item.weight_kg}/><div><b>{item.name || `Gaz ${item.brand} ${item.weight_kg} kg`}</b><small>{item.quantity} × {item.weight_kg} kg · {getBottlePhoto(item.brand, item.weight_kg) ? 'visuel produit de la marque' : `${getBrandProfile(item.brand).colorName}, couleur indicative`}</small></div><strong>{fcfa(Number(item.unit_price || 0) * Number(item.quantity || 1))}</strong></div>)}</section>}
      {demoMode && <p className="demo-caption">Suivi de démonstration · Ces informations ne correspondent pas à une commande réelle.</p>}
    </>;
  };

  const screens = { home: <Home/>, catalogue: <Catalogue/>, panier: <Cart/>, paiement: <Payment/>, suivi: <Tracking/> };
  return <div className="mobile-app-shell"><main className={`mobile-screen ${page === 'home' ? 'home-screen' : ''}`}>{screens[page]}</main><BottomNav page={page} onNavigate={go} count={quantity}/></div>;
}

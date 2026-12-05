import React, { useEffect, useState } from 'react';
import { api, fcfa, STATUS, PAYMENTS } from '../lib/api.js';
import { useData } from '../lib/useData.js';

const DEMO_PRODUCTS = [
  { id: 6, name: 'Bouteille de gaz butane 6 kg', description: 'Format pratique pour les petits foyers.', price: 2000, in_stock: true },
  { id: 12, name: 'Bouteille de gaz butane 12 kg', description: 'Format familial et professionnel.', price: 5200, in_stock: true },
];

export default function Shop({ user, askLogin }) {
  const products = useData('/products');
  const zones = useData('/zones');
  const paymentMethods = useData('/payments/methods');
  const addresses = useData(user ? '/me/addresses' : null);
  const orders = useData(user ? '/me/orders' : null);
  const [cart, setCart] = useState({});
  const [o, setO] = useState({ address_id: '', payment_method: 'especes', promo_code: '', instructions: '' });
  const [a, setA] = useState({ id: null, zone_id: '', quartier: '', landmark: '' });
  const [gps, setGps] = useState(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [paymentReturnOrder, setPaymentReturnOrder] = useState(null);

  const catalog = Array.isArray(products.data) ? products.data : products.error ? DEMO_PRODUCTS : [];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('payment');
    const id = Number(params.get('order'));
    if (!result || !id) return;
    setPaymentReturnOrder(id);
    setMessage(result === 'success' ? 'Paiement reçu. Confirmation en cours…' : 'Paiement interrompu. Vous pouvez réessayer depuis vos commandes.');
    orders.reload();
    const timer = window.setInterval(() => orders.reload(), 2500);
    const stop = window.setTimeout(() => window.clearInterval(timer), 25000);
    window.history.replaceState({}, '', window.location.pathname);
    return () => { window.clearInterval(timer); window.clearTimeout(stop); };
  }, [orders.reload]);

  useEffect(() => {
    if (paymentReturnOrder && orders.data?.find((x) => x.id === paymentReturnOrder)?.payment_status === 'paye')
      setMessage(`Paiement de la commande n°${paymentReturnOrder} confirmé.`);
  }, [paymentReturnOrder, orders.data]);

  const items = Object.entries(cart).filter(([, q]) => q > 0).map(([id, q]) => ({ product_id: Number(id), quantity: q }));
  const subtotal = items.reduce((s, i) => s + i.quantity * (catalog.find((p) => String(p.id) === String(i.product_id))?.price ?? 0), 0);
  const address = addresses.data?.find((x) => x.id === Number(o.address_id));
  const qty = (id, d) => { setCart({ ...cart, [id]: Math.max(0, Math.min(50, (cart[id] ?? 0) + d)) }); setKey(crypto.randomUUID()); };
  const run = async (fn) => { setBusy(true); setMessage(''); try { await fn(); } catch (e) { setMessage(e.message); } setBusy(false); };

  const saveAddress = (e) => { e.preventDefault(); run(async () => {
    const saved = await api(a.id ? `/me/addresses/${a.id}` : '/me/addresses', {
      method: a.id ? 'PUT' : 'POST', body: { zone_id: Number(a.zone_id), quartier: a.quartier, landmark: a.landmark, ...gps },
    });
    addresses.reload(); setO({ ...o, address_id: saved.id });
    setA({ id: null, zone_id: '', quartier: '', landmark: '' }); setGps(null);
  }); };
  const editAddress = (x) => {
    setA({ id: x.id, zone_id: String(x.zone_id), quartier: x.quartier, landmark: x.landmark ?? '' });
    setGps(x.latitude == null ? null : { latitude: x.latitude, longitude: x.longitude });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const deleteAddress = (x) => run(async () => {
    await api(`/me/addresses/${x.id}`, { method: 'DELETE' });
    if (Number(o.address_id) === x.id) setO({ ...o, address_id: '' });
    addresses.reload(); setMessage('Adresse supprimée.');
  });
  const locate = () => navigator.geolocation.getCurrentPosition(
    (p) => setGps({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => setMessage('Position indisponible'));
  const order = () => run(async () => {
    const r = await api('/me/orders', { method: 'POST', body: {
      address_id: Number(o.address_id), items, payment_method: o.payment_method,
      promo_code: o.promo_code || undefined, instructions: o.instructions || undefined, idempotency_key: key } });
    setCart({}); setKey(crypto.randomUUID()); orders.reload(); products.reload();
    if (o.payment_method !== 'especes') {
      const checkout = await api('/payments/initiate', { method: 'POST', body: { order_id: r.id } });
      window.location.assign(checkout.checkout_url);
      return;
    }
    setMessage(`Commande n°${r.id} enregistrée. Code de réception : ${r.delivery_code}`);
  });
  const payOrder = (id) => run(async () => {
    const checkout = await api('/payments/initiate', { method: 'POST', body: { order_id: id } });
    window.location.assign(checkout.checkout_url);
  });

  return (
    <>
      <div className="card"><h1>Votre gaz livré à domicile à Abidjan</h1><p>Choisissez votre bouteille, indiquez votre adresse, suivez votre commande.</p></div>
      {products.error && <p className="notice" role="status">Aperçu de démonstration : l’API de commandes n’est pas encore reliée. Les produits affichés et leurs prix sont indicatifs.</p>}
      <div className="grid">
        {catalog.map((p) => (
          <div className="card" key={p.id}>
            <h3>{p.name}</h3><p>{p.description}</p><p className="big">{fcfa(p.price)}</p>
            <p>{p.in_stock ? 'Disponible' : 'En rupture'}</p>
            <button className="alt" onClick={() => qty(p.id, -1)} aria-label="Retirer">−</button> <b>{cart[p.id] ?? 0}</b>{' '}
            <button disabled={!p.in_stock} onClick={() => qty(p.id, 1)} aria-label="Ajouter">+</button>
          </div>
        ))}
      </div>
      {!user ? <button onClick={askLogin}>Se connecter pour commander</button> : (
        <>
          <form className="card" onSubmit={saveAddress}>
            <h2>{a.id ? 'Modifier mon adresse' : 'Nouvelle adresse'}</h2>
            <select required value={a.zone_id} onChange={(e) => setA({ ...a, zone_id: e.target.value })}>
              <option value="">Commune</option>{zones.data?.map((z) => <option key={z.id} value={z.id}>{z.commune}</option>)}
            </select>
            <input required placeholder="Quartier" value={a.quartier} onChange={(e) => setA({ ...a, quartier: e.target.value })} />
            <input placeholder="Repère (pharmacie, école…)" value={a.landmark} onChange={(e) => setA({ ...a, landmark: e.target.value })} />
            <button type="button" className="alt" onClick={locate}>{gps ? 'Position GPS ajoutée ✓' : 'Partager ma position'}</button>{' '}
            <button disabled={busy}>{a.id ? 'Enregistrer les modifications' : 'Enregistrer'}</button>{' '}
            {a.id && <button type="button" className="alt" onClick={() => { setA({ id: null, zone_id: '', quartier: '', landmark: '' }); setGps(null); }}>Quitter la modification</button>}
          </form>
          {!!addresses.data?.length && <div className="card">
            <h2>Mes adresses enregistrées</h2>
            {addresses.data.map((x) => <div className="address-row" key={x.id}>
              <div><b>{x.commune}, {x.quartier}</b><br /><small>{x.landmark || 'Aucun repère'} · Livraison {fcfa(x.delivery_fee)}</small></div>
              <div className="address-actions"><button type="button" className="alt" onClick={() => editAddress(x)}>Modifier</button>
                <button type="button" className="alt" onClick={() => deleteAddress(x)}>Supprimer</button></div>
            </div>)}
          </div>}
          <div className="card">
            <h2>Ma commande</h2>
            <select value={o.address_id} onChange={(e) => setO({ ...o, address_id: e.target.value })}>
              <option value="">Adresse de livraison</option>
              {addresses.data?.map((x) => <option key={x.id} value={x.id}>{x.commune}, {x.quartier}</option>)}
            </select>
            <select value={o.payment_method} onChange={(e) => setO({ ...o, payment_method: e.target.value })}>
              {Object.entries(PAYMENTS).map(([k, v]) => <option key={k} value={k} disabled={k !== 'especes' && !paymentMethods.data?.available_methods?.includes(k)}>{v}{k !== 'especes' && !paymentMethods.data?.available_methods?.includes(k) ? ' (bientôt disponible)' : ''}</option>)}
            </select>
            <input placeholder="Code promo" value={o.promo_code} onChange={(e) => setO({ ...o, promo_code: e.target.value })} />
            <textarea placeholder="Instructions" value={o.instructions} onChange={(e) => setO({ ...o, instructions: e.target.value })} />
            <p>Produits : {fcfa(subtotal)} · Livraison : {address ? fcfa(address.delivery_fee) : '—'}</p>
            <p className="big">Total : {fcfa(subtotal + (address?.delivery_fee ?? 0))}</p>
            {o.payment_method !== 'especes' && <p>Le paiement s’ouvrira sur la page sécurisée de l’opérateur.</p>}
            <button disabled={busy || !items.length || !address || (o.payment_method !== 'especes' && !paymentMethods.data?.available_methods?.includes(o.payment_method))} onClick={order}>Confirmer la commande</button>
          </div>
          {message && <p className="card">{message}</p>}
          <div className="card scroll">
            <h2>Mes commandes</h2><button className="alt" onClick={orders.reload}>Actualiser</button>
            <table><tbody>{orders.data?.map((x) => (
              <tr key={x.id}><td>n°{x.id}</td><td>{STATUS[x.status]}<br /><small>Paiement : {x.payment_status}</small></td><td>{fcfa(x.total)}</td>
                <td>{!['livree', 'annulee'].includes(x.status) && <>Code : <b>{x.delivery_code}</b></>}</td>
                <td>{x.payment_method !== 'especes' && x.payment_status !== 'paye' && !['livree', 'annulee'].includes(x.status) && <button onClick={() => payOrder(x.id)}>Payer / réessayer</button>}{' '}
                  {['recue', 'en_attente'].includes(x.status) && <button className="alt" onClick={() => run(async () => { await api(`/me/orders/${x.id}/cancel`, { method: 'POST' }); orders.reload(); })}>Annuler</button>}</td></tr>
            ))}</tbody></table>
          </div>
        </>
      )}
    </>
  );
}

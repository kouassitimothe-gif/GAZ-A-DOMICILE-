import React, { useState } from 'react';
import { api, fcfa, STATUS, PAYMENTS } from '../lib/api.js';
import { useData } from '../lib/useData.js';

const ADMINS = ['super_admin', 'admin'];
const TABS = [
  ['Tableau de bord', Dashboard, null],
  ['Commandes', Orders, ['resp_commandes', 'resp_livreurs']],
  ['Stocks', Stock, ['resp_stocks']],
  ['Livreurs', Drivers, ['resp_livreurs']],
  ['Produits et zones', Catalog, []],
  ['Finances', Finance, ['comptable']],
  ['Clients', Clients, ['service_client']],
  ['Incidents', Incidents, ['resp_commandes', 'resp_livreurs', 'service_client', 'comptable']],
];

export default function Admin({ role }) {
  const tabs = TABS.filter(([, , roles]) => !roles || ADMINS.includes(role) || roles.includes(role));
  const [tab, setTab] = useState(0);
  const Page = tabs[tab][1];
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar"><div className="admin-brand">GAZ <span>À DOMICILE</span></div><nav>{tabs.map(([name], i) => <button key={name} className={i === tab ? 'selected' : ''} onClick={() => setTab(i)}>{name}</button>)}</nav></aside>
      <main className="admin-content"><div className="admin-topbar"><h1>{tabs[tab][0]}</h1><span className="demo-badge">Données d’exemple</span></div><Page /></main>
    </div>
  );
}

function Table({ head, children }) {
  return <div className="card scroll"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
function useAction(reload) {
  const [error, setError] = useState('');
  const act = async (path, body, method = 'POST') => {
    try { await api(path, { method, body }); setError(''); reload(); return true; } catch (e) { setError(e.message); return false; }
  };
  return [act, error && <p className="error">{error}</p>];
}

function Dashboard() {
  const today = new Date().toISOString().slice(0, 10);
  const [p, setP] = useState({ from: today, to: today });
  const { data: d, error } = useData(`/admin/dashboard?from=${p.from}&to=${p.to}`);
  if (!d) return <DemoDashboard error={error} />;
  return (
    <>
      <div className="grid">
        <label>Du<input type="date" value={p.from} onChange={(e) => e.target.value && setP({ ...p, from: e.target.value })} /></label>
        <label>Au<input type="date" value={p.to} onChange={(e) => e.target.value && setP({ ...p, to: e.target.value })} /></label>
      </div>
      {error && <p className="error">{error}</p>}
      {d && <>
        <div className="grid">
          {[['Chiffre d’affaires (livrées)', fcfa(d.revenue)], ['Commandes', d.statuses.reduce((s, x) => s + x.n, 0)], ['Clients', d.clients], ['Livreurs disponibles', d.available_drivers]]
            .map(([l, v]) => <div className="card" key={l}>{l}<div className="big">{v}</div></div>)}
        </div>
        <div className="grid">
          <div className="card"><h3>Statuts</h3>{d.statuses.map((x) => <p key={x.status}>{STATUS[x.status]} : {x.n}</p>)}</div>
          <div className="card"><h3>Paiements</h3>{d.payments.map((x) => <p key={x.payment_method}>{PAYMENTS[x.payment_method]} : {x.n}</p>)}</div>
        </div>
        <Table head={['Produit', 'Pleines', 'Réservées', 'En livraison', 'Vides', 'Alerte']}>
          {d.stock.map((s) => <tr key={s.product_id}><td>{s.name}</td><td>{s.full_available}</td><td>{s.reserved}</td><td>{s.in_delivery}</td><td>{s.empty_returned}</td>
            <td className="error">{s.full_available <= s.low_threshold ? 'Stock faible' : ''}</td></tr>)}
        </Table>
      </>}
    </>
  );
}

function DemoDashboard({ error }) {
  const payments = [['Espèces', 38], ['Wave', 27], ['Orange Money', 21], ['MTN MoMo', 9], ['Moov Money', 5]];
  const orders = [['1042', 'Awa K.', 'Cocody', '8 200', 'En livraison'], ['1041', 'Koffi B.', 'Yopougon', '3 000', 'Livrée'], ['1040', 'Mariam T.', 'Marcory', '6 200', 'À affecter'], ['1039', 'Serge A.', 'Abobo', '3 000', 'Livrée']];
  return <div className="admin-dashboard">
    {error && <p className="demo-caption">L’API n’est pas reliée : les chiffres ci-dessous sont des exemples.</p>}
    <div className="admin-kpis">{[['Chiffre d’affaires livré','186 400 FCFA'],['Commandes du jour','34'],['Clients inscrits','212'],['Livreurs disponibles','5']].map(([label,value])=><article className="admin-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
    <div className="admin-panels"><section className="admin-card"><h2>Commandes récentes (FCFA)</h2><div className="table-wrap"><table><thead><tr><th>N°</th><th>Client</th><th>Commune</th><th>Total</th><th>Statut</th></tr></thead><tbody>{orders.map((o)=><tr key={o[0]}><td>{o[0]}</td><td>{o[1]}</td><td>{o[2]}</td><td>{o[3]}</td><td><span className={`status-pill ${o[4]==='Livrée'?'success':''}`}>{o[4]}</span></td></tr>)}</tbody></table></div></section>
      <section className="admin-card payment-chart"><h2>Répartition des paiements</h2>{payments.map(([name,value])=><div className="bar-row" key={name}><span>{name}</span><i><b style={{width:`${value}%`}}/></i><strong>{value}%</strong></div>)}</section></div>
    <section className="admin-card stock-panel"><h2>Stock des bouteilles</h2><div className="table-wrap"><table><thead><tr><th>Format</th><th>Pleines</th><th>Réservées</th><th>Vides</th><th>Alerte</th></tr></thead><tbody><tr><td>6 kg</td><td>48</td><td>7</td><td>22</td><td>—</td></tr><tr><td>12 kg</td><td>8</td><td>3</td><td>15</td><td><span className="status-pill danger">Stock faible</span></td></tr></tbody></table></div></section>
  </div>;
}

function Orders() {
  const orders = useData('/admin/orders');
  const drivers = useData('/admin/drivers');
  const [act, error] = useAction(orders.reload);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expanded, setExpanded] = useState(null);
  const set = (id, body) => act(`/admin/orders/${id}/status`, body);
  const rows = orders.data?.filter((o) => (!statusFilter || o.status === statusFilter)
    && `${o.id} ${o.client_name} ${o.client_phone} ${o.commune} ${STATUS[o.status]}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <>
      <input placeholder="Rechercher : numéro, client, commune, statut" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <select aria-label="Filtrer les commandes par statut" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
        <option value="">Tous les statuts</option>{Object.entries(STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <button className="alt" onClick={orders.reload}>Actualiser</button>{error}
      <Table head={['N°', 'Client', 'Lieu', 'Total', 'Statut', 'Actions']}>
        {rows?.map((o) => (
          <React.Fragment key={o.id}>
            <tr>
              <td>{o.id}</td><td>{o.client_name}<br /><a href={`tel:${o.client_phone}`}>{o.client_phone}</a></td><td>{o.commune}, {o.quartier}</td>
              <td>{fcfa(o.total)}<br />{PAYMENTS[o.payment_method]} ({o.payment_status})</td><td>{STATUS[o.status]}</td>
              <td>
                {['recue', 'en_attente'].includes(o.status) && <button onClick={() => set(o.id, { status: 'confirmee' })}>Confirmer</button>}
                {o.status === 'confirmee' && <button onClick={() => set(o.id, { status: 'preparation' })}>Préparer</button>}
                {['confirmee', 'preparation', 'livreur_affecte'].includes(o.status) && (
                  <select value="" onChange={(e) => set(o.id, { status: 'livreur_affecte', driver_id: Number(e.target.value) })}>
                    <option value="">{o.driver_id ? 'Réaffecter' : 'Affecter un livreur'}</option>
                    {drivers.data?.filter((d) => d.available && d.active).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
                  </select>)}
                {!['livree', 'annulee'].includes(o.status) && <button className="alt" onClick={() => { const reason = prompt('Motif d’annulation'); if (reason) set(o.id, { status: 'annulee', reason }); }}>Annuler</button>}
                <button className="alt" onClick={() => setExpanded(expanded === o.id ? null : o.id)}>{expanded === o.id ? 'Masquer' : 'Détails'}</button>
              </td>
            </tr>
            {expanded === o.id && <tr><td colSpan="6"><div className="order-detail">
              <b>Articles</b><ul>{o.items?.map((item, i) => <li key={`${o.id}-${i}`}>{item.quantity} × {item.name} · {fcfa(item.unit_price)} / unité</li>)}</ul>
              <p>Adresse : {o.commune}, {o.quartier}{o.landmark ? ` · Repère : ${o.landmark}` : ''}</p>
              <p>Sous-total : {fcfa(o.subtotal)} · Livraison : {fcfa(o.delivery_fee)} · Réduction : {fcfa(o.discount)}</p>
              {o.instructions && <p>Instructions : {o.instructions}</p>}
              {o.failure_reason && <p className="error">Motif d’échec / annulation : {o.failure_reason}</p>}
              <small>Créée le {new Date(o.created_at).toLocaleString('fr-FR')}</small>
            </div></td></tr>}
          </React.Fragment>))}
      </Table>
      {rows && <p>{rows.length} commande(s) affichée(s).</p>}
    </>
  );
}

const PLACES = { exterieur: 'Extérieur (fournisseur)', full_available: 'Pleines', empty_returned: 'Vides', consigned: 'Consignées', damaged: 'Endommagées', reserved: 'Réservées', in_delivery: 'En livraison', delivered: 'Livrées' };
function Stock() {
  const moves = useData('/admin/stock/movements');
  const products = useData('/admin/products');
  const [act, error] = useAction(moves.reload);
  const [f, setF] = useState({ product_id: '', quantity: 1, source: 'exterieur', destination: 'full_available' });
  const select = (k) => <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
    {Object.entries(PLACES).slice(0, 5).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  return (
    <>
      <form className="card" onSubmit={(e) => { e.preventDefault(); act('/admin/stock/movements', { ...f, product_id: Number(f.product_id), quantity: Number(f.quantity) }); }}>
        <h2>Mouvement de stock</h2>
        <select required value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })}><option value="">Produit</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <input type="number" min="1" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
        <div className="grid"><label>Origine{select('source')}</label><label>Destination{select('destination')}</label></div>
        <button>Enregistrer</button>{error}
      </form>
      <Table head={['Date', 'Produit', 'Qté', 'Origine', 'Destination']}>
        {moves.data?.map((m) => <tr key={m.id}><td>{new Date(m.created_at).toLocaleString('fr-FR')}</td><td>{m.name}</td><td>{m.quantity}</td><td>{PLACES[m.source]}</td><td>{PLACES[m.destination]}</td></tr>)}
      </Table>
    </>
  );
}

function Drivers() {
  const drivers = useData('/admin/drivers');
  const [act, error] = useAction(drivers.reload);
  const empty = { full_name: '', phone: '', password: '', kind: 'salarie', commission_type: 'fixe', commission_value: 0 };
  const [f, setF] = useState(empty);
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <>
      <form className="card" onSubmit={async (e) => { e.preventDefault(); if (await act('/admin/drivers', { ...f, commission_value: Number(f.commission_value) })) setF(empty); }}>
        <h2>Nouveau livreur</h2>
        <input required placeholder="Nom" {...bind('full_name')} /><input required placeholder="Téléphone" {...bind('phone')} />
        <input required type="password" placeholder="Mot de passe provisoire" {...bind('password')} />
        <select {...bind('kind')}><option value="salarie">Salarié</option><option value="independant">Partenaire indépendant</option></select>
        <select {...bind('commission_type')}><option value="fixe">Montant fixe</option><option value="pourcentage">Pourcentage</option><option value="zone">Tarif par zone</option></select>
        <input type="number" min="0" placeholder="Valeur" {...bind('commission_value')} />
        <button>Créer</button>{error}
      </form>
      <Table head={['Nom', 'Téléphone', 'Type', 'Disponible']}>
        {drivers.data?.map((d) => <tr key={d.id}><td>{d.full_name}</td><td>{d.phone}</td><td>{d.kind}</td><td>{d.available ? 'Oui' : 'Non'}</td></tr>)}
      </Table>
    </>
  );
}

function Row({ item, fields, label, onSave }) {
  const [v, setV] = useState(item);
  return <tr><td>{label}</td>{fields.map((k) => <td key={k}><input type="number" min="0" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} /></td>)}
    <td><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /></td><td><button onClick={() => onSave(v)}>Enregistrer</button></td></tr>;
}
function Catalog() {
  const products = useData('/admin/products');
  const zones = useData('/admin/zones');
  const [act, error] = useAction(() => { products.reload(); zones.reload(); });
  const emptyProduct = { name: '', brand: '', weight_kg: 6, price: 0, description: '', photo_url: '' };
  const [newProduct, setNewProduct] = useState(emptyProduct);
  return (
    <>
      {error}
      <form className="card" onSubmit={async (e) => {
        e.preventDefault();
        const ok = await act('/admin/products', { ...newProduct, weight_kg: Number(newProduct.weight_kg), price: Number(newProduct.price), description: newProduct.description || null, photo_url: newProduct.photo_url || null }, 'POST');
        if (ok) setNewProduct(emptyProduct);
      }}>
        <h2>Ajouter un produit</h2>
        <input required minLength="2" placeholder="Nom du produit" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} />
        <input placeholder="Marque (ex. Corlay)" value={newProduct.brand} onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })} />
        <div className="grid">
          <label>Poids (kg)<input type="number" min="1" required value={newProduct.weight_kg} onChange={(e) => setNewProduct({ ...newProduct, weight_kg: e.target.value })} /></label>
          <label>Prix (FCFA)<input type="number" min="0" required value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} /></label>
        </div>
        <textarea placeholder="Description" value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} />
        <input type="url" placeholder="Lien vers une photo (facultatif)" value={newProduct.photo_url} onChange={(e) => setNewProduct({ ...newProduct, photo_url: e.target.value })} />
        <button>Ajouter au catalogue</button>
      </form>
      <Table head={['Produit', 'Prix (FCFA)', 'Actif', '']}>
        {products.data?.map((p) => <Row key={p.id} item={p} label={p.name} fields={['price']} onSave={(v) => act(`/admin/products/${p.id}`, v, 'PUT')} />)}
      </Table>
      <Table head={['Commune', 'Frais client', 'Part livreur', 'Délai (min)', 'Active', '']}>
        {zones.data?.map((z) => <Row key={z.id} item={z} label={z.commune} fields={['delivery_fee', 'driver_fee', 'delay_minutes']} onSave={(v) => act(`/admin/zones/${z.id}`, v, 'PUT')} />)}
      </Table>
    </>
  );
}

function Finance() {
  const { data, error } = useData('/admin/finance');
  const exportCsv = () => {
    // Les cellules commençant par = + - @ sont neutralisées (injection de formules).
    const cell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = [['Livreur', 'Livraisons', 'Espèces encaissées', 'Commissions'], ...data.map((r) => [r.full_name, r.deliveries, r.cash_collected, r.commissions])]
      .map((l) => l.map(cell).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'finances.csv'; a.click();
  };
  return (
    <>
      {error && <p className="error">{error}</p>}
      <button className="alt" disabled={!data} onClick={exportCsv}>Exporter (CSV, lisible dans Excel)</button>
      <Table head={['Livreur', 'Livraisons', 'Espèces encaissées', 'Commissions dues']}>
        {data?.map((r) => <tr key={r.driver_id}><td>{r.full_name}</td><td>{r.deliveries}</td><td>{fcfa(r.cash_collected)}</td><td>{fcfa(r.commissions)}</td></tr>)}
      </Table>
    </>
  );
}

function Clients() {
  const clients = useData('/admin/clients');
  const [filter, setFilter] = useState('');
  const rows = clients.data?.filter((c) => `${c.full_name} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(filter.toLowerCase()));
  return <>
    <h2>Clients</h2>
    <input aria-label="Rechercher un client" placeholder="Rechercher par nom, téléphone ou e-mail" value={filter} onChange={(e) => setFilter(e.target.value)} />
    {clients.error && <p className="error">{clients.error}</p>}
    <Table head={['Nom', 'Téléphone', 'E-mail', 'Inscription', 'Compte']}>
      {rows?.map((c) => <tr key={c.id}><td>{c.full_name}</td><td><a href={`tel:${c.phone}`}>{c.phone}</a></td><td>{c.email || '—'}</td>
        <td>{new Date(c.created_at).toLocaleDateString('fr-FR')}</td><td>{c.active ? 'Actif' : 'Désactivé'}</td></tr>)}
    </Table>
    {clients.data && !rows?.length && <p>Aucun client ne correspond à cette recherche.</p>}
  </>;
}

function Incidents() {
  const incidents = useData('/admin/incidents');
  return <>
    <h2>Incidents signalés</h2>
    {incidents.error && <p className="error">{incidents.error}</p>}
    <Table head={['Date', 'Commande', 'Type', 'Signalé par', 'Description']}>
      {incidents.data?.map((i) => <tr key={i.id}><td>{new Date(i.created_at).toLocaleString('fr-FR')}</td>
        <td>{i.order_id ? `n°${i.order_id}` : '—'}</td><td>{i.kind}</td><td>{i.reporter}</td><td>{i.description}</td></tr>)}
    </Table>
    {incidents.data && !incidents.data.length && <p>Aucun incident signalé.</p>}
  </>;
}


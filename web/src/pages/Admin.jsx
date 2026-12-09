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
  ['Abonnements', Subscriptions, ['comptable']],
  ['Clients', Clients, ['service_client']],
  ['Incidents', Incidents, ['resp_commandes', 'resp_livreurs', 'service_client', 'comptable']],
];

export default function Admin({ role, onLogout }) {
  const tabs = TABS.filter(([, , roles]) => !roles || ADMINS.includes(role) || roles.includes(role));
  const [tab, setTab] = useState(0);
  const Page = tabs[tab][1];
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar"><div className="admin-brand">GAZ <span>À DOMICILE</span></div><nav>{tabs.map(([name], i) => <button key={name} className={i === tab ? 'selected' : ''} onClick={() => setTab(i)}>{name}</button>)}</nav></aside>
      <main className="admin-content"><div className="admin-topbar"><h1>{tabs[tab][0]}</h1><button type="button" className="session-logout" onClick={onLogout}>Se déconnecter</button></div>{ADMINS.includes(role) && tab === 0 && <SetupChecklist navigate={name => setTab(tabs.findIndex(t => t[0] === name))} />}<Page role={role} /></main>
    </div>
  );
}

function SetupChecklist({ navigate }) {
  const { data, error, reload } = useData('/admin/setup');
  if (!data) return error ? <p className="error">{error}</p> : null;
  const steps = [
    ['Catalogue : ' + data.products + ' références actives', 'Produits et zones'],
    ['Stocks réels : ' + data.available_stock + ' bouteilles pleines', 'Stocks'],
    ['Prix de vente : vérifier et valider les tarifs', 'Produits et zones'],
    ['Zones : ' + data.zones + ' communes actives — vérifier les tarifs', 'Produits et zones'],
    ['Livreurs : ' + data.drivers + ' comptes actifs', 'Livreurs'],
    ['SMS : ' + (data.sms_configured ? 'configuré, test réel à effectuer' : 'non configuré'), null],
    ['Commandes livrées : ' + data.delivered + ' — vérifier le parcours', 'Commandes'],
    ['Mobile Money : ' + (data.mobile_payments.join(', ') || 'non configuré'), null],
  ];
  return <section className="card admin-catalog-tools"><h2>Préparation du lancement</h2><button className="alt" onClick={reload}>Actualiser</button><ol>{steps.map(([label, target]) => <li key={label}>{label} {target && <button type="button" className="alt" onClick={() => navigate(target)}>Ouvrir</button>}</li>)}</ol></section>;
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
  const setPeriod = (days) => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - (days - 1));
    setP({ from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) });
  };

  if (!d && !error) return <div className="dashboard-loading"><span className="loading-dot" /> Chargement des indicateurs…</div>;
  if (!d) return <DemoDashboard error={error} period={p} setPeriod={setPeriod} setRange={setP} />;

  const totalOrders = d.statuses.reduce((sum, row) => sum + Number(row.n || 0), 0);
  const paymentTotal = d.payments.reduce((sum, row) => sum + Number(row.n || 0), 0);
  const activeOrders = d.statuses.filter((row) => !['livree', 'annulee'].includes(row.status)).reduce((sum, row) => sum + Number(row.n || 0), 0);
  const lowStock = d.stock.filter((item) => Number(item.full_available) <= Number(item.low_threshold)).length;
  const paymentRows = d.payments.map((row) => ({
    label: PAYMENTS[row.payment_method] || row.payment_method,
    count: Number(row.n || 0),
    percent: paymentTotal ? Math.round((Number(row.n || 0) / paymentTotal) * 100) : 0,
  }));
  const kpis = [
    { label: 'Chiffre d’affaires livré', value: fcfa(d.revenue), icon: '↗', detail: 'Commandes livrées sur la période', tone: 'blue' },
    { label: 'Commandes reçues', value: totalOrders, icon: '▤', detail: `${activeOrders} encore en cours`, tone: 'red' },
    { label: 'Clients inscrits', value: Number(d.clients).toLocaleString('fr-FR'), icon: '◎', detail: 'Comptes clients vérifiés', tone: 'violet' },
    { label: 'Livreurs disponibles', value: d.available_drivers, icon: '⌁', detail: 'Prêts à recevoir une mission', tone: 'green' },
  ];

  return <div className="admin-dashboard">
    <div className="dashboard-toolbar">
      <div><p className="dashboard-eyebrow">APERÇU DE L’ACTIVITÉ</p><h2>Bonjour, voici votre activité</h2><p className="dashboard-subtitle">Suivez les commandes, les paiements et les stocks en un coup d’œil.</p></div>
      <div className="dashboard-periods" aria-label="Période des indicateurs">
        <button onClick={() => setPeriod(1)}>Aujourd’hui</button><button onClick={() => setPeriod(7)}>7 jours</button><button onClick={() => setPeriod(30)}>30 jours</button>
      </div>
    </div>
    <div className="dashboard-date-filter">
      <span>Période personnalisée</span>
      <label>Du<input aria-label="Date de début" type="date" value={p.from} max={p.to} onChange={(e) => e.target.value && setP({ ...p, from: e.target.value })} /></label>
      <span className="date-separator">—</span>
      <label>Au<input aria-label="Date de fin" type="date" value={p.to} min={p.from} onChange={(e) => e.target.value && setP({ ...p, to: e.target.value })} /></label>
      <span className="live-data"><i /> Données actualisées</span>
    </div>
    {error && <p className="dashboard-warning">Impossible d’actualiser : {error}</p>}
    <div className="admin-kpis">{kpis.map((item) => <article className="admin-card kpi-card" key={item.label}>
      <div className={`kpi-icon ${item.tone}`} aria-hidden="true">{item.icon}</div><span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small>
    </article>)}</div>
    <div className="admin-panels dashboard-panels">
      <section className="admin-card dashboard-panel"><div className="panel-heading"><div><h2>Suivi des commandes</h2><p>Répartition des commandes selon leur statut</p></div><span className="panel-total">{totalOrders} au total</span></div>
        {d.statuses.length ? <div className="status-list">{d.statuses.map((row) => {
          const count = Number(row.n || 0);
          const pct = totalOrders ? Math.max(4, Math.round(count / totalOrders * 100)) : 0;
          return <div className="status-item" key={row.status}><div className="status-item-label"><span>{STATUS[row.status] || row.status}</span><b>{count}</b></div><div className="status-track"><i style={{ width: `${pct}%` }} /></div></div>;
        })}</div> : <p className="dashboard-empty">Aucune commande sur cette période.</p>}
      </section>
      <section className="admin-card dashboard-panel payment-chart"><div className="panel-heading"><div><h2>Moyens de paiement</h2><p>Commandes non annulées</p></div></div>
        {paymentRows.length ? paymentRows.map((row, index) => <div className="bar-row" key={row.label}><span>{row.label}</span><i><b className={`payment-color-${index % 5}`} style={{ width: `${row.percent}%` }} /></i><strong>{row.percent}%</strong></div>) : <p className="dashboard-empty">Aucun paiement enregistré.</p>}
      </section>
    </div>
    <section className="admin-card stock-panel dashboard-stock"><div className="panel-heading"><div><h2>État des stocks</h2><p>Disponibilité des bouteilles par produit</p></div><span className={`stock-summary ${lowStock ? 'warning' : ''}`}>{lowStock ? `${lowStock} alerte${lowStock > 1 ? 's' : ''}` : 'Tout est normal'}</span></div>
      {d.stock.length ? <div className="table-wrap"><table><thead><tr><th>Produit</th><th>Pleines disponibles</th><th>Réservées</th><th>En livraison</th><th>Bouteilles vides</th><th>État</th></tr></thead><tbody>{d.stock.map((item) => {
        const isLow = Number(item.full_available) <= Number(item.low_threshold);
        return <tr key={item.product_id}><td><b>{item.name}</b></td><td>{item.full_available}</td><td>{item.reserved}</td><td>{item.in_delivery}</td><td>{item.empty_returned}</td><td><span className={`status-pill ${isLow ? 'danger' : 'success'}`}>{isLow ? 'Stock faible' : 'Disponible'}</span></td></tr>;
      })}</tbody></table></div> : <p className="dashboard-empty">Aucun produit en stock.</p>}
    </section>
  </div>;
}

function DemoDashboard({ error, period, setPeriod, setRange }) {
  const payments = [['Espèces', 38], ['Wave', 27], ['Orange Money', 21], ['MTN MoMo', 9], ['Moov Money', 5]];
  const orders = [['1042', 'Awa K.', 'Cocody', '8 200', 'En livraison'], ['1041', 'Koffi B.', 'Yopougon', '3 000', 'Livrée'], ['1040', 'Mariam T.', 'Marcory', '6 200', 'À affecter'], ['1039', 'Serge A.', 'Abobo', '3 000', 'Livrée']];
  return <div className="admin-dashboard">
    <div className="demo-alert"><b>Mode démonstration</b><span>Les chiffres affichés sont fictifs. Connectez l’API pour voir les données réelles.{error ? ` (${error})` : ''}</span></div>
    <div className="dashboard-toolbar">
      <div><p className="dashboard-eyebrow">APERÇU DE L’ACTIVITÉ</p><h2>Bonjour, voici votre activité</h2><p className="dashboard-subtitle">Suivez les commandes, les paiements et les stocks en un coup d’œil.</p></div>
      <div className="dashboard-periods"><button onClick={() => setPeriod(1)}>Aujourd’hui</button><button onClick={() => setPeriod(7)}>7 jours</button><button onClick={() => setPeriod(30)}>30 jours</button></div>
    </div>
    <div className="dashboard-date-filter"><span>Période personnalisée</span><label>Du<input type="date" value={period.from} max={period.to} onChange={(e) => e.target.value && setRange({ ...period, from: e.target.value })} /></label><span className="date-separator">—</span><label>Au<input type="date" value={period.to} min={period.from} onChange={(e) => e.target.value && setRange({ ...period, to: e.target.value })} /></label></div>
    <div className="admin-kpis">{[['↗','Chiffre d’affaires livré','186 400 FCFA','Sur la période','blue'],['▤','Commandes du jour','34','12 encore en cours','red'],['◎','Clients inscrits','212','Comptes clients vérifiés','violet'],['⌁','Livreurs disponibles','5','Prêts à recevoir une mission','green']].map(([icon,label,value,detail,tone])=><article className="admin-card kpi-card" key={label}><div className={`kpi-icon ${tone}`}>{icon}</div><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>)}</div>
    <div className="admin-panels dashboard-panels"><section className="admin-card dashboard-panel"><div className="panel-heading"><div><h2>Commandes récentes</h2><p>Exemples de commandes</p></div><span className="panel-total">34 au total</span></div><div className="table-wrap"><table><thead><tr><th>N°</th><th>Client</th><th>Commune</th><th>Total</th><th>Statut</th></tr></thead><tbody>{orders.map((o)=><tr key={o[0]}><td>#{o[0]}</td><td>{o[1]}</td><td>{o[2]}</td><td>{o[3]} FCFA</td><td><span className={`status-pill ${o[4]==='Livrée'?'success':''}`}>{o[4]}</span></td></tr>)}</tbody></table></div></section>
      <section className="admin-card dashboard-panel payment-chart"><div className="panel-heading"><div><h2>Moyens de paiement</h2><p>Répartition indicative</p></div></div>{payments.map(([name,value], index)=><div className="bar-row" key={name}><span>{name}</span><i><b className={`payment-color-${index}`} style={{width:`${value}%`}}/></i><strong>{value}%</strong></div>)}</section></div>
    <section className="admin-card stock-panel dashboard-stock"><div className="panel-heading"><div><h2>État des stocks</h2><p>Exemple de disponibilité par produit</p></div><span className="stock-summary warning">1 alerte</span></div><div className="table-wrap"><table><thead><tr><th>Produit</th><th>Pleines disponibles</th><th>Réservées</th><th>En livraison</th><th>Bouteilles vides</th><th>État</th></tr></thead><tbody><tr><td><b>Bouteille 6 kg</b></td><td>48</td><td>7</td><td>2</td><td>22</td><td><span className="status-pill success">Disponible</span></td></tr><tr><td><b>Bouteille 12 kg</b></td><td>8</td><td>3</td><td>1</td><td>15</td><td><span className="status-pill danger">Stock faible</span></td></tr></tbody></table></div></section>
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
  const [act, error] = useAction(() => { moves.reload(); products.reload(); });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [f, setF] = useState({ product_id: '', quantity: 1, source: 'exterieur', destination: 'full_available' });
  const select = (k) => <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
    {Object.entries(PLACES).slice(0, 5).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  return (
    <>
      <div className="card admin-catalog-tools"><h2>Entrée rapide de bouteilles</h2><p>Utilisez uniquement les quantités physiquement reçues. Les réservations et les livraisons restent gérées par les commandes.</p><button type="button" onClick={() => { setF({ ...f, source: 'exterieur', destination: 'full_available' }); document.getElementById('stock-product')?.focus(); }}>Réception fournisseur</button></div>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault();
        if (saving || !window.confirm('Confirmer ce mouvement de ' + f.quantity + ' bouteille(s) ?')) return;
        setSaving(true); setNotice('');
        try { if (await act('/admin/stock/movements', { ...f, product_id: Number(f.product_id), quantity: Number(f.quantity) })) { setNotice('Mouvement enregistré.'); setF(old => ({ ...old, quantity: 1 })); } }
        finally { setSaving(false); }
      }}>
        <h2>Mouvement de stock</h2>
        <select id="stock-product" required value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })}><option value="">Produit</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.full_available ?? 0} pleine(s)</option>)}</select>
        <input type="number" min="1" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
        <div className="grid"><label>Origine{select('source')}</label><label>Destination{select('destination')}</label></div>
        <button disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer le mouvement'}</button>{error}{notice && <p role="status">{notice}</p>}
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
  const empty = { full_name: '', phone: '', password: '', kind: 'salarie', commission_type: 'pourcentage', commission_value: 5 };
  const [f, setF] = useState(empty);
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <>
      <form className="card" onSubmit={async (e) => { e.preventDefault(); if (await act('/admin/drivers', { ...f, commission_value: Number(f.commission_value) })) setF(empty); }}>
        <h2>Nouveau livreur</h2>
        <input required placeholder="Nom" {...bind('full_name')} /><input required placeholder="Téléphone" {...bind('phone')} />
        <input required type="password" placeholder="Mot de passe provisoire" {...bind('password')} />
        <select {...bind('kind')}><option value="salarie">Salarié</option><option value="independant">Partenaire indépendant</option></select>
        <p>Commission : 5 % du prix des bouteilles livrées, hors frais de livraison. Abonnement : 700 FCFA / mois.</p>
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
function ProductRow({ item, onSave }) {
  const [v, setV] = useState(item);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const edit = (patch) => { setSaved(false); setV(old => ({ ...old, ...patch })); };
  async function save() {
    if (saving || !Number.isInteger(v.price) || v.price < 0) return;
    if (v.photo_url && !/^https:\/\//i.test(v.photo_url)) { window.alert('La photo doit utiliser une URL HTTPS.'); return; }
    setSaving(true);
    try { setSaved(await onSave({ ...v, photo_url: v.photo_url || null })); }
    finally { setSaving(false); }
  }
  return <tr><td><b>{item.name}</b><small className="admin-product-stock">{item.full_available ?? 0} pleine(s) disponible(s)</small></td>
    <td><input aria-label={'Prix ' + item.name} type="number" min="0" value={v.price} onChange={e => edit({ price: Number(e.target.value) })}/></td>
    <td><input aria-label={'Photo ' + item.name} type="url" placeholder="https://…" value={v.photo_url ?? ''} onChange={e => edit({ photo_url: e.target.value })}/></td>
    <td><input aria-label={'Actif ' + item.name} type="checkbox" checked={v.active} onChange={e => edit({ active: e.target.checked })}/></td>
    <td><button disabled={saving} onClick={save}>{saving ? '…' : saved ? 'Enregistré' : 'Enregistrer'}</button></td></tr>;
}
function Catalog() {
  const products = useData('/admin/products');
  const zones = useData('/admin/zones');
  const [act, error] = useAction(() => { products.reload(); zones.reload(); });
  const emptyProduct = { name: '', brand: '', weight_kg: 6, price: 0, description: '', photo_url: '' };
  const [newProduct, setNewProduct] = useState(emptyProduct);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [filter, setFilter] = useState('');
  const filtered = products.data?.filter(p => (p.name + ' ' + (p.brand ?? '')).toLowerCase().includes(filter.toLowerCase()));
  async function synchronize() {
    if (syncing || !window.confirm('Ajouter les références manquantes à stock zéro et désactiver BAAO Energy ? Les prix et stocks existants seront conservés.')) return;
    setSyncing(true); setSyncNotice('');
    try {
      const result = await api('/admin/products/sync', { method: 'POST' });
      setSyncNotice(result.added + ' ajout(s), ' + result.preserved + ' référence(s) conservée(s), ' + result.deactivated + ' BAAO désactivée(s), ' + result.duplicates + ' doublon(s) à vérifier.');
      products.reload();
    } catch (e) { setSyncNotice('Échec de synchronisation : ' + e.message); }
    finally { setSyncing(false); }
  }
  return (
    <>
      {error}
      <section className="card admin-catalog-tools"><h2>Catalogue des 10 marques</h2><p>20 références prévues en 6 kg et 12 kg. Les nouvelles références commencent à zéro en stock ; tarifs indicatifs à valider.</p><button type="button" disabled={syncing} onClick={synchronize}>{syncing ? 'Synchronisation…' : 'Synchroniser le catalogue'}</button>{syncNotice && <p role="status">{syncNotice}</p>}</section>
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
      <div className="card admin-catalog-tools"><h2>Références enregistrées ({products.data?.length ?? 0})</h2><input aria-label="Rechercher un produit" placeholder="Rechercher une marque ou un format" value={filter} onChange={e => setFilter(e.target.value)} />{products.error && <p className="error">{products.error}</p>}</div>
      <Table head={['Produit', 'Prix (FCFA)', 'Photo HTTPS', 'Actif', '']}>
        {filtered?.map((p) => <ProductRow key={p.id} item={p} onSave={(v) => act(`/admin/products/${p.id}`, v, 'PUT')} />)}
      </Table>
      <Table head={['Commune', 'Frais client', 'Part livreur', 'Délai (min)', 'Active', '']}>
        {zones.data?.map((z) => <Row key={z.id} item={z} label={z.commune} fields={['delivery_fee', 'driver_fee', 'delay_minutes']} onSave={(v) => act(`/admin/zones/${z.id}`, v, 'PUT')} />)}
      </Table>
    </>
  );
}

function Subscriptions() {
  const subscriptions=useData('/admin/subscriptions');
  const [account,setAccount]=useState('');
  const [reference,setReference]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const rows=subscriptions.data?.accounts || [];
  const due=rows.reduce((sum,row)=>sum+Number(row.amount),0);
  const received=rows.filter(row=>row.paid).reduce((sum,row)=>sum+Number(row.amount),0);
  async function record(e){
    e.preventDefault();
    if(busy||!confirmed||!account)return;
    setBusy(true);setNotice('');setError('');
    try{
      await api('/admin/subscriptions/'+account+'/record',{method:'POST',body:{period:subscriptions.data.period,reference,confirmed}});
      setNotice('Règlement enregistré.');setAccount('');setReference('');setConfirmed(false);await subscriptions.reload();
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <>
    <section className="card"><h2>Abonnements mensuels · {subscriptions.data?.period || '—'}</h2>
      <p>Livreurs : 700 FCFA / mois · Gérants de dépôt : 1 200 FCFA / mois.</p>
      {subscriptions.data && <p>Attendu : {fcfa(due)} · Enregistré : {fcfa(received)} · Reste : {fcfa(due-received)}</p>}
      {subscriptions.error && <p className="error">{subscriptions.error}</p>}
      <button type="button" className="alt" onClick={subscriptions.reload}>Actualiser</button>
    </section>
    <form className="card" onSubmit={record}><h2>Enregistrer un règlement reçu</h2>
      <label>Abonné<select required value={account} onChange={e=>{setAccount(e.target.value);setConfirmed(false)}}><option value="">Choisir</option>{rows.filter(row=>!row.paid).map(row=><option key={row.id} value={row.id}>{row.full_name} · {fcfa(row.amount)}</option>)}</select></label>
      <label>Référence du règlement ou reçu<input required minLength="3" maxLength="200" value={reference} onChange={e=>{setReference(e.target.value);setConfirmed(false)}}/></label>
      <label><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Je confirme avoir réellement reçu ce règlement.</label>
      <button disabled={busy||!confirmed||!account}>Enregistrer</button>
      {notice && <p role="status">{notice}</p>}{error && <p className="error" role="alert">{error}</p>}
    </form>
    <Table head={['Nom','Profil','Tarif mensuel','État','Référence']}>{rows.map(row=><tr key={row.id}><td>{row.full_name}</td><td>{row.role==='livreur'?'Livreur':'Gérant de dépôt'}</td><td>{fcfa(row.amount)}</td><td>{row.paid?'Réglé':'À régler'}</td><td>{row.reference||'—'}</td></tr>)}</Table>
  </>;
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

function Clients({ role }) {
  const clients = useData('/admin/clients');
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState({ full_name:'', phone:'', password:'', confirmed_control:false });
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [failure,setFailure] = useState('');
  async function createTest(e) {
    e.preventDefault();
    if (busy || !form.confirmed_control) return;
    setBusy(true); setNotice(''); setFailure('');
    try {
      const result = await api('/admin/clients/test',{method:'POST',body:form});
      setNotice(result.activated_existing ? 'Inscription en attente activée. Connectez-vous avec le même téléphone et mot de passe.' : 'Compte client de test créé. Connectez-vous avec le téléphone et le mot de passe choisis.');
      setForm({ full_name:'', phone:'', password:'', confirmed_control:false });
      clients.reload();
    } catch (err) { setFailure(err.message); }
    finally { setBusy(false); }
  }
  const rows = clients.data?.filter((c) => `${c.full_name} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(filter.toLowerCase()));
  return <>
    {ADMINS.includes(role) && <form className="card" onSubmit={createTest}>
      <h2>Créer un client de test sans SMS</h2>
      <p>Réservé aux tests internes. Pour une inscription déjà en attente, saisissez le même numéro et le mot de passe exact. Les comptes déjà vérifiés ne sont pas modifiés.</p>
      <label>Nom et prénom<input required minLength="2" maxLength="150" value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
      <label>Téléphone de test<input type="tel" required pattern="0[0-9]{9}" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
      <label>Mot de passe (8 caractères minimum)<input type="password" required minLength="8" autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
      <label><input type="checkbox" required checked={form.confirmed_control} onChange={e=>setForm({...form,confirmed_control:e.target.checked})}/> Je contrôle ce numéro et je l’utilise uniquement pour les tests.</label>
      <button disabled={busy || !form.confirmed_control}>{busy?'Création…':'Créer ou activer le compte de test'}</button>
      {notice && <p role="status">{notice}</p>}{failure && <p className="error" role="alert">{failure}</p>}
    </form>}
    <h2>Clients</h2>
    <input aria-label="Rechercher un client" placeholder="Rechercher par nom, téléphone ou e-mail" value={filter} onChange={(e) => setFilter(e.target.value)} />
    {clients.error && <p className="error">{clients.error}</p>}
    <Table head={['Nom', 'Téléphone', 'E-mail', 'Inscription', 'Compte']}>
      {rows?.map((c) => <tr key={c.id}><td>{c.full_name}</td><td><a href={`tel:${c.phone}`}>{c.phone}</a></td><td>{c.email || '—'}</td>
        <td>{new Date(c.created_at).toLocaleDateString('fr-FR')}</td><td>{!c.active ? 'Désactivé' : c.verified ? 'Actif' : 'En attente de vérification'}</td></tr>)}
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

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { randomUUID } from 'expo-crypto';
import { api, fcfa, loadToken, setToken, STATUS } from './api';
import { Button, Card, Input, s } from './ui';
import Auth from './Auth';

const PAYMENTS = { especes: 'Espèces', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', wave: 'Wave', moov_money: 'Moov' };

function Home({ logout }) {
  const [data, setData] = useState({ products: [], zones: [], addresses: [], orders: [], paymentMethods: ['especes'] });
  const [cart, setCart] = useState({});
  const [addressId, setAddressId] = useState(null);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [payment, setPayment] = useState('especes');
  const [form, setForm] = useState({ zone_id: null, quartier: '', landmark: '' });
  const [gps, setGps] = useState(null);
  const [key, setKey] = useState(randomUUID);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [products, zones, addresses, orders, payments] = await Promise.all(['/products', '/zones', '/me/addresses', '/me/orders', '/payments/methods'].map((p) => api(p)));
    setData({ products, zones, addresses, orders, paymentMethods: payments.available_methods ?? ['especes'] });
  }, []);
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { Alert.alert('Erreur', e.message); } setBusy(false); };
  useEffect(() => { run(load); }, [load]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') load().catch((e) => Alert.alert('Erreur', e.message)); });
    return () => sub.remove();
  }, [load]);

  const items = Object.entries(cart).filter(([, q]) => q > 0).map(([id, quantity]) => ({ product_id: Number(id), quantity }));
  const address = data.addresses.find((a) => a.id === addressId);
  const total = items.reduce((t, i) => t + i.quantity * (data.products.find((p) => p.id === i.product_id)?.price ?? 0), 0) + (address?.delivery_fee ?? 0);
  const qty = (id, d) => { setCart({ ...cart, [id]: Math.max(0, Math.min(50, (cart[id] ?? 0) + d)) }); setKey(randomUUID()); };

  const locate = () => run(async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) throw new Error('Autorisation de localisation refusée');
    const { coords } = await Location.getCurrentPositionAsync({});
    setGps({ latitude: coords.latitude, longitude: coords.longitude });
  });
  const addAddress = () => run(async () => {
    const a = await api(editingAddressId ? `/me/addresses/${editingAddressId}` : '/me/addresses', {
      method: editingAddressId ? 'PUT' : 'POST', body: { ...form, ...gps },
    });
    setAddressId(a.id); setEditingAddressId(null);
    setForm({ zone_id: null, quartier: '', landmark: '' }); setGps(null); await load();
  });
  const editAddress = (a) => {
    setEditingAddressId(a.id); setForm({ zone_id: a.zone_id, quartier: a.quartier, landmark: a.landmark ?? '' });
    setGps(a.latitude == null ? null : { latitude: a.latitude, longitude: a.longitude });
  };
  const deleteAddress = (a) => Alert.alert('Supprimer cette adresse ?', `${a.commune}, ${a.quartier}`, [
    { text: 'Garder', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => run(async () => {
      await api(`/me/addresses/${a.id}`, { method: 'DELETE' });
      if (addressId === a.id) setAddressId(null);
      if (editingAddressId === a.id) { setEditingAddressId(null); setForm({ zone_id: null, quartier: '', landmark: '' }); setGps(null); }
      await load();
    }) },
  ]);
  const order = () => run(async () => {
    const o = await api('/me/orders', { method: 'POST', body: { address_id: addressId, items, payment_method: payment, idempotency_key: key } });
    setCart({}); setKey(randomUUID()); await load();
    if (payment !== 'especes') {
      const checkout = await api('/payments/initiate', { method: 'POST', body: { order_id: o.id } });
      await Linking.openURL(checkout.checkout_url);
      return;
    }
    Alert.alert('Commande enregistrée', `Code de réception : ${o.delivery_code}`);
  });
  const payOrder = (id) => run(async () => {
    const checkout = await api('/payments/initiate', { method: 'POST', body: { order_id: id } });
    await Linking.openURL(checkout.checkout_url);
  });

  return (
    <>
      {data.products.map((p) => (
        <Card key={p.id} title={p.name}>
          <Text>{fcfa(p.price)} · {p.in_stock ? 'Disponible' : 'En rupture'}</Text>
          <View style={s.row}><Button alt title="−" onPress={() => qty(p.id, -1)} /><Text>{cart[p.id] ?? 0}</Text><Button title="+" disabled={!p.in_stock} onPress={() => qty(p.id, 1)} /></View>
        </Card>
      ))}
      <Card title="Adresse de livraison">
        {data.addresses.map((a) => <View key={a.id} style={s.row}>
          <Button alt={a.id !== addressId} title={`${a.commune}, ${a.quartier}`} onPress={() => setAddressId(a.id)} />
          <Button alt title="Modifier" onPress={() => editAddress(a)} />
          <Button alt title="Supprimer" onPress={() => deleteAddress(a)} />
        </View>)}
        <Text>{editingAddressId ? 'Modifier cette adresse' : 'Nouvelle adresse : choisissez la commune'}</Text>
        <View style={s.row}>{data.zones.map((z) => <Button key={z.id} alt={z.id !== form.zone_id} title={z.commune} onPress={() => setForm({ ...form, zone_id: z.id })} />)}</View>
        <Input placeholder="Quartier" value={form.quartier} onChangeText={(quartier) => setForm({ ...form, quartier })} />
        <Input placeholder="Repère" value={form.landmark} onChangeText={(landmark) => setForm({ ...form, landmark })} />
        <Button alt title={gps ? 'Position GPS ajoutée ✓' : 'Partager ma position'} onPress={locate} />
        <Button title={editingAddressId ? 'Enregistrer les modifications' : 'Enregistrer l’adresse'} disabled={busy || !form.zone_id || form.quartier.length < 2} onPress={addAddress} />
        {editingAddressId && <Button alt title="Annuler la modification" onPress={() => { setEditingAddressId(null); setForm({ zone_id: null, quartier: '', landmark: '' }); setGps(null); }} />}
      </Card>
      <Card title="Paiement">
        <View style={s.row}>{Object.entries(PAYMENTS).map(([k, v]) => <Button key={k} alt={k !== payment} disabled={!data.paymentMethods.includes(k)} title={`${v}${data.paymentMethods.includes(k) ? '' : ' (bientôt)'}`} onPress={() => setPayment(k)} />)}</View>
        <Text style={s.h}>Total : {fcfa(total)}</Text>
        <Button title="Confirmer la commande" disabled={busy || !items.length || !address} onPress={order} />
      </Card>
      <Card title="Mes commandes">
        {data.orders.map((o) => <View key={o.id} style={s.row}>
          <Text>n°{o.id} · {STATUS[o.status]} · {fcfa(o.total)} · Paiement {o.payment_status}{['livree', 'annulee'].includes(o.status) ? '' : ` · code ${o.delivery_code}`}</Text>
          {o.payment_method !== 'especes' && o.payment_status !== 'paye' && !['livree', 'annulee'].includes(o.status) && <Button title="Payer / réessayer" onPress={() => payOrder(o.id)} />}
        </View>)}
        <Button alt title="Actualiser" onPress={() => run(load)} />
      </Card>
      <Button alt title="Déconnexion" onPress={logout} />
    </>
  );
}

export default function App() {
  const [logged, setLogged] = useState(false);
  useEffect(() => { loadToken().then((t) => setLogged(!!t)); }, []);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.screen}>
        <View style={s.header}><Text style={s.title}>GAZ À DOMICILE</Text></View>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          {logged ? <Home logout={async () => { await setToken(null); setLogged(false); }} /> : <Auth onLogin={() => setLogged(true)} />}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

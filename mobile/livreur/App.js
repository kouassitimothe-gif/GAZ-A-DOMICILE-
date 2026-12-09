import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { api, fcfa, loadToken, setToken, STATUS } from './api';
import { Button, Card, Input, s } from './ui';

const showError = (e) => Alert.alert('Erreur', e.message);

function Login({ onLogin }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const submit = async () => {
    try {
      const d = await api('/auth/login', { method: 'POST', body: { phone, password } });
      if (d.user.role !== 'livreur') throw new Error('Compte livreur requis');
      await setToken(d.token); onLogin();
    } catch (e) { showError(e); }
  };
  return (
    <Card title="Connexion livreur">
      <Input placeholder="Téléphone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <Input placeholder="Mot de passe" secureTextEntry value={password} onChangeText={setPassword} />
      <Button title="Se connecter" onPress={submit} />
    </Card>
  );
}

function Mission({ m, act }) {
  const [code, setCode] = useState('');
  const [cash, setCash] = useState('');
  const [empties, setEmpties] = useState('0');
  const [reason, setReason] = useState('');
  const done = ['livree', 'annulee'].includes(m.status);
  const destination = m.latitude != null ? `${m.latitude},${m.longitude}` : `${m.quartier}, ${m.commune}, Abidjan`;
  const cashOk = m.payment_method !== 'especes' || /^\d+$/.test(cash);
  return (
    <Card title={`Commande n°${m.id} · ${STATUS[m.status]}`}>
      <Text>{m.client_name} · {m.items}</Text>
      <Text>{m.commune}, {m.quartier}{m.landmark ? ` (${m.landmark})` : ''}</Text>
      <Text>{m.payment_method === 'especes' ? `À encaisser : ${fcfa(m.total)}` : `Paiement mobile : ${m.payment_status}`}</Text>
      {!!m.instructions && <Text>Note : {m.instructions}</Text>}
      {!done && <View style={s.row}>
        <Button alt title="Appeler" onPress={() => Linking.openURL(`tel:${m.client_phone}`)} />
        <Button alt title="Itinéraire" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`)} />
      </View>}
      {m.status === 'livreur_affecte' && <>
        <Button title="Démarrer la livraison" onPress={() => act(`/driver/missions/${m.id}/start`)} />
        <Button alt title="Refuser" onPress={() => act(`/driver/missions/${m.id}/refuse`)} />
      </>}
      {m.status === 'en_livraison' && <>
        <Text>Sécurité : bouteille droite et arrimée, robinet fermé, aucune flamme à proximité.</Text>
        <Input placeholder="Code de réception du client" keyboardType="number-pad" value={code} onChangeText={setCode} />
        {m.payment_method === 'especes' && <Input placeholder="Montant encaissé" keyboardType="number-pad" value={cash} onChangeText={setCash} />}
        <Text>Bouteilles vides récupérées</Text>
        <Input keyboardType="number-pad" value={empties} onChangeText={setEmpties} />
        <Button title="Confirmer la livraison" disabled={code.length !== 4 || !cashOk} onPress={() => act(`/driver/missions/${m.id}/deliver`, {
          code, empties_returned: Number(empties) || 0, ...(m.payment_method === 'especes' && { cash_collected: Number(cash) }) })} />
        <Input placeholder="Motif d’échec ou d’incident" value={reason} onChangeText={setReason} />
        <Button alt title="Signaler un incident" disabled={reason.length < 3} onPress={() => act('/driver/incidents', { order_id: m.id, kind: 'livraison', description: reason })} />
        <Button alt title="Déclarer l’échec" disabled={reason.length < 3} onPress={() => act(`/driver/missions/${m.id}/fail`, { reason })} />
      </>}
    </Card>
  );
}

function Home({ logout }) {
  const [missions, setMissions] = useState([]);
  const [available, setAvailable] = useState(false);
  const load = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([api('/driver/profile'), api('/driver/missions')]);
      setAvailable(p.available); setMissions(m);
    } catch (e) { showError(e); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  const act = async (path, body, method = 'POST') => {
    try { await api(path, { method, body }); Alert.alert('Enregistré'); await load(); } catch (e) { showError(e); }
  };
  return (
    <>
      <Card title={available ? 'Disponible' : 'Indisponible'}>
        <Switch value={available} onValueChange={(v) => act('/driver/availability', { available: v }, 'PUT')} />
      </Card>
      {missions.map((m) => <Mission key={m.id} m={m} act={act} />)}
      <Button alt title="Actualiser" onPress={load} />
      <Button alt title="Déconnexion" onPress={logout} />
    </>
  );
}

export default function App() {
  const [logged, setLogged] = useState(false);
  useEffect(() => {
    loadToken().then(async (t) => {
      if (!t) return;
      try {
        const u = await api('/auth/me');
        if (u.role !== 'livreur') throw new Error('Compte incompatible');
        setLogged(true);
      } catch { await setToken(null); setLogged(false); }
    }).catch(() => setLogged(false));
  }, []);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.screen}>
        <View style={s.header}><Text style={s.title}>GAZ · Livreur</Text></View>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          {logged ? <Home logout={async () => { await setToken(null); setLogged(false); }} /> : <Login onLogin={() => setLogged(true)} />}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

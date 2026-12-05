import React, { useState } from 'react';
import { Text } from 'react-native';
import { api, setToken } from './api';
import { Button, Card, Input } from './ui';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ full_name: '', phone: '', password: '', code: '' });
  const [error, setError] = useState('');
  const bind = (k) => ({ value: f[k], onChangeText: (v) => setF({ ...f, [k]: v }) });
  async function submit() {
    setError('');
    try {
      if (mode === 'register') {
        await api('/auth/register', { method: 'POST', body: { full_name: f.full_name, phone: f.phone, password: f.password } });
        return setMode('verify');
      }
      const d = mode === 'verify'
        ? await api('/auth/verify', { method: 'POST', body: { phone: f.phone, code: f.code } })
        : await api('/auth/login', { method: 'POST', body: { phone: f.phone, password: f.password } });
      if (d.user.role !== 'client') throw new Error('Utilisez un compte client');
      await setToken(d.token); onLogin();
    } catch (e) { setError(e.message); }
  }
  return (
    <Card title={mode === 'login' ? 'Connexion' : mode === 'register' ? 'Créer un compte' : 'Code reçu par SMS'}>
      {mode === 'register' && <Input placeholder="Nom et prénom" {...bind('full_name')} />}
      {mode !== 'verify' && <><Input placeholder="Téléphone" keyboardType="phone-pad" {...bind('phone')} />
        <Input placeholder="Mot de passe (8 caractères min.)" secureTextEntry {...bind('password')} /></>}
      {mode === 'verify' && <Input placeholder="Code à 6 chiffres" keyboardType="number-pad" {...bind('code')} />}
      {!!error && <Text style={{ color: '#d7261e' }}>{error}</Text>}
      <Button title="Valider" onPress={submit} />
      <Button alt title={mode === 'login' ? 'Créer un compte' : 'Se connecter'} onPress={() => setMode(mode === 'login' ? 'register' : 'login')} />
    </Card>
  );
}

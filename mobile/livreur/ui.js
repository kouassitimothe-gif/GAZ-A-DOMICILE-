import React from 'react';
import { Pressable, Text, TextInput, View, StyleSheet } from 'react-native';

export const C = { bleu: '#0b3d91', rouge: '#d7261e', fond: '#f4f6fb' };
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.fond },
  header: { backgroundColor: C.bleu, padding: 16, borderBottomWidth: 4, borderBottomColor: C.rouge },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  body: { padding: 16, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, gap: 8 },
  h: { fontSize: 17, fontWeight: '700', color: C.bleu },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#c8cfdd', borderRadius: 8, padding: 12 },
  btn: { backgroundColor: C.rouge, borderRadius: 8, padding: 14, alignItems: 'center' },
  alt: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.bleu },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
});
export const Button = ({ title, onPress, alt, disabled }) => (
  <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.btn, alt && s.alt, disabled && { opacity: 0.5 }]}>
    <Text style={{ color: alt ? C.bleu : '#fff', fontWeight: '700' }}>{title}</Text>
  </Pressable>
);
export const Input = (props) => <TextInput style={s.input} placeholderTextColor="#778" {...props} />;
export const Card = ({ title, children }) => <View style={s.card}>{title && <Text style={s.h}>{title}</Text>}{children}</View>;

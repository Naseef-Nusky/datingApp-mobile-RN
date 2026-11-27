import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import type { AppStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<AppStackParamList, 'ComposeEmail'>;

export function ComposeEmailScreen({ route, navigation }: Props) {
  const [receiverId, setReceiverId] = useState(route.params?.receiverId || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [toName, setToName] = useState(route.params?.name || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!receiverId) return;
    api
      .get(`/api/profiles/${receiverId}`)
      .then((res) => setToName(res.data?.firstName || toName))
      .catch(() => {});
  }, [receiverId]);

  const send = async () => {
    if (!receiverId || !body.trim()) {
      Alert.alert('Missing fields', 'Receiver and message are required');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/messages/send-email', {
        receiverId,
        subject: subject.trim() || 'Hello',
        content: body.trim(),
      });
      Alert.alert('Sent', 'Email sent');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Send failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.root} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Compose email</Text>
      <Text style={styles.meta}>To: {toName || receiverId || '—'}</Text>
      <TextInput
        style={styles.input}
        placeholder="Receiver user id"
        placeholderTextColor={colors.muted}
        value={receiverId}
        onChangeText={setReceiverId}
        autoCapitalize="none"
      />
      <TextInput
        style={styles.input}
        placeholder="Subject"
        placeholderTextColor={colors.muted}
        value={subject}
        onChangeText={setSubject}
      />
      <TextInput
        style={[styles.input, styles.body]}
        placeholder="Message"
        placeholderTextColor={colors.muted}
        value={body}
        onChangeText={setBody}
        multiline
      />
      <Pressable style={styles.button} onPress={send} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send email</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, backgroundColor: colors.bg, flexGrow: 1 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 8 },
  meta: { color: colors.muted, marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#fff',
    color: colors.text,
  },
  body: { minHeight: 140, textAlignVertical: 'top' },
  button: {
    backgroundColor: colors.brand,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonText: { color: '#fff', fontWeight: '700' },
});

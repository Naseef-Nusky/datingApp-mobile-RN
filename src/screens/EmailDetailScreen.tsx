import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Pressable,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api } from '../api/client';
import { BrandButton } from '../components/BrandButton';
import { colors, radii, spacing } from '../theme';
import type { AppStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';

type Props = NativeStackScreenProps<AppStackParamList, 'EmailDetail'>;

export function EmailDetailScreen({ route, navigation }: Props) {
  const { emailId } = route.params;
  const { user } = useAuth();
  const [email, setEmail] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/api/messages/emails/${emailId}`);
        setEmail(data);
        if (data?.id && String(data.receiver) === String(user?.id) && !data.isRead) {
          await api.put(`/api/messages/emails/${emailId}/read`).catch(() => {});
        }
      } catch (e: any) {
        Alert.alert('Email', e?.response?.data?.message || 'Failed to load email');
      } finally {
        setLoading(false);
      }
    })();
  }, [emailId, user?.id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (!email) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Email not found</Text>
      </View>
    );
  }

  const fromName =
    email.senderData?.profile?.firstName ||
    email.senderData?.email?.split('@')[0] ||
    'Member';
  const otherId =
    String(email.sender) === String(user?.id) ? email.receiver : email.sender;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.subject}>{email.subject || 'No subject'}</Text>
      <Text style={styles.meta}>From: {fromName}</Text>
      <Text style={styles.meta}>
        {email.createdAt ? new Date(email.createdAt).toLocaleString() : ''}
      </Text>
      <View style={styles.bodyBox}>
        <Text style={styles.body}>{email.content || email.message || ''}</Text>
      </View>

      <BrandButton
        title="Reply"
        icon="reply"
        onPress={() =>
          navigation.navigate('ComposeEmail', {
            receiverId: String(otherId),
            name: fromName,
          })
        }
      />
      <BrandButton
        title="Open chat"
        icon="comments"
        variant="secondary"
        style={{ marginTop: 10 }}
        onPress={() =>
          navigation.navigate('Chat', {
            userId: String(otherId),
            name: fromName,
          })
        }
      />
      <Pressable
        style={styles.delete}
        onPress={() =>
          Alert.alert('Delete email', 'Remove this email?', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: async () => {
                try {
                  await api.delete(`/api/messages/emails/${emailId}`);
                  navigation.goBack();
                } catch (e: any) {
                  Alert.alert('Error', e?.response?.data?.message || 'Delete failed');
                }
              },
            },
          ])
        }
      >
        <Text style={styles.deleteText}>Delete</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.screen, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  subject: { fontSize: 22, fontWeight: '800', color: colors.text },
  meta: { color: colors.muted, marginTop: 6, fontSize: 13 },
  bodyBox: {
    marginTop: 16,
    marginBottom: 20,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted },
  delete: { marginTop: 18, alignItems: 'center', padding: 12 },
  deleteText: { color: colors.danger, fontWeight: '700' },
});

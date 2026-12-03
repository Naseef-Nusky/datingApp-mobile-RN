import { useEffect, useLayoutEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from '../components/AppIcon';
import { RegistrationWizard } from '../components/RegistrationWizard';
import type { Profile } from '../types';
import { colors } from '../theme';

export function CompleteProfileScreen() {
  const { refreshMe, logout, user } = useAuth();
  const navigation = useNavigation<any>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const forced = user?.registrationComplete === false;

  const handleHeaderBack = () => {
    if (!forced && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    Alert.alert('Leave registration?', 'You can finish your profile later after signing in again.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => logout(),
      },
    ]);
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Complete profile',
      headerBackVisible: false,
      headerLeft: () => (
        <Pressable
          onPress={handleHeaderBack}
          hitSlop={10}
          style={{ paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <AppIcon name="chevron-left" size={22} color={colors.brand} />
          <Text style={{ color: colors.brand, fontWeight: '600', fontSize: 16 }}>Back</Text>
        </Pressable>
      ),
    });
  }, [navigation, forced]);

  useEffect(() => {
    api
      .get('/api/profiles/me')
      .then((res) => setProfile(res.data || null))
      .catch((err) => {
        if (err?.response?.status === 404) {
          setProfile(null);
          return;
        }
        setError(err?.response?.data?.message || 'Failed to load profile');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleComplete = async () => {
    await refreshMe();
    navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Pressable onPress={() => navigation.navigate('MainTabs')}>
          <Text style={styles.link}>Go to Discover</Text>
        </Pressable>
        <Pressable onPress={logout} style={{ marginTop: 12 }}>
          <Text style={styles.linkMuted}>Sign out</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <RegistrationWizard
      completeProfileOnly
      initialProfile={profile}
      onComplete={handleComplete}
      onBackFromStart={handleHeaderBack}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    padding: 20,
  },
  error: { color: colors.danger, marginBottom: 12, textAlign: 'center' },
  link: { color: colors.brand, fontWeight: '700' },
  linkMuted: { color: colors.muted, fontWeight: '600' },
});

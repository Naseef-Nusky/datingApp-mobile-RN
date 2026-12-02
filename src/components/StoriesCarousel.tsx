import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AppIcon } from './AppIcon';
import { AddStoryModal } from './AddStoryModal';
import { StoryViewer } from './StoryViewer';
import { brandGradient, colors } from '../theme';
import { photoUrl, type Profile, type Story, type StoryGroup } from '../types';

const SIZE = 60;

function firstPhoto(photos?: Array<string | { url?: string }> | null) {
  const p = Array.isArray(photos) ? photos[0] : null;
  return (typeof p === 'string' ? p : p?.url) || null;
}

function groupStories(rows: Story[], myId?: string): StoryGroup[] {
  const map = new Map<string, StoryGroup>();
  for (const s of rows) {
    const uid = String(s.userId || s.user?.id || '');
    if (!uid) continue;
    let g = map.get(uid);
    if (!g) {
      g = {
        userId: uid,
        name: s.user?.profile?.firstName || s.user?.email?.split('@')[0] || 'User',
        avatar: firstPhoto(s.user?.profile?.photos),
        isViewed: true,
        stories: [],
      };
      map.set(uid, g);
    }
    g.stories.push(s);
    const seen =
      Array.isArray(s.views) &&
      s.views.some((v) => String(typeof v === 'object' ? v?.userId : v) === String(myId));
    if (!seen) g.isViewed = false;
  }
  return Array.from(map.values());
}

/** Port of Cap StoriesCarousel — GET /api/stories grouped by user, with “Your story / Add”. */
export function StoriesCarousel() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [me, setMe] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [viewing, setViewing] = useState<StoryGroup | null>(null);

  const load = useCallback(async () => {
    try {
      const [storiesRes, meRes] = await Promise.allSettled([api.get('/api/stories'), api.get('/api/profiles/me')]);
      if (meRes.status === 'fulfilled' && meRes.value.data) setMe(meRes.value.data);
      if (storiesRes.status === 'fulfilled' && Array.isArray(storiesRes.value.data)) {
        setGroups(groupStories(storiesRes.value.data, user?.id));
      } else {
        setGroups([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const myId = user?.id ? String(user.id) : '';
  const mine = groups.find((g) => g.userId === myId) || null;
  const others = groups.filter((g) => g.userId !== myId).slice(0, 10);
  const myAvatar = photoUrl(me);
  const myInitial = (me?.firstName?.[0] || user?.email?.[0] || 'U').toUpperCase();

  // Keep the open viewer in sync after a delete without refetching mid-view.
  const handleDeleted = (storyId: string) => {
    setGroups((prev) =>
      prev
        .map((g) => ({ ...g, stories: g.stories.filter((s) => String(s.id) !== storyId) }))
        .filter((g) => g.stories.length > 0)
    );
  };

  const renderAvatar = (uri: string | null, initial: string) =>
    uri ? (
      <Image source={{ uri }} style={styles.avatarImg} contentFit="cover" />
    ) : (
      <View style={[styles.avatarImg, styles.avatarFallback]}>
        <Text style={styles.avatarInitial}>{initial}</Text>
      </View>
    );

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {/* Your story / Add */}
        <View style={styles.item}>
          <Pressable
            onPress={() => (mine ? setViewing(mine) : setShowAdd(true))}
            accessibilityLabel={mine ? 'View your story' : 'Add story'}
          >
            {mine ? (
              <LinearGradient {...brandGradient} style={styles.ring}>
                <View style={styles.ringInner}>{renderAvatar(myAvatar, myInitial)}</View>
              </LinearGradient>
            ) : (
              <View style={[styles.ring, styles.ringIdle]}>
                <View style={styles.ringInner}>{renderAvatar(myAvatar, myInitial)}</View>
              </View>
            )}
          </Pressable>
          <Pressable style={styles.plus} onPress={() => setShowAdd(true)} hitSlop={6} accessibilityLabel="Add story">
            <AppIcon name="plus" size={10} color={colors.white} />
          </Pressable>
          <Text style={styles.label} numberOfLines={1}>
            Your story
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.brand} style={{ marginLeft: 12 }} />
        ) : (
          others.map((g) => (
            <Pressable key={g.userId} style={styles.item} onPress={() => setViewing(g)}>
              {g.isViewed ? (
                <View style={[styles.ring, styles.ringIdle]}>
                  <View style={styles.ringInner}>{renderAvatar(g.avatar, (g.name[0] || 'U').toUpperCase())}</View>
                </View>
              ) : (
                <LinearGradient {...brandGradient} style={styles.ring}>
                  <View style={styles.ringInner}>{renderAvatar(g.avatar, (g.name[0] || 'U').toUpperCase())}</View>
                </LinearGradient>
              )}
              <Text style={styles.label} numberOfLines={1}>
                {g.name}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>

      <AddStoryModal visible={showAdd} onClose={() => setShowAdd(false)} onStoryAdded={() => load()} />
      <StoryViewer
        visible={!!viewing}
        group={viewing}
        onClose={() => {
          setViewing(null);
          load();
        }}
        onDeleted={handleDeleted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: { paddingHorizontal: 12, paddingVertical: 10, gap: 14, alignItems: 'flex-start' },
  item: { width: SIZE + 8, alignItems: 'center' },
  ring: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, padding: 2.5, alignItems: 'center', justifyContent: 'center' },
  ringIdle: { backgroundColor: colors.border },
  ringInner: {
    width: '100%',
    height: '100%',
    borderRadius: SIZE / 2,
    backgroundColor: colors.card,
    padding: 2,
  },
  avatarImg: { width: '100%', height: '100%', borderRadius: SIZE / 2, backgroundColor: colors.brandSoft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: colors.brand, fontWeight: '800', fontSize: 18 },
  plus: {
    position: 'absolute',
    top: SIZE - 20,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.brand,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { marginTop: 4, fontSize: 11, fontWeight: '600', color: colors.text, maxWidth: SIZE + 8 },
});

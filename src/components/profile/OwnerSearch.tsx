import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Card, Icon, SearchField, Tappable, Text } from '@/components/ui';
import { searchOwnersByHandle, type OwnerHit } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * Pet Sitters find an Owner by username (« @Julie41 », founder's request of 04/12/2026): their public page shows
 * the photo and the pets' public profiles, never an address or a contact. Members only (real accounts).
 */
export function OwnerSearch() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ q: string; hits: OwnerHit[] }>();
  const q = query.replace(/^@/, '').trim();
  useEffect(() => {
    if (q.length < 2 || !isSupabaseConfigured) return;
    let alive = true;
    const t = setTimeout(() => {
      searchOwnersByHandle(q).then((hits) => alive && setResult({ q, hits }));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);
  const hits = result && result.q === q ? result.hits : undefined;
  return (
    <View style={styles.wrap}>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Chercher un propriétaire @…"
        autoCapitalize="none"
        autoCorrect={false}
        variant="card"
        testID="owner-search"
      />
      {q.length >= 2 && hits ? (
        <Card padded={false} style={styles.list} testID="owner-search-results">
          {hits.length === 0 ? (
            <Text variant="callout" color="textMuted" style={styles.empty}>
              Aucun propriétaire avec ce nom d’utilisateur.
            </Text>
          ) : (
            hits.map((h) => (
              <Tappable
                key={h.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/owner/[id]', params: { id: h.id } } as unknown as Href)}
                style={styles.row}
                testID={`owner-hit-${h.handle}`}>
                {h.avatarUrl ? (
                  <Image source={{ uri: h.avatarUrl }} style={styles.avatar} contentFit="cover" />
                ) : (
                  <View style={[styles.avatar, styles.avatarEmpty]}>
                    <Icon name="user" size={18} color="textMuted" />
                  </View>
                )}
                <View style={styles.flex}>
                  <Text variant="bodyStrong" color="primary" raw>
                    @{h.handle}
                  </Text>
                  <View style={styles.meta}>
                    <Icon name="mci:paw" size={12} color="textMuted" />
                    <Text variant="caption" color="textMuted" raw>
                      {String(h.pets)}
                    </Text>
                  </View>
                </View>
                <Icon name="chevron-right" size={18} color="textSubtle" />
              </Tappable>
            ))
          )}
        </Card>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.sm },
  list: { overflow: 'hidden' },
  empty: { padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  avatar: { width: 40, height: 40, borderRadius: radius.pill },
  avatarEmpty: { backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
}));

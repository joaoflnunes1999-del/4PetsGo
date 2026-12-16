import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { OwnerNearbyFeed } from '@/components/feed/OwnerNearbyFeed';
import { StoryRow } from '@/components/feed/StoryRow';
import { useNearbyFeed } from '@/components/feed/useNearbyFeed';
import { HomeAdBanner } from '@/components/home/HomeAdBanner';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { openFromPress } from '@/components/motion/ExpandHost';
import { Rating } from '@/components/sitters/Rating';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { ProBadge } from '@/components/pro/ProBadge';
import { isProActive } from '@/features/pro/pro';
import { likeKey, timeAgo, unseenLikes } from '@/features/likes/likes';
import { localIdOf } from '@/store/likes';
import { AnimatedIcon, Button, Card, Icon, IconButton, Screen, SearchField, Sheet, Tappable, Text, type IconName } from '@/components/ui';
import type { ServiceType } from '@/domain/types';
import { turnOf } from '@/features/booking/negotiation';
import { getCity, sitterPlaceName } from '@/features/sitters/cities';
import { distanceKm, formatDistance } from '@/features/sitters/geo';
import { searchSittersByHandle } from '@/features/sitters/handleSearch';
import { gridColumns } from '@/features/layout/breakpoints';
import { prefetchImages } from '@/lib/prefetch';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { allSitters, findSitter, useAppStore } from '@/store/useAppStore';
import { useSearchStore } from '@/store/useSearchStore';
import { colors, gradients, radius, shadow, spacing } from '@/theme';
import { refreshAll } from '@/store/accountSync';
import { toggleFavorite } from '@/store/favorites';
import { useT } from '@/i18n';

/** Shortcuts to the three services (founder's mock-up of 30/11/2026). */
const SERVICES: { type: ServiceType; label: string; icon: IconName }[] = [
  { type: 'boarding', label: 'Garde\nà domicile', icon: 'home' },
  { type: 'homeVisits', label: 'Visite\nà domicile', icon: 'mci:paw-outline' },
  { type: 'dogWalking', label: 'Promenade', icon: 'calendar' },
];

const NEARBY_COUNT = 3;

/** Home tab ("Accueil"), reproduced from the founder's mock-up of 30/11/2026. */
export default function HomeTab() {
  const t = useT();
  const columns = gridColumns(useBreakpoint());
  const feed = useNearbyFeed();
  const owner = useAppStore((s) => s.owner);
  const mySitter = useAppStore((s) => s.mySitter);
  const remoteSitters = useAppStore((s) => s.remoteSitters);
  const requests = useAppStore((s) => s.requests);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  const [query, setQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const sitters = useMemo(() => allSitters(mySitter, remoteSitters), [mySitter, remoteSitters]);
  const results = useMemo(() => searchSittersByHandle(sitters, query), [sitters, query]);
  const city = owner ? getCity(owner.cityId) : undefined;
  const nearby = useMemo(() => {
    if (!city) return [];
    return sitters
      .filter((s) => getCity(s.cityId).country === city.country && s.id !== mySitter?.id)
      .map((s) => ({
        sitter: s,
        km: distanceKm({ lat: city.lat, lng: city.lng }, s.location),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, NEARBY_COUNT);
  }, [sitters, city, mySitter]);
  // UX law 9: the profiles one is likely to open already have their photo in the cache.
  useEffect(() => prefetchImages([...nearby.map((n) => n.sitter.photoUri), ...results.slice(0, 6).map((s) => s.photoUri)]), [nearby, results]);

  // Notifications: offers waiting for the owner's answer.
  const notifications = requests.flatMap((r) =>
    r.status === 'open'
      ? r.threads
          .filter((t) => turnOf(t) === 'owner')
          .map((t) => ({
            id: `${r.id}-${t.sitterId}`,
            requestId: r.id,
            name: findSitter(t.sitterId, mySitter)?.firstName ?? 'Un Pet Sitter',
          }))
      : [],
  );

  // Likes on my pets' photos: who and how long ago (founder's request, 02/12/2026).
  const likes = useAppStore((st) => st.likeActivity) ?? [];
  const likesSeenAt = useAppStore((st) => st.likesSeenAt);
  // Invitations to book again from a Pet Sitter (4PetsGo Pro « Mes clients »); read once opened.
  const invites = useAppStore((st) => st.ownerInvites) ?? [];
  const dismissed = useAppStore((st) => st.dismissedAlerts) ?? [];
  const newInvites = invites.filter((i) => !dismissed.includes(`invite:${i.id}`)).length;
  const newLikes = unseenLikes(likes, likesSeenAt).length + newInvites;

  const openService = (service: ServiceType) => {
    useSearchStore.getState().set({ service });
    router.push('/search');
  };

  return (
    <Screen
      background={colors.homeBackground}
      backgroundGradient={gradients.home}
      wide
      onRefresh={async () => {
        feed.reload();
        await refreshAll();
      }}>
      <View style={styles.topRow}>
        {/* The logo top left, the house then « 4PetsGo », like TikTok's header (founder's request of 16/12/2026). */}
        {/* The logo's own colours (cream house and « Go », forest « 4Pets », gold spark), on the mint of its tile. */}
        <View style={styles.flex}>
          <LinearGradient colors={gradients.logoGround} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logoPill} testID="home-logo">
            <Image source={require('@/assets/images/logo-header.png')} style={styles.logo} contentFit="contain" accessibilityRole="image" accessibilityLabel="4PetsGo" />
          </LinearGradient>
        </View>
        {/* Messages, then notifications (founder's order, 01/12/2026); the favourites heart left the bar on 08/12/2026, « Mes favoris » is in Réglages. */}
        <View style={styles.actions}>
          <IconButton icon="message-circle" accessibilityLabel="Messages" onPress={() => router.push('/messages')} testID="home-messages" />
          <IconButton
            icon="bell"
            accessibilityLabel={notifications.length + newLikes ? `Notifications, ${notifications.length + newLikes} à traiter` : 'Notifications'}
            onPress={() => setNotifOpen(true)}
            dot={notifications.length + newLikes > 0}
            testID="home-notifications"
          />
        </View>
      </View>

      {/* Stories of 24 h (07/12/2026): « Ma story », then the pets near me with a live story. */}
      <StoryRow posts={feed.posts} pets={feed.pets} />

      <View style={styles.titleRow}>
        <View style={styles.title}>
          {/* Founder's wording, including the waving hand: the one emoji allowed in the interface. */}
          <Text variant="body" color="textMuted">
            Bonjour {owner?.firstName ?? ''} 👋
          </Text>
          <Text variant="displayL" accessibilityRole="header">
            Prêt pour une nouvelle aventure{' '}?
          </Text>
        </View>
        <Icon name="mci:paw" size={56} color={colors.homeBannerAccent} />
      </View>

      <View style={styles.search}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher un pet sitter…"
          accessibilityLabel="Rechercher un Pet Sitter par nom d’utilisateur"
          testID="home-search"
          variant="card"
        />
        {query.trim() ? (
          <Card padded={false} style={styles.results} testID="home-search-results">
            {results.length === 0 ? (
              <Text variant="callout" color="textMuted" style={styles.noResult}>
                Aucun Pet Sitter avec ce nom d’utilisateur.
              </Text>
            ) : (
              results.map((s, i) => (
                <Tappable
                  key={s.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.firstName}, @${s.handle}`}
                  onPress={(e) =>
                    openFromPress(e, () =>
                      router.push({
                        pathname: '/sitter/[id]',
                        params: { id: s.id },
                      }),
                    )
                  }
                  style={[styles.result, i > 0 ? styles.resultDivider : null]}
                  testID={`home-result-${s.id}`}>
                  <SitterAvatar sitter={s} size={40} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">@{s.handle}</Text>
                    <Text variant="caption" color="textMuted">
                      {s.firstName} · {sitterPlaceName(s)}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={18} color="textSubtle" />
                </Tappable>
              ))
            )}
          </Card>
        ) : null}
      </View>

      <View style={styles.services}>
        {SERVICES.map((s) => (
          <Tappable
            key={s.type}
            accessibilityRole="button"
            accessibilityLabel={t(s.label).replace('\n', ' ')}
            onPress={() => openService(s.type)}
            style={styles.serviceTile}
            testID={`home-service-${s.type}`}>
            <Icon name={s.icon} size={28} />
            <Text variant="label" align="center">
              {s.label}
            </Text>
          </Tappable>
        ))}
      </View>

      {/* Advertising carousel: Owner Club and advice (founder's request, 03/12/2026). */}
      <HomeAdBanner />

      <View style={styles.sectionRow}>
        <Text variant="title" style={styles.flex}>
          Nos pet sitters près de chez vous
        </Text>
        <Tappable accessibilityRole="link" onPress={() => router.push('/search')} style={styles.seeAll} testID="home-see-all">
          <Text variant="callout" color="textMuted">
            Voir tout
          </Text>
          <Icon name="chevron-right" size={16} color="textMuted" />
        </Tappable>
      </View>
      <View style={[styles.nearby, columns > 1 ? styles.nearbyGrid : null]}>
        {nearby.map(({ sitter, km }) => {
          const fav = favorites.includes(sitter.id);
          return (
            <View key={sitter.id} style={columns > 1 ? [styles.gridCell, { width: `${100 / columns}%` }] : null}>
            <Card style={styles.sitterCard} testID={`home-sitter-${sitter.id}`}>
              {/* Two separate touch areas (no button inside a button): the profile, and the favourite heart. */}
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Profil de ${sitter.firstName}`}
                onPress={(e) =>
                  openFromPress(e, () =>
                    router.push({
                      pathname: '/sitter/[id]',
                      params: { id: sitter.id },
                    }),
                  )
                }
                style={styles.sitterMain}>
                <SitterAvatar sitter={sitter} size={72} />
                <View style={styles.flex}>
                  {/* 4PetsGo Pro: the Pro logo next to the name (founder's request, 11/12/2026). */}
                  <View style={styles.nameRow}>
                    <Text variant="displayS" numberOfLines={1} style={styles.nameText}>
                      {sitter.firstName}
                    </Text>
                    {isProActive(sitter.proUntil) ? <ProBadge testID={`home-pro-${sitter.id}`} /> : null}
                  </View>
                  <Rating sitter={sitter} />
                  <View style={styles.place}>
                    <Icon name="map-pin" size={14} color="textMuted" />
                    <Text variant="caption" color="textMuted">
                      {sitterPlaceName(sitter)} · {formatDistance(km)}
                    </Text>
                  </View>
                </View>
              </Tappable>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={fav ? `Retirer ${sitter.firstName} des favoris` : `Ajouter ${sitter.firstName} aux favoris`}
                accessibilityState={{ selected: fav }}
                onPress={() => toggleFavorite(sitter.id)}
                style={styles.heart}
                testID={`favorite-${sitter.id}`}>
                <AnimatedIcon name={fav ? 'mci:heart' : 'mci:heart-outline'} size={24} color={colors.favorite} />
              </Tappable>
            </Card>
            </View>
          );
        })}
      </View>

      {/* The photos of the pets within 30 km and of one's own pets (founder's decision of 07/12/2026). */}
      <OwnerNearbyFeed feed={feed} />

      <Sheet
        visible={notifOpen}
        onClose={() => {
          setNotifOpen(false);
          useAppStore.getState().markLikesSeen();
        }}
        title="Notifications">
        {invites.map((i) => (
          <Tappable
            key={i.id}
            accessibilityRole="button"
            onPress={() => {
              setNotifOpen(false);
              useAppStore.getState().dismissAlert(`invite:${i.id}`);
              router.push({ pathname: '/sitter/[id]', params: { id: i.sitterId } });
            }}
            style={styles.notif}
            testID={`invite-${i.handle}`}>
            <Icon name="calendar" size={20} color={dismissed.includes(`invite:${i.id}`) ? 'textSubtle' : 'primary'} />
            <View style={styles.flex}>
              <Text variant="callout">{`@${i.handle} vous propose une nouvelle garde`}</Text>
              <Text variant="caption" color="textMuted">
                {timeAgo(i.createdAt)}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="textSubtle" />
          </Tappable>
        ))}
        {notifications.length === 0 && likes.length === 0 && invites.length === 0 ? (
          <Text variant="callout" color="textMuted" align="center">
            Rien de nouveau pour le moment.
          </Text>
        ) : (
          notifications.map((n) => (
            <Tappable
              key={n.id}
              accessibilityRole="button"
              onPress={() => {
                setNotifOpen(false);
                router.push({
                  pathname: '/request/[id]',
                  params: { id: n.requestId },
                });
              }}
              style={styles.notif}>
              <Icon name="message-circle" size={20} color="primary" />
              <Text variant="callout" style={styles.flex}>
                {n.name} attend votre réponse sur votre demande.
              </Text>
              <Icon name="chevron-right" size={18} color="textSubtle" />
            </Tappable>
          ))
        )}
        {likes.slice(0, 20).map((l) => (
          <Tappable
            key={likeKey(l)}
            accessibilityRole="button"
            onPress={() => {
              setNotifOpen(false);
              useAppStore.getState().markLikesSeen();
              router.push({ pathname: '/pet/[id]', params: { id: localIdOf(l.petId) } });
            }}
            style={styles.notif}
            testID={`like-activity-${likeKey(l)}`}>
            <Icon name="mci:heart" size={20} color={likesSeenAt && l.createdAt <= likesSeenAt ? 'textSubtle' : 'danger'} />
            <View style={styles.flex}>
              <Text variant="callout">{`${l.handle ? `@${l.handle}` : l.firstName} a aimé une photo de ${l.petName}`}</Text>
              <Text variant="caption" color="textMuted">
                {timeAgo(l.createdAt)}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="textSubtle" />
          </Tappable>
        ))}
        <Button
          label="Fermer"
          variant="ghost"
          onPress={() => {
            setNotifOpen(false);
            useAppStore.getState().markLikesSeen();
          }}
          testID="notifications-close"
        />
      </Sheet>
    </Screen>
  );
}

const LOGO_HEIGHT = 30;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  // The header logo: 971 × 240 (house, then the wordmark), in a mint capsule.
  logoPill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
  logo: { height: LOGO_HEIGHT, width: (LOGO_HEIGHT * 971) / 240 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: -spacing.sm,
  },
  title: { flex: 1, gap: spacing.xxs },
  search: { gap: spacing.sm },
  results: { overflow: 'hidden' },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  resultDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  noResult: { padding: spacing.lg },
  services: { flexDirection: 'row', gap: spacing.md },
  serviceTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 104,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  banner: {
    flexDirection: 'row',
    minHeight: 148,
    borderRadius: radius.lg,
    backgroundColor: colors.homeBanner,
    overflow: 'hidden',
    ...shadow.card,
  },
  bannerText: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: spacing.lg,
    paddingVertical: spacing.lg,
    zIndex: 1,
  },
  bannerTitle: { maxWidth: 180 },
  bannerImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '62%',
    // Web app on a wide window: the photo keeps its framing instead of zooming in.
    maxWidth: 460,
  },
  bannerHeart: {
    position: 'absolute',
    left: '48%',
    bottom: spacing.md,
    opacity: 0.85,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: -spacing.sm,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  nearby: { gap: spacing.md },
  // Web app on a tablet or computer: the nearby Pet Sitters side by side.
  // Same width for every card (one after another from the left), even when the last row is not full.
  nearbyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 0, rowGap: spacing.md, marginHorizontal: -spacing.sm },
  gridCell: { paddingHorizontal: spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  nameText: { flexShrink: 1 },
  sitterCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sitterMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  heart: { padding: spacing.xs, alignSelf: 'flex-start' },
  notif: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
});

import { router, useLocalSearchParams } from 'expo-router';
import { isProActive } from '@/features/pro/pro';
import { ShowcaseGallery } from '@/components/showcase/ShowcaseGallery';
import { useShowcase } from '@/components/showcase/useShowcase';
import { extraInfo } from '@/features/extras/extras';
import { useSittersOnOpen } from '@/lib/useSittersOnOpen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { noteSitterViews } from '@/store/sitterViews';

import { LevelIcon } from '@/components/levels/LevelIcon';
import { KeyTiles } from '@/components/sitters/KeyTiles';
import { LevelBadge } from '@/components/sitters/LevelBadge';
import { SitterBadges } from '@/components/sitters/SitterBadges';
import { Rating } from '@/components/sitters/Rating';
import { ReviewsWindow } from '@/components/sitters/ReviewsWindow';
import { sitterReviews } from '@/features/reviews/sitterReviews';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { AnimatedIcon, Badge, Button, Card, Chip, EmptyState, Icon, Screen, Tappable, Text } from '@/components/ui';
import { levelProgress } from '@/features/levels/levels';
import { SERVICE_LABELS, SIZE_LABELS } from '@/features/pricing/pricing';
import { countryName } from '@/features/locale/countries';
import { getCity, sitterPlaceName } from '@/features/sitters/cities';
import { SERVICE_NAMES, sitterKeyTiles } from '@/features/sitters/facts';
import { missionChatWith } from '@/features/messages/inbox';
import { holidayPeriods } from '@/features/sitters/availability';
import { distanceKm, formatDistance } from '@/features/sitters/geo';
import { formatDay, toIsoDay } from '@/lib/dates';
import { NEW_SITTER_BOOST_MISSIONS } from '@/features/sitters/ranking';
import { SPECIES, SPECIES_INFO } from '@/features/pets/species';
import { useT } from '@/i18n';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { useSearchStore } from '@/store/useSearchStore';
import { colors, layout, radius, spacing, concentricRadius, themedStyles } from '@/theme';
import { toggleFavorite } from '@/store/favorites';

/**
 * Public sitter profile. Order (founder's request): identity (name, age, city) → 4 key tiles
 * (≈ 10 % of the screen: icon + short value) → about → services. No prices here:
 * the price is set per request and negotiated.
 */
export default function SitterProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const mySitter = useAppStore((s) => s.mySitter);
  const owner = useAppStore((s) => s.owner);
  const role = useAppStore((s) => s.role);
  const sitter = findSitter(id, mySitter);
  const showcase = useShowcase(sitter?.id);
  const sitterPro = isProActive(sitter?.proUntil);
  const favorite = useAppStore((s) => s.favoriteSitterIds.includes(id));
  const requests = useAppStore((s) => s.requests);
  const chats = useAppStore((s) => s.chats);
  const { service, selectedSitterIds, toggleSitter } = useSearchStore();
  const missionChat = missionChatWith(id, requests, chats);
  // Pet Sitter statistics: a visit of this profile (counted once a day by the server).
  useEffect(() => noteSitterViews('profile_view', [id]), [id]);
  useSittersOnOpen();

  if (!sitter) {
    return (
      <Screen back>
        <EmptyState icon="user-x" title="Profil introuvable" body="Ce Pet Sitter n’est plus disponible." />
      </Screen>
    );
  }

  const ownerCity = owner ? getCity(owner.cityId) : undefined;
  const dist = ownerCity ? distanceKm(ownerCity, sitter.location) : undefined;
  const { level, next, remaining } = levelProgress(sitter.pawPoints);
  const boosted = sitter.identityVerified && sitter.completedMissions < NEW_SITTER_BOOST_MISSIONS;
  const offersService = sitter.services.some((s) => s.type === service);
  const selected = selectedSitterIds.includes(sitter.id);
  const isOwner = role === 'owner';
  const reviews = sitterReviews(
    sitter,
    requests.flatMap((r) => (chats[r.id] ? [{ sitterId: r.lockedSitterId, chat: chats[r.id] }] : [])),
    owner?.firstName ?? 'Vous',
  );

  return (
    <Screen
      back
      headerRight={
        isOwner ? (
          <View style={styles.headerActions}>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={favorite ? `Retirer ${sitter.firstName} des favoris` : `Ajouter ${sitter.firstName} aux favoris`}
              accessibilityState={{ selected: favorite }}
              onPress={() => toggleFavorite(sitter.id)}
              style={styles.messageButton}
              testID="sitter-favorite">
              <AnimatedIcon name={favorite ? 'mci:heart' : 'mci:heart-outline'} size={24} color={colors.favorite} />
            </Tappable>
            {/* Messages only inside a confirmed mission (founder's decision, 02/12/2026): the bubble opens its chat. */}
            {missionChat ? (
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Envoyer un message à ${sitter.firstName}`}
                onPress={() => router.push({ pathname: '/mission/[id]', params: { id: missionChat } })}
                style={styles.messageButton}
                testID="sitter-message">
                <Icon name="message-circle" size={22} />
              </Tappable>
            ) : null}
          </View>
        ) : undefined
      }
      footer={
        isOwner && offersService ? (
          <Button
            label="Envoyer une demande"
            onPress={() => {
              if (!selected) toggleSitter(sitter.id);
              router.push('/request/new');
            }}
            testID="sitter-request"
          />
        ) : undefined
      }>
      <View style={styles.hero}>
        <View style={styles.heroBand} />
        <View style={styles.avatarRing}>
          <SitterAvatar sitter={sitter} size={96} />
        </View>
        <View style={styles.nameRow}>
          <Text variant="displayM">{sitter.firstName}</Text>
          {sitter.identityVerified ? (
            <View style={styles.verified} accessibilityLabel={t('Identité vérifiée')}>
              <Icon name="check" size={12} color="textInverse" />
            </View>
          ) : null}
        </View>
        <Text variant="callout" color="primary" selectable testID="sitter-handle">
          @{sitter.handle}
        </Text>
        <Text variant="callout" color="textMuted">
          {sitter.age} ans · {sitterPlaceName(sitter)}
          {dist != null ? ` · ${formatDistance(dist)}` : ''}
        </Text>
        <View style={styles.badges}>
          <LevelBadge pawPoints={sitter.pawPoints} />
          {boosted ? <Badge label="Nouveau" tone="accent" icon="zap" /> : null}
          {sitter.identityVerified ? <Badge label="Identité vérifiée" tone="success" icon="check" textColor="text" /> : null}
        </View>
        <SitterBadges sitter={sitter} />
        <Rating sitter={sitter} />
      </View>

      <KeyTiles tiles={sitterKeyTiles(sitter, t)} />

      {/* Holidays in the Pet Sitter's agenda, for the Owners (island icon, founder's request 02/12/2026). */}
      {holidayPeriods(sitter.unavailableDates, toIsoDay(new Date())).length ? (
        <Card tone="muted" style={styles.holidays} testID="sitter-holidays">
          <Icon name="mci:island" size={22} color="primary" />
          <View style={styles.flexFill}>
            <Text variant="bodyStrong">En vacances</Text>
            {holidayPeriods(sitter.unavailableDates, toIsoDay(new Date()))
              .slice(0, 3)
              .map((p) => (
                <Text key={p.start} variant="callout" color="textMuted">
                  {p.start === p.end ? formatDay(p.start) : `Du ${formatDay(p.start)} au ${formatDay(p.end)}`}
                </Text>
              ))}
          </View>
        </Card>
      ) : null}

      {/* Reviews right away when the profile opens (founder's request, 01/12/2026). */}
      <ReviewsWindow sitter={sitter} reviews={reviews} />

      {sitter.bio ? (
        <View style={styles.section}>
          <Text variant="title">À propos de {sitter.firstName}</Text>
          <Text variant="body" raw>
            {sitter.bio}
          </Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text variant="title">Services proposés</Text>
        {sitter.services.map((s) => {
          const meta = SERVICE_NAMES[s.type];
          const active = s.type === service;
          return (
            <Card key={s.type} tone={active ? 'primarySoft' : 'surface'} style={styles.service} testID={`service-${s.type}`}>
              <View style={styles.serviceIcon}>
                <Icon name={meta.icon} size={20} color="primary" />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{meta.title}</Text>
                <Text variant="caption" color="textMuted">
                  {meta.subtitle}
                </Text>
                {s.type === 'dogWalking' && (s.walkDurationsMin?.length || s.maxDogs) ? (
                  <Text variant="caption" color="textMuted">
                    {[s.walkDurationsMin?.map((d) => `${d} min`).join(' / '), s.maxDogs ? `${s.maxDogs} chien${s.maxDogs > 1 ? 's' : ''} max.` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
              </View>
              {active ? <Icon name="check-circle" size={18} color="primary" /> : null}
            </Card>
          );
        })}
        {!offersService && isOwner ? (
          <Text variant="caption" color="warning">
            {sitter.firstName} ne propose pas « {SERVICE_LABELS[service]} », le service que vous recherchez.
          </Text>
        ) : null}
      </View>

      {/* « Ma vitrine » (4PetsGo Pro): the extras offered (priced in the request) and the gallery. */}
      {sitterPro && sitter.extras?.length ? (
        <View style={styles.section} testID="sitter-extras">
          <Text variant="title">Extras proposés</Text>
          <View style={styles.chips}>
            {sitter.extras.map((k) => (
              <Chip key={k} label={extraInfo(k).label} icon={extraInfo(k).icon} />
            ))}
          </View>
          <Text variant="caption" color="textMuted">
            Ajoutez-les à votre demande : chaque extra a son prix, proposé et négocié comme la garde.
          </Text>
        </View>
      ) : null}
      {showcase.photos.length ? (
        <View style={styles.section} testID="sitter-showcase">
          <Text variant="title">Galerie</Text>
          <ShowcaseGallery photos={showcase.photos} />
        </View>
      ) : null}

      <View style={styles.section}>
        <Text variant="title">Animaux acceptés</Text>
        <View style={styles.chips}>
          {/* Dog sizes first (dogs alone have sizes), then every other animal by its name. */}
          {sitter.acceptedSpecies.includes('dog')
            ? sitter.acceptedSizes.filter((size) => size !== 'cat').map((size) => <Chip key={size} label={SIZE_LABELS[size]} icon="mci:dog" />)
            : null}
          {SPECIES.filter((sp) => sp !== 'dog' && sitter.acceptedSpecies.includes(sp)).map((sp) => (
            <Chip key={sp} label={SPECIES_INFO[sp].plural} icon={SPECIES_INFO[sp].icon} testID={`sitter-species-${sp}`} />
          ))}
        </View>
      </View>

      <Card style={styles.levelCard}>
        <LevelIcon level={level.id} size={44} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">
            Niveau {level.rank} · {level.name}
          </Text>
          <Text variant="caption" color="textMuted">
            {sitter.completedMissions} mission{sitter.completedMissions > 1 ? 's' : ''} réalisée{sitter.completedMissions > 1 ? 's' : ''}
            {next ? ` · encore ${remaining} Paw Points avant ${next.name}` : ''}
          </Text>
        </View>
      </Card>

      {sitter.certifications.length ? (
        <View style={styles.section}>
          <Text variant="title">Certifications & Qualifications</Text>
          {sitter.certifications.map((c) => (
            <View key={c.name} style={styles.cert}>
              <Icon name="award" size={16} color="primary" />
              <Text variant="body" style={styles.flex}>
                {c.name} ({countryName(c.country)})
              </Text>
              <Badge
                label={c.status === 'verified' ? 'Vérifié' : c.status === 'pending' ? 'En attente' : 'Non validé'}
                tone={c.status === 'verified' ? 'success' : c.status === 'pending' ? 'warning' : 'muted'}
              />
            </View>
          ))}
        </View>
      ) : null}

      <Text variant="caption" color="textMuted">
        Le tarif est proposé et négocié dans votre demande. L’adresse exacte n’est communiquée qu’après confirmation et paiement de la mission.
      </Text>
    </Screen>
  );
}

const styles = themedStyles(() => ({
  holidays: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flexFill: { flex: 1, gap: spacing.xxs },
  messageButton: { padding: spacing.xs },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  hero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  heroBand: {
    position: 'absolute',
    top: 0,
    left: -layout.screenPadding,
    right: -layout.screenPadding,
    height: 92,
    backgroundColor: colors.brandSurface,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  avatarRing: { padding: 4, borderRadius: radius.pill, backgroundColor: colors.background },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  verified: { width: 20, height: 20, borderRadius: radius.pill, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  section: { gap: spacing.sm },
  service: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  serviceIcon: {
    width: 40,
    height: 40,
    borderRadius: concentricRadius(radius.lg, spacing.lg),
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: spacing.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  levelCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cert: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));

import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { LevelIcon } from '@/components/levels/LevelIcon';
import { LevelsInfoSheet } from '@/components/levels/LevelsInfoSheet';
import { OwnerAvatar } from '@/components/owners/OwnerAvatar';
import { PetAvatar } from '@/components/pets/PetAvatar';
import { ClubBadge } from '@/components/club/ClubBadge';
import { ClubCard } from '@/components/club/ClubCard';
import { SitterAdBanner } from '@/components/home/SitterAdBanner';
import { SitterNotifications } from '@/components/notifications/SitterNotifications';
import { LevelBadge } from '@/components/sitters/LevelBadge';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { ProBadge } from '@/components/pro/ProBadge';
import { LinkCard, ProToolLink } from '@/components/pro/ProToolLink';
import { Button, Card, ConfirmSheet, Icon, IconButton, Screen, Text, Tappable, type IconName } from '@/components/ui';
import { signOutRemote } from '@/lib/remote';
import { LEVELS, levelProgress } from '@/features/levels/levels';
import { getBreed } from '@/features/pets/breeds';
import { isClubActive } from '@/features/club/club';
import { isProActive } from '@/features/pro/pro';
import { getCity, sitterPlaceName } from '@/features/sitters/cities';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, spacing } from '@/theme';
import { DEMO_MODE } from '@/config/demo';
import { refreshAll } from '@/store/accountSync';

export default function ProfileTab() {
  const bp = useBreakpoint();
  const linked = useAppStore((s) => !!s.sync?.uid);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const mySitter = useAppStore((s) => s.mySitter);
  const pets = useAppStore((s) => s.pets);
  const [levelsInfo, setLevelsInfo] = useState(false);

  // The profile shows the member's username, e.g. "Julie41" (founder's decision, 01/12/2026).
  const name = role === 'sitter' ? mySitter?.handle : owner?.handle;
  const cityId = role === 'sitter' ? mySitter?.cityId : owner?.cityId;
  const city = cityId ? getCity(cityId) : undefined;
  // The town of the member's address (« Viry »), else the nearest listed city.
  const placeName = role === 'sitter' && mySitter ? sitterPlaceName(mySitter) : owner?.location?.town || city?.name;

  return (
    <Screen
      onRefresh={refreshAll}
      hero={{
        title: 'Profil',
        right: (
          <View style={styles.headerIcons}>
            {/* Pro subscribed: no Pro card, only a gold seal next to the settings (founder's request, 03/12/2026). */}
            {role === 'sitter' && isProActive(mySitter?.proUntil) ? (
              <IconButton icon="mci:check-decagram" color="accent" accessibilityLabel="4PetsGo Pro" onPress={() => router.push('/pro')} testID="profile-pro-icon" />
            ) : null}
            {/* Owner Club member: the gold crown next to the settings, as the Pro seal for Pet Sitters. */}
            {role === 'owner' && isClubActive(owner) ? (
              <IconButton icon="mci:crown" color="accent" accessibilityLabel="Owner Club" onPress={() => router.push('/owner-club')} testID="profile-club-icon" />
            ) : null}
            {/* The Pet Sitter's bell: new requests, counter-offers, cancellations (founder's request, 04/12/2026). */}
            {role === 'sitter' ? <SitterNotifications /> : null}
            <IconButton icon="settings" accessibilityLabel="Réglages" onPress={() => router.push('/settings')} testID="profile-settings" />
          </View>
        ),
      }}>
      {/* Phone: « Ma vitrine » (Pro) at the top of the Profile (founder's request, 06/12/2026). */}
      {role === 'sitter' && mySitter && bp === 'phone' ? <ProToolLink tool="showcase" /> : null}
      {/* Phone: the wallet opens from the Profile (founder's request, 07/12/2026: Accueil took its tab). */}
      {role === 'sitter' && bp === 'phone' ? <LinkCard icon="mci:wallet-outline" label="Mon portefeuille" href="/wallet" testID="profile-wallet" /> : null}
      <Card style={styles.gap}>
        <View style={styles.row}>
          {role === 'sitter' && mySitter ? (
            <SitterAvatar sitter={mySitter} size={56} />
          ) : (
            owner ? <OwnerAvatar owner={owner} size={64} /> : null
          )}
          <View style={styles.flex}>
            <View style={styles.nameRow}>
              {/* Pro seal in front of the name (founder's request, 03/12/2026). */}
              {role === 'sitter' && isProActive(mySitter?.proUntil) ? <ProBadge compact /> : null}
              <Text variant="displayS" raw testID="profile-name">
                {name}
              </Text>
            </View>
            <Text variant="callout" color="textMuted">
              {role === 'sitter' ? 'Pet Sitter' : `Propriétaire · ${pets.length} ${pets.length > 1 ? 'animaux' : 'animal'}`}
            </Text>
            {role === 'owner' && isClubActive(owner) ? (
              <Text variant="caption" color="accentStrong">
                Membre Owner Club
              </Text>
            ) : null}
          </View>
          {role === 'owner' || role === 'sitter' ? (
            <Tappable accessibilityRole="button" accessibilityLabel="Modifier le profil" onPress={() => router.push('/profile/edit')} style={styles.edit} testID="profile-edit">
              <Icon name="edit-2" size={20} />
            </Tappable>
          ) : null}
        </View>
        {city ? (
          <View style={styles.city} testID="profile-city">
            <Icon name="map-pin" size={16} color="textMuted" />
            <Text variant="callout" color="textMuted">
              {placeName}
            </Text>
          </View>
        ) : null}
        {/* One card for the Pet Sitter: who they are, then their level (founder's request, 04/12/2026). */}
        {role === 'sitter' && mySitter ? (
          <>
            <View style={styles.cardDivider} />
            <LevelBadge pawPoints={mySitter.pawPoints} />
            {(() => {
              const { level, next, progress, remaining } = levelProgress(mySitter.pawPoints);
              return (
                <>
                  <Text variant="body">
                    Niveau {level.rank} · {level.name}
                  </Text>
                  {next ? (
                    <>
                      <View style={styles.track}>
                        <View style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
                      </View>
                      <Text variant="caption" color="textMuted">
                        Encore {remaining} Paw Points pour atteindre {next.name}.
                      </Text>
                    </>
                  ) : null}
                </>
              );
            })()}
            <View style={styles.levels}>
              {LEVELS.map((l) => (
                <View
                  key={l.id}
                  style={[styles.levelItem, l.id === levelProgress(mySitter.pawPoints).level.id ? null : styles.levelOther]}
                  testID={`level-${l.id}`}>
                  <LevelIcon level={l.id} size={40} />
                  <Text variant="caption">{l.name}</Text>
                </View>
              ))}
            </View>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel="Avantages de chaque niveau"
              onPress={() => setLevelsInfo(true)}
              style={styles.infoButton}
              testID="levels-info">
              <Icon name="info" size={18} color="primary" />
              <Text variant="callout" color="primary">
                Avantages de chaque niveau
              </Text>
            </Tappable>
          </>
        ) : null}
      </Card>

      {role === 'owner' && owner ? (
        // The owner's pets, each one a sub-profile (founder's request, 30/11/2026).
        <View style={styles.gap}>
          <Text variant="title">Mes animaux</Text>
          <Card padded={false} style={styles.petList} testID="profile-pets">
            {pets.map((p, i) => (
              <Tappable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`Profil de ${p.name}`}
                onPress={() => router.push({ pathname: '/pet/[id]', params: { id: p.id } })}
                style={[styles.petRow, i > 0 ? styles.petDivider : null]}
                testID={`profile-pet-${p.name}`}>
                <PetAvatar pet={p} size={48} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{p.name}</Text>
                  <Text variant="caption" color="textMuted">
                    {getBreed(p.breedId).name}
                  </Text>
                </View>
                <Icon name="chevron-right" size={18} color="textSubtle" />
              </Tappable>
            ))}
            <Tappable
              accessibilityRole="button"
              onPress={() => router.push('/pet/new')}
              style={[styles.petRow, pets.length ? styles.petDivider : null]}
              testID="profile-add-pet">
              <View style={styles.addCircle}>
                <Icon name="plus" size={22} color="primary" />
              </View>
              <Text variant="bodyStrong" color="primary" style={styles.flex}>
                Ajouter un animal
              </Text>
            </Tappable>
          </Card>
          {/* Owner Club (founder's decision, 03/12/2026): web only until the iPhone purchase. */}
          {(Platform.OS === 'web' || DEMO_MODE) && !isClubActive(owner) ? <ClubCard onPress={() => router.push('/owner-club')} /> : null}
          {/* « Planifier mes vacances », « Mes alertes » and « Mes économies » (Owner Club, with its crown seal): in the side menu on a tablet or computer. */}
          {bp === 'phone' ? (
            <Card style={styles.proTools}>
              <ClubToolRow icon="mci:calendar-heart" label="Planifier mes vacances" onPress={() => router.push('/my-planner')} testID="profile-planner" />
              <View style={styles.proToolsDivider} />
              <ClubToolRow icon="bell" label="Mes alertes" onPress={() => router.push('/my-alerts')} testID="profile-alerts" />
              <View style={styles.proToolsDivider} />
              <ClubToolRow icon="mci:piggy-bank-outline" label="Mes économies" onPress={() => router.push('/my-savings')} testID="profile-savings" />
            </Card>
          ) : null}
        </View>
      ) : null}

      {role === 'sitter' && mySitter ? (
        <>
          {/* 4PetsGo Pro, right under the identity card (founder's request, 03/12/2026). Web only until the iPhone purchase (block C). */}
          {/* Advertising carousel: 4PetsGo Pro and advice (founder's request, 04/12/2026), in place of the Pro card. */}
          <SitterAdBanner />
          <LevelsInfoSheet visible={levelsInfo} onClose={() => setLevelsInfo(false)} current={levelProgress(mySitter.pawPoints).level.id} />
          <Button label="Voir mon profil public" variant="secondary" icon="eye" onPress={() => router.push({ pathname: '/sitter/[id]', params: { id: mySitter.id } })} />
        </>
      ) : null}

      {DEMO_MODE && role === 'owner' && owner ? (
        <Card tone="muted" style={styles.demo}>
          <View style={styles.flex}>
            <Text variant="label" color="info">
              Mode démo
            </Text>
            <Text variant="callout">Simuler l’abonnement Owner Club</Text>
          </View>
          <Switch
            value={isClubActive(owner)}
            onValueChange={(v) => useAppStore.getState().setClubDemo(v)}
            trackColor={{ true: colors.action, false: colors.border }}
            accessibilityLabel="Simuler l’abonnement Owner Club"
            testID="demo-owner-club"
          />
        </Card>
      ) : null}

      {/* Sign out at the bottom of the Profile (founder's request, 06/12/2026), as in Réglages; real accounts only. */}
      {linked ? (
        <>
          <Button label="Se déconnecter" variant="ghost" icon="log-out" onPress={() => setConfirmSignOut(true)} testID="profile-signout" />
          <ConfirmSheet
            visible={confirmSignOut}
            onClose={() => setConfirmSignOut(false)}
            title="Se déconnecter ?"
            message="Vous pourrez vous reconnecter à tout moment avec votre compte."
            confirmLabel="Se déconnecter"
            onConfirm={async () => {
              setConfirmSignOut(false);
              await signOutRemote();
              useAppStore.getState().forgetAccount();
              router.replace('/welcome');
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}


function ClubToolRow({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.proToolRow} testID={testID}>
      <Icon name={icon} size={22} color="accentStrong" />
      <Text variant="bodyStrong" style={styles.flex}>
        {label}
      </Text>
      <ClubBadge />
      <Icon name="chevron-right" size={20} color="textSubtle" />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  cardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  proTools: { paddingVertical: spacing.xs, gap: 0 },
  proToolRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 44 },
  proToolsDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  petList: { overflow: 'hidden' },
  petRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  petDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  addCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  gap: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  edit: { alignSelf: 'flex-start', padding: spacing.xs },
  city: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  levels: { flexDirection: 'row', justifyContent: 'space-between' },
  levelItem: { alignItems: 'center', gap: spacing.xxs },
  /** Levels not yet reached are dimmed; the current one stays fully visible. */
  levelOther: { opacity: 0.45 },
  demo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  infoButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
});

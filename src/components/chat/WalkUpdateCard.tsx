import * as ImagePicker from 'expo-image-picker';
import { ReportLike } from '@/components/chat/ReportLike';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { PawCoin } from '@/components/levels/PawCoin';
import { Button, Chip, Icon, Input, Text, ConcentricView } from '@/components/ui';
import { formatTime } from '@/features/chat/format';
import { walkClock, walkProgress } from '@/features/chat/walkUpdates';
import { WALK_DOGS_LABELS, WALK_MOOD_LABELS, type ChatFile, type MissionChat, type WalkDogs, type WalkMood, type WalkUpdate } from '@/features/chat/types';
import { useDraft } from '@/store/drafts';
import { colors, motion, radius, shadow, spacing, concentricRadius, themedStyles } from '@/theme';

import { RewardHint } from './FirstNightCard';

/** A Walk Update in the chat (plan approved by the founder on 05/12/2026): green edge, reward in the corner. */
export function WalkUpdateCard({
  update,
  total,
  sitterName,
  viewer,
  onLike,
}: {
  update: WalkUpdate;
  total: number;
  sitterName: string;
  viewer: 'owner' | 'sitter';
  onLike?: () => void;
}) {
  const needs = [update.pee ? 'Pipi' : null, update.poo ? 'Caca' : null].filter(Boolean) as string[];
  return (
    <View style={styles.wrap}>
      <ConcentricView style={[styles.card, styles.cardDone]} testID={`walk-update-${update.index}`}>
        <View style={styles.head}>
          <View style={[styles.round, styles.roundDone]}>
            <Icon name="dog" size={20} color="success" />
          </View>
          <View style={styles.flex}>
            <Text variant="title">Walk Update</Text>
            <Text variant="caption" color="textMuted">
              {total > 1 ? `Promenade ${update.index} sur ${total}` : 'Pendant la promenade'}
            </Text>
          </View>
          <View style={styles.corner} testID={`walk-update-reward-${update.index}`}>
            <View style={styles.reward}>
              <PawCoin size={18} />
              <Text variant="badge" color="text">
                +{update.rewardPoints}
              </Text>
            </View>
            <View style={styles.check}>
              <Icon name="check" size={16} color="textInverse" />
            </View>
          </View>
        </View>
        {update.photo ? <Image transition={motion.imageFade} source={{ uri: update.photo.uri }} style={styles.photo} contentFit="cover" /> : null}
        <View style={styles.facts}>
          {update.durationMin !== undefined ? <Fact icon="clock" label={`${update.durationMin} min`} /> : null}
          <Fact icon="droplet" label={needs.length ? needs.join(' et ') : 'Pas de besoins'} />
          <Fact icon="smile" label={WALK_MOOD_LABELS[update.mood]} />
          <Fact icon="users" label={WALK_DOGS_LABELS[update.dogs]} />
        </View>
        {update.comment ? (
          <Text variant="body" raw style={styles.comment}>
            « {update.comment} »
          </Text>
        ) : null}
        <Text variant="caption" color="textMuted" align="right">
          Envoyé par {sitterName} à {formatTime(update.sentAt)}
        </Text>
        <ReportLike likedAt={update.likedAt} viewer={viewer} onLike={onLike} testID={`walk-like-${update.index}`} />
      </ConcentricView>
    </View>
  );
}

function Fact({ icon, label }: { icon: 'clock' | 'droplet' | 'smile' | 'users'; label: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={14} color="textMuted" />
      <Text variant="caption">{label}</Text>
    </View>
  );
}

/**
 * During the walk: the Pet Sitter sees the walk's clock and « Envoyer un Walk Update » (worth up to 10 Paw Points);
 * the Owner sees that one is on its way. Hidden once every walk has its update or the mission is being ended.
 */
export function WalkUpdatePrompt({
  chat,
  me,
  petName,
  sitterName,
  onOpen,
}: {
  chat: MissionChat;
  me: 'owner' | 'sitter';
  petName: string;
  sitterName: string;
  onOpen: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const progress = walkProgress(chat);
  useEffect(() => {
    if (!progress) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [progress]);
  if (!progress) return null;
  const clock = walkClock(progress.since, now);
  return (
    <View style={styles.wrap}>
      <ConcentricView style={styles.card} testID="walk-update-prompt">
        <View style={styles.head}>
          <View style={styles.round}>
            <Icon name="dog" size={20} color="primary" />
          </View>
          <View style={styles.flex}>
            <Text variant="title">Walk Update</Text>
            <Text variant="caption" color="textMuted">
              {progress.total > 1 ? `Promenade ${progress.next} sur ${progress.total}` : `Promenade de ${petName}`}
            </Text>
          </View>
          {clock ? (
            <View style={styles.clock} testID="walk-clock">
              <Icon name="clock" size={12} color="primary" />
              <Text variant="badge" color="primary" raw>
                {clock}
              </Text>
            </View>
          ) : null}
        </View>
        {me === 'sitter' ? (
          <>
            <Text variant="callout" color="textMuted">
              Envoyez-le pendant la promenade : une photo, ses besoins et comment ça se passe. Jusqu’à 10 Paw Points.
            </Text>
            <Button label="Envoyer un Walk Update" size="sm" onPress={onOpen} testID="walk-update-open" />
          </>
        ) : (
          <Text variant="callout" color="textMuted">
            {sitterName} vous enverra des nouvelles de {petName} pendant la promenade.
          </Text>
        )}
      </ConcentricView>
    </View>
  );
}

export type WalkUpdateAnswer = { pee: boolean; poo: boolean; mood: WalkMood; dogs: WalkDogs; comment?: string; photo?: ChatFile };

/** The Pet Sitter's quick form, made to be filled with one hand, the dog on the leash. */
export function WalkUpdateForm({ draftKey, onSubmit }: { draftKey: string; onSubmit: (a: WalkUpdateAnswer) => Promise<void> }) {
  const [pee, setPee] = useDraft(`${draftKey}:pee`, false);
  const [poo, setPoo] = useDraft(`${draftKey}:poo`, false);
  const [mood, setMood] = useDraft<WalkMood | undefined>(`${draftKey}:mood`, undefined);
  const [dogs, setDogs] = useDraft<WalkDogs | undefined>(`${draftKey}:dogs`, undefined);
  const [comment, setComment] = useDraft(`${draftKey}:comment`, '');
  const [photo, setPhoto] = useState<ChatFile>();
  const [photoError, setPhotoError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const takePhoto = async () => {
    setPhotoError(undefined);
    // The phone's camera; the web app picks a picture (most computers have no camera worth it).
    let res: ImagePicker.ImagePickerResult;
    if (Platform.OS === 'web') res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setPhotoError('Autorisez l’accès à l’appareil photo dans les Réglages pour ajouter une photo.');
      res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    }
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    setPhoto({ name: a.fileName ?? 'promenade.jpg', mime: a.mimeType ?? 'image/jpeg', uri: a.uri, size: a.fileSize, width: a.width, height: a.height });
  };

  return (
    <View style={styles.form}>
      <Text variant="bodyStrong">Ses besoins</Text>
      <View style={styles.chips}>
        <Chip label="Pipi" selected={pee} onPress={() => setPee(!pee)} testID="walk-pee" />
        <Chip label="Caca" selected={poo} onPress={() => setPoo(!poo)} testID="walk-poo" />
      </View>
      <Text variant="bodyStrong">Comment ça se passe ?</Text>
      <View style={styles.chips}>
        {(Object.keys(WALK_MOOD_LABELS) as WalkMood[]).map((k) => (
          <Chip key={k} label={WALK_MOOD_LABELS[k]} selected={mood === k} onPress={() => setMood(k)} testID={`walk-mood-${k}`} />
        ))}
      </View>
      <Text variant="bodyStrong">Avec les autres chiens</Text>
      <View style={styles.chips}>
        {(Object.keys(WALK_DOGS_LABELS) as WalkDogs[]).map((k) => (
          <Chip key={k} label={WALK_DOGS_LABELS[k]} selected={dogs === k} onPress={() => setDogs(k)} testID={`walk-dogs-${k}`} />
        ))}
      </View>
      {photo ? (
        <View style={styles.photoRow}>
          <Image source={{ uri: photo.uri }} style={styles.thumb} contentFit="cover" />
          <Button label="Changer la photo" variant="ghost" size="sm" onPress={takePhoto} />
        </View>
      ) : (
        <Button label="Photo de la promenade" variant="secondary" size="sm" icon="camera" onPress={takePhoto} testID="walk-photo" />
      )}
      {photoError ? (
        <Text variant="caption" color="danger">
          {photoError}
        </Text>
      ) : null}
      <Input label="Un mot (facultatif)" value={comment} onChangeText={setComment} multiline maxLength={600} testID="walk-comment" />
      <RewardHint comment={comment} testID="walk-reward-hint" />
      <Button
        label="Envoyer le Walk Update"
        disabled={!mood || !dogs}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          await onSubmit({ pee, poo, mood: mood!, dogs: dogs!, comment, photo });
          setBusy(false);
        }}
        testID="walk-submit"
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { paddingHorizontal: spacing.md, marginVertical: spacing.sm, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    ...shadow.card,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardDone: { borderColor: colors.success },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  round: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  roundDone: { backgroundColor: colors.successSoft },
  flex: { flex: 1 },
  corner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
  },
  check: { width: 28, height: 28, borderRadius: radius.pill, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  clock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.brandTint,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  photo: { width: '100%', height: 200, borderRadius: concentricRadius(radius.lg, spacing.lg)},
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.groupedBackground, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs + 2, borderRadius: radius.pill },
  comment: { fontStyle: 'italic' },
  form: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 64, height: 64, borderRadius: radius.md },
}));

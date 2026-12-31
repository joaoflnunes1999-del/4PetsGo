import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Icon, InfoRow, Sheet, Skeleton, SkeletonLines, Tappable, Text, ConcentricView } from '@/components/ui';
import type { BookingRequest } from '@/domain/types';
import { doseText, emergencyLimitText, routeText, type MissionCareSheet } from '@/features/care/careSheet';
import { useT } from '@/i18n';
import type { ChatParty, MissionChat } from '@/features/chat/types';
import { formatDateTime } from '@/lib/dates';
import { fetchMissionCareSheets } from '@/lib/remote';
import { markCareReadAny } from '@/store/care';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, concentricRadius, themedStyles } from '@/theme';

/**
 * The signed care sheets of the mission's pets (09/12/2026): the copy the Owner signed (a later unsigned change is
 * never shown), with the vet prescriptions; the Pet Sitter says « J'ai lu la fiche de soins » and the Owner sees it
 * in the chat. From the server during a confirmed mission; the demo reads the pets of this device.
 */
export function CareSheet({
  visible,
  onClose,
  request,
  chat,
  me,
}: {
  visible: boolean;
  onClose: () => void;
  request: BookingRequest;
  chat: MissionChat;
  me: ChatParty;
}) {
  const localPets = useAppStore((s) => s.pets);
  const [items, setItems] = useState<MissionCareSheet[]>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = useT();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!visible) return;
    let live = true;
    const load: Promise<MissionCareSheet[]> = chat.remote
      ? fetchMissionCareSheets(chat.remote.missionId)
      : Promise.resolve(
          localPets
            .filter((p) => request.petIds.includes(p.id))
            .map((p) => ({
              petId: p.id,
              petName: p.name,
              medications: p.care.medications,
              allergies: p.care.allergies,
              healthConditions: p.care.healthConditions,
              specialCare: p.care.specialCare,
              vetName: p.care.vetName,
              vetPhone: p.care.vetPhone,
              vetAddress: p.care.vetAddress,
              emergencyName: p.care.emergencyName,
              emergencyPhone: p.care.emergencyPhone,
              emergencyCareLimitCents: p.care.emergencyCareLimitCents,
              files: (p.care.files ?? []).map((f) => ({ ...f, url: f.uri })),
              signedAt: p.care.signedAt,
            })),
        );
    load.then((r) => live && setItems(r)).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [visible, request, chat.remote, localPets]);

  const read = async () => {
    setBusy(true);
    const r = await markCareReadAny(request.id);
    setBusy(false);
    setError(r.ok ? undefined : r.error);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Fiche de soins">
      <View style={styles.notice}>
        <Icon name="lock" size={14} color="textMuted" />
        <Text variant="caption" color="textMuted" style={styles.flex}>
          Informations confidentielles, visibles seulement pendant la mission.
        </Text>
      </View>
      {failed ? (
        <Text variant="callout" color="danger">
          La fiche de soins n’a pas pu être chargée. Réessayez dans un instant.
        </Text>
      ) : !items ? (
        <Card tone="muted" style={styles.card}>
          <Skeleton width="40%" height={20} />
          <SkeletonLines lines={4} testID="care-loading" />
        </Card>
      ) : (
        items.map((it) => (
          <Card key={it.petId} tone="muted" style={styles.card} testID={`care-${it.petId}`}>
            <Text variant="title" raw>
              {it.petName}
            </Text>
            <View style={styles.row}>
              <Icon name={it.signedAt ? 'check-circle' : 'alert-triangle'} size={14} color={it.signedAt ? 'primary' : 'warning'} />
              <Text variant="caption" color={it.signedAt ? 'primary' : 'warning'}>
                {it.signedAt ? `Signée par le propriétaire · ${formatDateTime(it.signedAt)}` : 'Fiche pas encore signée par le propriétaire'}
              </Text>
            </View>
            <Text variant="label" color="textMuted">
              Médicaments
            </Text>
            {it.medications.length === 0 ? (
              <Text variant="callout">Aucun médicament.</Text>
            ) : (
              it.medications.map((m) => (
                <View key={m.id} style={styles.med} testID={`care-med-line-${m.id}`}>
                  <Text variant="bodyStrong" raw>
                    {m.name}
                  </Text>
                  <Text variant="callout">{`${doseText(m)} · ${routeText(m.route)}`}</Text>
                  <Text variant="caption" color="textMuted" raw>
                    {m.schedule}
                  </Text>
                </View>
              ))
            )}
            {it.files.length ? (
              <>
                <Text variant="label" color="textMuted">
                  Ordonnance du vétérinaire
                </Text>
                <View style={styles.files}>
                  {it.files.map((f) =>
                    f.mime === 'application/pdf' || !f.url ? (
                      <Tappable key={f.id} accessibilityRole="link" onPress={() => f.url && void Linking.openURL(f.url)} style={styles.pdf} testID={`care-open-${f.id}`}>
                        <Icon name="file-text" size={18} color="primary" />
                        <Text variant="caption" color="primary">
                          Ouvrir
                        </Text>
                      </Tappable>
                    ) : (
                      <Tappable key={f.id} accessibilityRole="imagebutton" accessibilityLabel="Toucher pour agrandir" onPress={() => void Linking.openURL(f.url!)} testID={`care-open-${f.id}`}>
                        <Image source={{ uri: f.url }} style={styles.thumb} contentFit="cover" />
                      </Tappable>
                    ),
                  )}
                </View>
              </>
            ) : null}
            <InfoRow icon="alert-triangle" label="Allergies" value={it.allergies || 'Aucune'} />
            <InfoRow icon="heart" label="Soins particuliers" value={it.specialCare || (it.healthConditions ? undefined : 'Aucun')} />
            <InfoRow icon="activity" label="Maladies ou problèmes de santé" value={it.healthConditions} />
            <InfoRow icon="user" label="Vétérinaire" value={[it.vetName, it.vetPhone, it.vetAddress].filter(Boolean).join(' · ') || undefined} />
            <InfoRow icon="phone" label="Contact d’urgence" value={[it.emergencyName, it.emergencyPhone].filter(Boolean).join(' · ') || undefined} />
            <InfoRow icon="shield" label="Soins urgents" value={emergencyLimitText(it.emergencyCareLimitCents, request.currency, t)} />
          </Card>
        ))
      )}
      {me === 'sitter' && items && !failed ? (
        chat.careReadAt ? (
          <View style={styles.row} testID="care-read-done">
            <Icon name="check" size={16} color="primary" />
            <Text variant="callout" color="primary">
              {`Lue le ${formatDateTime(chat.careReadAt)}`}
            </Text>
          </View>
        ) : (
          <Button label="J’ai lu la fiche de soins" icon="check" loading={busy} onPress={read} testID="care-read" />
        )
      ) : null}
      {error ? (
        <Text variant="callout" color="danger">
          {error}
        </Text>
      ) : null}
      <Button label="Fermer" variant="ghost" onPress={onClose} testID="care-close" />
    </Sheet>
  );
}

/** In the Pet Sitter's chat, until read (09/12/2026): « Pistache a des soins à prendre en compte ». */
export function CareAlertCard({ petName, onOpen }: { petName: string; onOpen: () => void }) {
  return (
    <ConcentricView style={styles.alert} testID="care-alert">
      <View style={styles.row}>
        <Icon name="medical-bag" size={18} color="warning" />
        <Text variant="bodyStrong" style={styles.flex}>
          {`${petName} a des soins à prendre en compte`}
        </Text>
      </View>
      <Text variant="caption" color="textMuted">
        Lisez sa fiche de soins avant de l’accueillir.
      </Text>
      <Button label="Lire la fiche de soins" size="sm" fullWidth={false} onPress={onOpen} testID="care-alert-open" />
    </ConcentricView>
  );
}

const styles = themedStyles(() => ({
  alert: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: colors.warningSoft,
  },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  card: { gap: spacing.xs },
  med: { gap: 2, paddingVertical: spacing.xxs },
  files: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  thumb: { width: 72, height: 72, borderRadius: concentricRadius(radius.lg, spacing.lg), backgroundColor: colors.field },
  pdf: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    backgroundColor: colors.primarySoft,
  },
}));

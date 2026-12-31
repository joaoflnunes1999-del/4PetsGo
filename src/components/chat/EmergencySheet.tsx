import { useEffect, useState } from 'react';
// react-native's Linking: on the web a map search opens in a new tab (expo-linking would leave the app).
import { Linking, View } from 'react-native';

import { Button, Card, Icon, Sheet, Text } from '@/components/ui';
import type { BookingRequest } from '@/domain/types';
import type { MissionCareSheet } from '@/features/care/careSheet';
import type { ChatParty, MissionChat } from '@/features/chat/types';
import { callOtherAction, telLink, type EmergencyAction } from '@/features/emergency/emergency';
import { formatMoney } from '@/features/pricing/pricing';
import { useT } from '@/i18n';
import { fetchMissionCareSheets, fetchMissionEmergencyInfo } from '@/lib/remote';
import { logEmergencyAny } from '@/store/care';
import { useAppStore } from '@/store/useAppStore';
import { spacing, themedStyles } from '@/theme';

type Info = { otherPhone?: string; sheets: MissionCareSheet[] };

/**
 * « Urgence » of the mission chat (legal review, block B7, mock-up approved on 31/12/2026), for both parties while the
 * mission is confirmed or running: call the other party, the emergency contact and the usual vet of the signed care
 * sheet, find a vet on duty; each tap is written in the chat. Vet costs stay the Owner's; 4PetsGo advances nothing.
 */
export function EmergencySheet({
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
  const t = useT();
  const localPets = useAppStore((s) => s.pets);
  const [info, setInfo] = useState<Info>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!visible) return;
    let live = true;
    const local = (): MissionCareSheet[] =>
      localPets
        .filter((p) => request.petIds.includes(p.id))
        .map((p) => ({ ...p.care, petId: p.id, petName: p.name, files: [] }));
    const load: Promise<Info> = chat.remote
      ? Promise.all([
          fetchMissionEmergencyInfo(chat.remote.missionId),
          me === 'sitter' ? fetchMissionCareSheets(chat.remote.missionId) : Promise.resolve(local()),
        ]).then(([e, sheets]) => ({ otherPhone: e.otherPhone, sheets }))
      : Promise.resolve({ sheets: local() });
    load.then((r) => live && setInfo(r)).catch(() => live && setError('Les informations d’urgence n’ont pas pu être chargées. Réessayez dans un instant.'));
    return () => {
      live = false;
    };
  }, [visible, request, chat.remote, me, localPets]);

  const act = (action: EmergencyAction, url: string) => {
    void Linking.openURL(url);
    void logEmergencyAny(request.id, action).then((r) => setError(r.ok ? undefined : r.error));
  };

  const sheets = info?.sheets ?? [];
  const contact = sheets.find((s) => s.emergencyName && telLink(s.emergencyPhone));
  const vet = sheets.find((s) => telLink(s.vetPhone));
  const limits = sheets.map((s) => s.emergencyCareLimitCents).filter((c): c is number => c !== undefined);
  const limit = limits.length ? Math.min(...limits) : undefined;
  const otherTel = telLink(info?.otherPhone);
  const vetSearch = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t('vétérinaire de garde'))}`;

  return (
    <Sheet visible={visible} onClose={onClose} title="Urgence">
      <View style={styles.list} testID="emergency-sheet">
        {otherTel ? (
          <Button
            label={me === 'sitter' ? 'Appeler le propriétaire' : 'Appeler le Pet Sitter'}
            icon="phone"
            variant="danger"
            onPress={() => act(callOtherAction(me), otherTel)}
            testID="emergency-call-other"
          />
        ) : info ? (
          <Text variant="callout" color="textMuted" testID="emergency-no-phone">
            {me === 'sitter' ? 'Le propriétaire n’a pas indiqué de téléphone : écrivez-lui dans le chat.' : 'Écrivez au Pet Sitter dans le chat.'}
          </Text>
        ) : null}
        {me === 'sitter' && contact ? (
          <Button
            label={t('Appeler le contact d’urgence · {0}').replace('{0}', contact.emergencyName!)}
            icon="user"
            variant="secondary"
            onPress={() => act('call_contact', telLink(contact.emergencyPhone)!)}
            testID="emergency-call-contact"
          />
        ) : null}
        {vet ? (
          <Button
            label={vet.vetName ? t('Vétérinaire habituel · {0}').replace('{0}', vet.vetName) : 'Vétérinaire habituel'}
            icon="medical-bag"
            variant="secondary"
            onPress={() => act('call_vet', telLink(vet.vetPhone)!)}
            testID="emergency-call-vet"
          />
        ) : null}
        <Button label="Trouver un vétérinaire de garde" icon="map-pin" variant="secondary" onPress={() => act('find_vet', vetSearch)} testID="emergency-find-vet" />
        {me === 'sitter' ? (
          <Card tone="muted" style={styles.escape}>
            <Icon name="alert-triangle" size={18} color="danger" />
            <Text variant="callout" style={styles.flex}>
              Fuite : prévenez tout de suite le propriétaire, puis signalez l’animal perdu (fichier I-CAD en France).
            </Text>
          </Card>
        ) : null}
        <Text variant="caption" color="textMuted" testID="emergency-limit">
          {[
            limit === undefined
              ? undefined
              : limit === 0
                ? t('Soins urgents : toujours joindre le propriétaire d’abord.')
                : t('Soins urgents autorisés jusqu’à {0}.').replace('{0}', formatMoney(limit, request.currency)),
            t('Chaque appel est noté dans le chat.'),
          ]
            .filter(Boolean)
            .join(' ')}
        </Text>
        {error ? (
          <Text variant="callout" color="danger">
            {error}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  list: { gap: spacing.sm },
  escape: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
}));

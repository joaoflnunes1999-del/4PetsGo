import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { Button, Icon, Sheet, Tappable, Text, type IconName } from '@/components/ui';
import type { BookingRequest } from '@/domain/types';
import { addressLine, type MemberAddress } from '@/features/address/memberAddress';
import { buildMissionEvent, googleCalendarUrl, icsFileName, icsFor, outlookCalendarUrl, type MissionEvent } from '@/features/calendar/missionEvent';
import { SERVICE_LABELS } from '@/features/pricing/pricing';
import { tr, useLanguage } from '@/i18n';
import { formatDay } from '@/lib/dates';
import { fetchMissionAddress, missionIdOf } from '@/lib/remote';
import { saveIcs } from '@/lib/saveFile';
import { colors, concentricRadius, layout, radius, spacing, themedStyles } from '@/theme';

/** What the Owner of a boarding brings for their pet's stay (founder's request, 09/12/2026). */
export const BOARDING_CHECKLIST =
  'À ne pas oublier pour son séjour : sa nourriture, ses gamelles, sa laisse ou son harnais, son panier ou sa couverture, ses jouets préférés, ses médicaments et son carnet de santé.';

type Props = {
  request: BookingRequest;
  viewer: 'owner' | 'sitter';
  /** The other party's handle, without "@". */
  otherHandle?: string;
  petNames: string[];
  /** A button (mission page) or a small header button (chat). */
  compact?: boolean;
  testID?: string;
};

type AddressState = { status: 'loading' } | { status: 'ready'; address?: MemberAddress } | { status: 'failed' };

/**
 * « Ajouter à mon calendrier » on a confirmed mission (founder's request, 09/12/2026): Apple Calendar and FamilyWall
 * receive an .ics file, Google Calendar and Outlook open their new-event page filled in. The event carries the other
 * party's address (from the server, only once the mission is confirmed) and, for the Owner of a boarding, what to
 * bring. One event per mission, no subscription feed.
 */
export function AddToCalendar({ request, viewer, otherHandle, petNames, compact, testID = 'add-to-calendar' }: Props) {
  const lang = useLanguage();
  const [open, setOpen] = useState(false);
  const [addr, setAddr] = useState<AddressState>({ status: 'loading' });
  const [notice, setNotice] = useState<string>();

  // The address is read when the sheet opens (no effect, no timer): the server answers only for a confirmed mission.
  const openSheet = () => {
    setOpen(true);
    setNotice(undefined);
    // Demo chats live on this device: nobody's address to read.
    if (!request.remote) return setAddr({ status: 'ready' });
    setAddr({ status: 'loading' });
    missionIdOf(request.id)
      .then((id) => (id ? fetchMissionAddress(id) : undefined))
      .then((address) => setAddr({ status: 'ready', address }))
      .catch(() => setAddr({ status: 'failed' }));
  };

  const address = addr.status === 'ready' ? addr.address : undefined;
  const addressLabel = viewer === 'owner' ? 'Adresse du Pet Sitter : {0}' : 'Adresse du propriétaire : {0}';
  const checklist = viewer === 'owner' && request.service === 'boarding';
  const handle = otherHandle ? `@${otherHandle}` : '';
  const t = (s: string) => tr(s, lang);
  // The template is translated first, then filled: values (ids, handles, addresses) never pass through the dictionary.
  const fill = (template: string, ...values: string[]) => values.reduce((out, v, i) => out.replace(`{${i}}`, v), t(template));

  const event = (): MissionEvent =>
    buildMissionEvent({
      requestId: request.id,
      service: request.service,
      startDate: request.startDate,
      days: request.days,
      location: address ? addressLine(address) : undefined,
      url: `https://4petsgo.com/request/${request.id}`,
      texts: {
        title: ['4PetsGo', t(SERVICE_LABELS[request.service]), handle].filter(Boolean).join(' · '),
        lines: [
          fill('Mission {0}', request.id),
          petNames.length > 0 && fill('Animaux : {0}', petNames.join(', ')),
          !!request.trialDate && t(`Nuit d’essai · ${formatDay(request.trialDate)}`),
          !!address && fill(addressLabel, addressLine(address)),
          checklist && t(BOARDING_CHECKLIST),
        ],
        alarm: handle ? fill('Demain : {0} avec {1}', t(SERVICE_LABELS[request.service]), handle) : fill('Demain : {0}', t(SERVICE_LABELS[request.service])),
      },
    });

  const openUrl = (url: string) => {
    void Linking.openURL(url).then(() => setOpen(false), () => setNotice('Impossible d’ouvrir le calendrier. Réessayez.'));
  };
  const downloadIcs = async () => {
    const ok = await saveIcs(icsFor(event()), icsFileName(request.id));
    if (ok) setOpen(false);
    else setNotice('Impossible de créer l’événement. Réessayez.');
  };

  const choices: { key: string; icon: IconName; label: string; hint: string; onPress: () => void }[] = [
    { key: 'apple', icon: 'mci:apple', label: 'Calendrier Apple', hint: 'Fichier .ics, s’ouvre dans Calendrier sur iPhone et Mac.', onPress: () => void downloadIcs() },
    { key: 'google', icon: 'mci:google', label: 'Google Agenda', hint: 'Ouvre Google Agenda avec l’événement prêt.', onPress: () => openUrl(googleCalendarUrl(event())) },
    { key: 'outlook', icon: 'mci:microsoft-outlook', label: 'Outlook', hint: 'Ouvre Outlook avec l’événement prêt.', onPress: () => openUrl(outlookCalendarUrl(event())) },
    { key: 'familywall', icon: 'mci:home-heart', label: 'FamilyWall', hint: 'Fichier .ics, à ouvrir avec FamilyWall.', onPress: () => void downloadIcs() },
  ];

  return (
    <>
      {compact ? (
        <Tappable accessibilityRole="button" accessibilityLabel="Ajouter à mon calendrier" onPress={openSheet} style={styles.compact} testID={testID}>
          <Icon name="calendar" size={18} color="primary" />
        </Tappable>
      ) : (
        <Button label="Ajouter à mon calendrier" icon="calendar" variant="secondary" onPress={openSheet} testID={testID} />
      )}
      <Sheet visible={open} onClose={() => setOpen(false)} title="Ajouter à mon calendrier">
        <View style={styles.preview} testID="calendar-preview">
          <View style={styles.row}>
            <Icon name="map-pin" size={16} color="primary" />
            {addr.status === 'loading' ? (
              <Text variant="caption" color="textMuted" style={styles.flex}>
                Adresse en cours de chargement…
              </Text>
            ) : addr.status === 'failed' ? (
              <Text variant="caption" color="danger" style={styles.flex}>
                L’adresse n’a pas pu être chargée. L’événement sera créé sans elle.
              </Text>
            ) : address ? (
              <Text variant="caption" style={styles.flex} testID="calendar-address">
                {addressLabel.replace('{0}', addressLine(address))}
              </Text>
            ) : (
              <Text variant="caption" color="textMuted" style={styles.flex}>
                {viewer === 'owner' ? 'Adresse du Pet Sitter : indiquée dès qu’elle est enregistrée.' : 'Adresse du propriétaire : indiquée dès qu’elle est enregistrée.'}
              </Text>
            )}
          </View>
          {checklist ? (
            <View style={styles.row} testID="calendar-checklist">
              <Icon name="mci:bag-personal-outline" size={16} color="primary" />
              <Text variant="caption" style={styles.flex}>
                {BOARDING_CHECKLIST}
              </Text>
            </View>
          ) : null}
          <View style={styles.row}>
            <Icon name="bell" size={16} color="textMuted" />
            <Text variant="caption" color="textMuted" style={styles.flex}>
              Rappel la veille à 9 h.
            </Text>
          </View>
        </View>
        {choices.map((c) => (
          <Tappable
            key={c.key}
            accessibilityRole="button"
            disabled={addr.status === 'loading'}
            onPress={c.onPress}
            style={[styles.choice, addr.status === 'loading' ? styles.dim : null]}
            testID={`calendar-${c.key}`}>
            <Icon name={c.icon} size={22} color="text" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{c.label}</Text>
              <Text variant="caption" color="textMuted">
                {c.hint}
              </Text>
            </View>
            <Icon name="chevron-right" size={16} color="textSubtle" />
          </Tappable>
        ))}
        {notice ? (
          <Text variant="caption" color="danger">
            {notice}
          </Text>
        ) : null}
      </Sheet>
    </>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  compact: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: { gap: spacing.sm, padding: spacing.md, borderRadius: concentricRadius(radius.xl, layout.screenPadding), backgroundColor: colors.brandSurface, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  dim: { opacity: 0.5 },
}));

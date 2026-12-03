import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, Icon, Sheet, Stepper, Tappable, Text } from '@/components/ui';
import type { AgendaRules, SitterProfile } from '@/domain/types';
import { AGENDA_LIMITS, DEFAULT_AGENDA_RULES } from '@/features/sitters/capacity';
import { useT } from '@/i18n';
import { formatDay } from '@/lib/dates';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, shadow, spacing } from '@/theme';

const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const GAPS = [0, 1, 2, 3];
const NOTICES = [0, 1, 2, 3, 7];

const gapLabel = (n: number) => (n === 0 ? 'Aucune' : n === 1 ? '1 jour' : `${n} jours`);
const noticeLabel = (n: number) => (n === 0 ? 'Aucun' : n === 7 ? '1 semaine' : n === 1 ? '1 jour' : `${n} jours`);

/**
 * Agenda Pro (founder's decision of 03/12/2026): one « Agenda Pro » button with gold touches; the advantages only
 * show once it is pressed (founder's request, 03/12/2026). Pro: their settings (several visits and walks a day,
 * weekly days off, a pause between stays, a minimum notice) and the demand of the area. Free: what Pro adds.
 */
export function AgendaProButton({ sitter, pro, peaks, demandError }: { sitter: SitterProfile; pro: boolean; peaks: string[]; demandError?: string }) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  return (
    <>
      {/* Same look as the Profile's Pro card (founder's request, 03/12/2026): forest gradient, gold seal and pill. */}
      <Tappable accessibilityRole="button" accessibilityLabel="Agenda Pro" onPress={() => setOpen(true)} style={styles.button} testID="agenda-pro-button">
        <LinearGradient colors={gradients.action} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.round]} />
        <View style={styles.seal}>
          <Icon name="mci:check-decagram" size={26} color="accent" />
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text variant="bodyStrong" color="cream">
              Agenda
            </Text>
            <View style={styles.pill}>
              <Text variant="badge" color="text">
                Pro
              </Text>
            </View>
          </View>
          <Text variant="caption" color="creamSoft">
            {pro ? 'Vos réglages et la demande de votre zone.' : 'Plus de missions par jour, vos jours de repos et la demande de votre zone.'}
          </Text>
        </View>
        {!pro ? <Icon name="lock" size={16} color="cream" /> : null}
        <Icon name="chevron-right" size={20} color="cream" />
      </Tappable>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Agenda Pro">
        {pro ? (
          <AgendaProDetails
            sitter={sitter}
            peaks={peaks}
            demandError={demandError}
            onSettings={() => {
              setOpen(false);
              setSettings(true);
            }}
          />
        ) : (
          <AgendaProLocked onDiscover={() => setOpen(false)} />
        )}
      </Sheet>
      {pro ? <AgendaRulesSheet visible={settings} onClose={() => setSettings(false)} sitter={sitter} /> : null}
    </>
  );
}

function AgendaProDetails({ sitter, peaks, demandError, onSettings }: { sitter: SitterProfile; peaks: string[]; demandError?: string; onSettings: () => void }) {
  // Values put inside a sentence are translated first (the sentence itself is translated at display).
  const t = useT();
  const r = { ...DEFAULT_AGENDA_RULES, ...sitter.agendaRules };
  const offers = (x: string) => sitter.services.some((v) => v.type === x);
  const lines = [
    offers('homeVisits') ? `Visites par jour : ${r.maxVisitsPerDay}` : null,
    offers('dogWalking') ? `Promenades par jour : ${r.maxWalksPerDay}` : null,
    r.weeklyOffDays.length ? `Repos : ${[...r.weeklyOffDays].sort().map((d) => t(WEEKDAYS[d - 1])).join(', ')}` : 'Repos : aucun jour',
    offers('boarding') ? `Pause entre deux gardes : ${t(gapLabel(r.boardingGapDays))}` : null,
    `Préavis minimum : ${t(noticeLabel(r.minNoticeDays))}`,
  ].filter((x): x is string => !!x);
  return (
    <View style={styles.sheet} testID="agenda-pro">
      {lines.map((l) => (
        <Text key={l} variant="callout">
          {l}
        </Text>
      ))}
      <View style={styles.legend}>
        <View style={[styles.heat, styles.heatHigh]} />
        <Text variant="caption" color="textMuted" style={styles.flex}>
          Trait orange sous un jour : demande dans votre zone (plus il est vif, plus elle est forte).
        </Text>
      </View>
      {demandError ? (
        <Text variant="caption" color="danger">
          {demandError}
        </Text>
      ) : peaks.length ? (
        <Text variant="callout" testID="agenda-peaks">
          {`Forte demande : ${peaks.map(formatDay).join(', ')}`}
        </Text>
      ) : (
        <Text variant="caption" color="textMuted">
          Pas encore de pic de demande dans votre zone.
        </Text>
      )}
      <Button label="Régler mon agenda" icon="sliders" onPress={onSettings} testID="agenda-pro-settings" />
    </View>
  );
}

function AgendaRulesSheet({ visible, onClose, sitter }: { visible: boolean; onClose: () => void; sitter: SitterProfile }) {
  const [draft, setDraft] = useState<AgendaRules>({ ...DEFAULT_AGENDA_RULES, ...sitter.agendaRules });
  const set = (patch: Partial<AgendaRules>) => setDraft((d) => ({ ...d, ...patch }));
  const offers = (t: string) => sitter.services.some((x) => x.type === t);
  const toggleDay = (d: number) =>
    set({ weeklyOffDays: draft.weeklyOffDays.includes(d) ? draft.weeklyOffDays.filter((x) => x !== d) : draft.weeklyOffDays.length < 6 ? [...draft.weeklyOffDays, d] : draft.weeklyOffDays });
  return (
    <Sheet visible={visible} onClose={onClose} title="Régler mon agenda">
      <View style={styles.sheet}>
        {offers('homeVisits') ? (
          <Stepper label="Visites par jour" value={draft.maxVisitsPerDay} onChange={(n) => set({ maxVisitsPerDay: n })} min={1} max={AGENDA_LIMITS.maxVisitsPerDay} />
        ) : null}
        {offers('dogWalking') ? (
          <Stepper label="Promenades par jour" value={draft.maxWalksPerDay} onChange={(n) => set({ maxWalksPerDay: n })} min={1} max={AGENDA_LIMITS.maxWalksPerDay} />
        ) : null}
        {offers('homeVisits') || offers('dogWalking') ? (
          <Text variant="caption" color="textMuted">
            Plusieurs visites ou promenades le même jour, jusqu’à ces nombres. Une garde reste seule : un jour de garde est entièrement réservé.
          </Text>
        ) : null}
        <Text variant="bodyStrong">Jours de repos chaque semaine</Text>
        <View style={styles.chips}>
          {WEEKDAYS.map((name, i) => (
            <Chip key={name} label={name} selected={draft.weeklyOffDays.includes(i + 1)} onPress={() => toggleDay(i + 1)} testID={`agenda-off-${i + 1}`} />
          ))}
        </View>
        {offers('boarding') ? (
          <>
            <Text variant="bodyStrong">Pause entre deux gardes</Text>
            <View style={styles.chips}>
              {GAPS.map((n) => (
                <Chip key={n} label={gapLabel(n)} selected={draft.boardingGapDays === n} onPress={() => set({ boardingGapDays: n })} testID={`agenda-gap-${n}`} />
              ))}
            </View>
          </>
        ) : null}
        <Text variant="bodyStrong">Préavis minimum</Text>
        <View style={styles.chips}>
          {NOTICES.map((n) => (
            <Chip key={n} label={noticeLabel(n)} selected={draft.minNoticeDays === n} onPress={() => set({ minNoticeDays: n })} testID={`agenda-notice-${n}`} />
          ))}
        </View>
        <Text variant="caption" color="textMuted">
          Les demandes déjà reçues ne changent pas. Ces réglages s’appliquent tant que vous êtes 4PetsGo Pro.
        </Text>
        <Button
          label="Enregistrer"
          onPress={() => {
            useAppStore.getState().updateMySitter({ agendaRules: draft });
            onClose();
          }}
          testID="agenda-pro-save"
        />
      </View>
    </Sheet>
  );
}

/** Free Pet Sitter: what the agenda Pro adds. */
function AgendaProLocked({ onDiscover }: { onDiscover: () => void }) {
  return (
    <View style={styles.sheet} testID="agenda-pro-locked">
      {[
        'Plusieurs visites et promenades le même jour',
        'Jours de repos chaque semaine',
        'Une pause entre deux gardes',
        'Un préavis minimum pour les nouvelles demandes',
        'La demande de votre zone, jour par jour',
      ].map((l) => (
        <View key={l} style={styles.row}>
          <Icon name="check" size={16} color="accentStrong" />
          <Text variant="callout" style={styles.flex}>
            {l}
          </Text>
        </View>
      ))}
      <Button
        label="Découvrir 4PetsGo Pro"
        icon="mci:check-decagram"
        onPress={() => {
          onDiscover();
          router.push('/pro');
        }}
        testID="agenda-pro-cta"
      />
    </View>
  );
}

const styles = StyleSheet.create({
    button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.action,
  },
  round: { borderRadius: radius.lg },
  body: { flex: 1, gap: spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  pill: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  seal: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.creamGlass, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heat: { width: 18, height: 3, borderRadius: radius.pill },
  heatHigh: { backgroundColor: colors.accent },
  sheet: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

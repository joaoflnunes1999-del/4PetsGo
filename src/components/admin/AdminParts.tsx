import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionSheet, Card, Icon, Tappable, Text, type IconName } from '@/components/ui';
import { blockTabSwipe } from '@/components/navigation/TabSwipe';
import {
  ADMIN_TABS,
  cityLabel,
  eventTitle,
  funnelRows,
  missionTotals,
  stackBars,
  type AdminDashboard,
  type AdminEvent,
  type AdminTabKey,
  type FunnelStep,
  type MissionCounts,
  type ServiceKey,
} from '@/features/admin/admin';
import { timeAgo } from '@/features/likes/likes';
import { useT } from '@/i18n';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** The tabs (icon above the label, the active one on a forest pill); « À faire » carries a red count. */
export function AdminTabBar({ value, onChange, counts }: { value: AdminTabKey; onChange: (k: AdminTabKey) => void; counts?: Partial<Record<AdminTabKey, number>> }) {
  return (
    <View style={styles.tabs} onTouchStart={blockTabSwipe}>
      {ADMIN_TABS.map((t) => {
        const active = t.key === value;
        return (
          <Tappable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t.label}
            onPress={() => onChange(t.key)}
            testID={`admin-tab-${t.key}`}
            style={[styles.tab, active ? styles.tabActive : null]}>
            <View>
              <Icon name={t.icon as IconName} size={20} color={active ? 'selectedText' : 'textMuted'} />
              {counts?.[t.key] ? (
                <View style={styles.count} testID={`admin-tab-count-${t.key}`}>
                  <Text variant="badge" color="textInverse" raw>
                    {(counts[t.key] ?? 0) > 99 ? '99+' : String(counts[t.key])}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text variant="caption" color={active ? 'selectedText' : 'textMuted'} numberOfLines={1} style={styles.tabLabel}>
              {t.label}
            </Text>
          </Tappable>
        );
      })}
    </View>
  );
}

/** A filter that opens its choices in a sheet (« Ce mois-ci ▾ »). */
export function Picker<T>({ value, options, onChange, title, testID }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; title: string; testID: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <>
      <Tappable accessibilityRole="button" accessibilityLabel={title} onPress={() => setOpen(true)} style={styles.picker} testID={testID}>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
          {current}
        </Text>
        <Icon name="chevron-down" size={18} color="textMuted" />
      </Tappable>
      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        actions={options.map((o, i) => ({
          label: o.label,
          icon: o.value === value ? 'check' : undefined,
          testID: `${testID}-${i}`,
          onPress: () => {
            setOpen(false);
            onChange(o.value);
          },
        }))}
      />
    </>
  );
}

export function Section({ title, children, testID }: { title?: string; children: React.ReactNode; testID?: string }) {
  return (
    <Card style={styles.section} testID={testID}>
      {title ? <Text variant="title">{title}</Text> : null}
      {children}
    </Card>
  );
}

export function Grid({ cols, children }: { cols: number; children: React.ReactNode }) {
  const list = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={styles.grid}>
      {list.map((c, i) => (
        <View key={i} style={{ width: `${100 / cols}%`, padding: spacing.xxs }}>
          {c}
        </View>
      ))}
    </View>
  );
}

export function Stat({ label, value, sub, testID, tone }: { label: string; value: number | string; sub?: string; testID?: string; tone?: 'danger' }) {
  return (
    <View style={styles.stat} testID={testID}>
      <Text variant="displayS" raw color={tone === 'danger' ? 'danger' : 'text'}>
        {String(value)}
      </Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      {sub ? (
        <Text variant="caption" color="primary">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

/** Bars of one series, or two stacked (forest below, honey above), with their legend. */
export function Bars({
  title,
  labels,
  a,
  b,
  legend,
  format,
  testID,
}: {
  title: string;
  labels: string[];
  a: number[];
  b?: number[];
  legend?: [string, string];
  format?: (n: number) => string;
  testID?: string;
}) {
  const bars = stackBars(labels, a, b);
  const total = bars.reduce((n, x) => n + x.a + x.b, 0);
  const show = (n: number) => (format ? format(n) : String(n));
  // Many bars (30 days): a label every 5.
  const every = labels.length > 14 ? 5 : 1;
  return (
    <View style={styles.chart} testID={testID}>
      <View style={styles.chartHead}>
        <Text variant="bodyStrong" style={styles.flex}>
          {title}
        </Text>
        <Text variant="caption" color="textMuted" raw>
          {show(total)}
        </Text>
      </View>
      <View style={styles.bars}>
        {bars.map((x, i) => (
          <View key={i} style={styles.barCol}>
            {labels.length <= 14 ? (
              <Text variant="caption" color="textMuted" raw style={styles.barValue} numberOfLines={1}>
                {x.a + x.b ? show(x.a + x.b) : ''}
              </Text>
            ) : null}
            <View style={styles.barTrack}>
              {x.b ? <View style={[styles.barTop, { height: `${x.ratioB * 100}%` }]} /> : null}
              <View style={[styles.barFill, { height: `${Math.max(x.ratioA * 100, x.a ? 3 : 0)}%` }]} />
            </View>
            <Text variant="caption" color="textMuted" raw style={styles.barLabel} numberOfLines={1}>
              {i % every === 0 || i === bars.length - 1 ? x.label : ''}
            </Text>
          </View>
        ))}
      </View>
      {legend ? (
        <View style={styles.legend}>
          <View style={[styles.dot, styles.dotA]} />
          <Text variant="caption" color="textMuted">
            {legend[0]}
          </Text>
          <View style={[styles.dot, styles.dotB]} />
          <Text variant="caption" color="textMuted">
            {legend[1]}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** A label and its value on one line. */
export function Row({ label, value, strong, rawLabel }: { label: string; value: string; strong?: boolean; rawLabel?: boolean }) {
  return (
    <View style={styles.trow}>
      <Text variant="callout" raw={rawLabel} style={styles.flex}>
        {label}
      </Text>
      <Text variant={strong ? 'bodyStrong' : 'callout'} raw>
        {value}
      </Text>
    </View>
  );
}

/** A table: a header row, then rows of cells (the first one wider). */
export function Table({ head, rows, testID }: { head: string[]; rows: { key: string; cells: string[]; rawFirst?: boolean }[]; testID?: string }) {
  return (
    <View testID={testID}>
      <View style={styles.trow}>
        {head.map((h, i) => (
          <Text key={i} variant="label" color="textMuted" style={i === 0 ? styles.tlabel : styles.tcell}>
            {h || ' '}
          </Text>
        ))}
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.trow}>
          {r.cells.map((c, i) => (
            <Text key={i} variant={i === 0 ? 'callout' : 'callout'} raw={i > 0 || r.rawFirst} style={i === 0 ? styles.tlabel : styles.tcell}>
              {c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** One event of the live list: what happened, the member's public @ and city, how long ago. */
export function EventRow({ e }: { e: AdminEvent }) {
  const { title, detail, ended } = eventTitle(e);
  const t = useT();
  return (
    <View style={styles.event} testID={`admin-event-${e.id}`}>
      <View style={[styles.eventDot, ended ? styles.eventDotEnded : null]} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" raw numberOfLines={1}>
          {e.handle ? `@${e.handle} · ${t(title)}` : t(title)}
        </Text>
        <View style={styles.eventHead}>
          {detail ? (
            <Text variant="caption" color="textMuted">
              {detail}
            </Text>
          ) : null}
          {e.city || e.country ? (
            <Text variant="caption" color="textMuted" raw>
              {`${detail ? ' · ' : ''}${e.city ? cityLabel(e.city) : e.country}`}
            </Text>
          ) : null}
        </View>
      </View>
      {ended ? (
        <View style={styles.endedPill}>
          <Text variant="caption" color="danger">
            {e.kind.endsWith('_ended') ? 'résilié' : 'retiré'}
          </Text>
        </View>
      ) : (
        <Text variant="caption" color="textMuted">
          {timeAgo(e.at)}
        </Text>
      )}
    </View>
  );
}

const SERVICES: { key: ServiceKey; label: string }[] = [
  { key: 'boarding', label: 'Gardes' },
  { key: 'homeVisits', label: 'Visites' },
  { key: 'dogWalking', label: 'Promenades' },
];

export function MissionTable({ missions }: { missions: AdminDashboard['missions'] }) {
  const rows: { key: keyof MissionCounts; label: string }[] = [
    { key: 'requests', label: 'Demandes' },
    { key: 'accepted', label: 'Prix accepté' },
    { key: 'awaiting_payment', label: 'En attente de paiement' },
    { key: 'validated', label: 'Validées (payées)' },
    { key: 'in_progress', label: 'En cours' },
    { key: 'completed', label: 'Terminées' },
    { key: 'cancelled_owner', label: 'Annulées par l’Owner' },
    { key: 'cancelled_sitter', label: 'Annulées par le Pet Sitter' },
  ];
  const total = missionTotals(missions);
  return (
    <View testID="admin-missions">
      <View style={styles.trow}>
        <Text variant="label" color="textMuted" style={styles.tlabel}>
          {' '}
        </Text>
        {SERVICES.map((s) => (
          <Text key={s.key} variant="label" color="textMuted" style={styles.tcell}>
            {s.label}
          </Text>
        ))}
        <Text variant="label" style={styles.tcell}>
          Total
        </Text>
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.trow}>
          <Text variant="callout" style={styles.tlabel}>
            {r.label}
          </Text>
          {SERVICES.map((s) => (
            <Text key={s.key} variant="callout" raw style={styles.tcell}>
              {String(missions[s.key]?.[r.key] ?? 0)}
            </Text>
          ))}
          <Text variant="bodyStrong" raw style={styles.tcell}>
            {String(total[r.key])}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Funnel({ steps, testID }: { steps: FunnelStep[]; testID: string }) {
  const rows = funnelRows(steps);
  return (
    <View style={styles.funnel} testID={testID}>
      {rows.map((r) => (
        <View key={r.step} style={styles.frow}>
          <View style={styles.fhead}>
            <Text variant="callout" style={styles.flex}>
              {r.label}
            </Text>
            <Text variant="bodyStrong" raw>
              {String(r.n)}
            </Text>
            <Text variant="caption" color={r.biggestDrop ? 'danger' : 'textMuted'} raw style={styles.fpct}>
              {r.fromPrevious == null ? '' : `${r.fromPrevious} %`}
            </Text>
          </View>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${Math.max(r.fromStart, r.n > 0 ? 2 : 0)}%` }, r.biggestDrop ? styles.fillDrop : null]} />
          </View>
          {r.biggestDrop ? (
            <Text variant="caption" color="danger" testID={`${testID}-drop`}>
              La plus grande perte est ici.
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  tabs: { flexDirection: 'row', marginBottom: spacing.xs },
  tab: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: spacing.xs, borderRadius: radius.md },
  tabLabel: { fontSize: 11, letterSpacing: -0.2 },
  tabActive: { backgroundColor: colors.primary },
  count: { position: 'absolute', top: -6, right: -12, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  picker: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.fieldBorder,
  },
  section: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xxs },
  stat: { backgroundColor: colors.brandSurface, borderRadius: radius.md, padding: spacing.sm, gap: 2, minHeight: 76 },
  trow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xxs + 1, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  tlabel: { flex: 2 },
  tcell: { flex: 1, textAlign: 'right' },
  funnel: { gap: spacing.sm },
  frow: { gap: 4 },
  fhead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fpct: { width: 56, textAlign: 'right' },
  chart: { gap: spacing.xs },
  chartHead: { flexDirection: 'row', alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 150 },
  barCol: { flex: 1, alignItems: 'center', gap: 2 },
  barValue: { fontSize: 9 },
  barTrack: { width: '78%', height: 112, justifyContent: 'flex-end', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.groupedBackground },
  barFill: { width: '100%', backgroundColor: colors.primary },
  barTop: { width: '100%', backgroundColor: colors.accent },
  barLabel: { fontSize: 10 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 3 },
  dotA: { backgroundColor: colors.primary },
  dotB: { backgroundColor: colors.accent, marginLeft: spacing.sm },
  bar: { height: 8, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  fillDrop: { backgroundColor: colors.danger },
  event: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  eventDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  eventDotEnded: { backgroundColor: colors.danger },
  eventHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  endedPill: { backgroundColor: colors.dangerSoft, borderRadius: radius.pill, paddingHorizontal: spacing.xs, paddingVertical: 2 },
}));

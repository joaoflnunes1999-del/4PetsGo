import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Icon, Sheet, Tappable, Text } from '@/components/ui';
import { CHARTER_RULES, CHARTER_SUMMARY } from '@/features/charter/charter';
import { colors, concentricRadius, radius, spacing, themedStyles } from '@/theme';

/** The six commitments, numbered, then what happens if they are not kept. */
function CharterRules() {
  return (
    <View style={styles.rules}>
      <Text variant="callout" color="textMuted">
        En devenant Pet Sitter sur 4PetsGo, je m’engage à :
      </Text>
      {CHARTER_RULES.map((r, i) => (
        <View key={r.title} style={styles.rule}>
          <View style={styles.num}>
            <Text variant="label" color="primary">
              {String(i + 1)}
            </Text>
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{r.title}</Text>
            <Text variant="callout" color="textMuted">
              {r.body}
            </Text>
          </View>
        </View>
      ))}
      <View style={styles.warn}>
        <Text variant="caption" color="textMuted">
          Tout manquement à ces engagements peut entraîner la suspension ou la fermeture de mon profil Pet Sitter.
        </Text>
      </View>
    </View>
  );
}

/** The whole charter in a sheet; `onAccept` turns its button into the acceptance (Pet Sitters already registered). */
export function CharterSheet({ visible, onClose, onAccept }: { visible: boolean; onClose: () => void; onAccept?: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Charte du Pet Sitter 4PetsGo">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.gap}>
        <CharterRules />
      </ScrollView>
      <Button
        label={onAccept ? 'J’accepte la charte' : 'J’ai lu la charte'}
        variant="gold"
        onPress={onAccept ?? onClose}
        testID={onAccept ? 'charter-accept' : 'charter-read'}
      />
    </Sheet>
  );
}

/** Last step of the Pet Sitter sign-up: the summary, the whole charter on demand and the box to tick. */
export function CharterAccept({ accepted, onToggle }: { accepted: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.gap}>
      <View style={styles.card} testID="sitter-charter">
        <Text variant="bodyStrong">Charte du Pet Sitter 4PetsGo</Text>
        {CHARTER_SUMMARY.map((line) => (
          <View key={line} style={styles.bullet}>
            <Icon name="check" size={14} color="primary" />
            <Text variant="callout" color="textMuted" style={styles.flex}>
              {line}
            </Text>
          </View>
        ))}
        <Tappable accessibilityRole="link" onPress={() => setOpen(true)} testID="sitter-charter-open">
          <Text variant="callout" color="primary" style={styles.bold}>
            Lire la charte complète ›
          </Text>
        </Tappable>
      </View>
      <Tappable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} onPress={onToggle} style={styles.row} testID="sitter-charter-accept">
        <View style={[styles.check, accepted ? styles.checkOn : null]}>{accepted ? <Icon name="check" size={14} color="textInverse" /> : null}</View>
        <Text variant="callout" style={[styles.flex, styles.bold]}>
          J’accepte la Charte du Pet Sitter 4PetsGo.
        </Text>
      </Tappable>
      <CharterSheet visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

const styles = themedStyles(() => ({
  gap: { gap: spacing.sm },
  rules: { gap: spacing.md },
  rule: { flexDirection: 'row', gap: spacing.sm + 2 },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  warn: { padding: spacing.sm + 2, borderRadius: concentricRadius(radius.lg, spacing.md), borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.background },
  scroll: { maxHeight: 460 },
  card: { gap: spacing.xs + 2, padding: spacing.md, borderRadius: concentricRadius(radius.lg, spacing.md), borderWidth: 1.5, borderColor: colors.selectedBorder, backgroundColor: colors.brandSurface },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bold: { fontWeight: '700' },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary },
}));

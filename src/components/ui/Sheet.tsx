import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsWide } from '@/lib/useBreakpoint';
import { colors, layout, radius, spacing } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';

type Props = { visible: boolean; onClose: () => void; title?: string; children: ReactNode; /** Web dialog wide enough for two calendar months. */ wide?: boolean };

/** Bottom sheet built on Modal (works on iOS and web, unlike Alert with buttons). */
export function Sheet({ visible, onClose, title, children, wide }: Props) {
  const insets = useSafeAreaInsets();
  // Web app on a tablet or computer: a centred dialog (Esc or a click outside closes it) instead of a bottom sheet.
  const dialog = useIsWide();
  return (
    <Modal visible={visible} transparent animationType={dialog ? 'fade' : 'slide'} onRequestClose={onClose}>
      <Tappable style={() => (dialog ? [StyleSheet.absoluteFill, styles.backdrop] : styles.backdrop)} onPress={onClose} accessibilityLabel="Fermer" />
      {dialog ? <View style={styles.dialogSpacer} pointerEvents="none" /> : null}
      <View style={[styles.sheet, dialog ? [styles.dialog, wide ? styles.dialogWide : null] : { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {dialog ? null : <View style={styles.handle} />}
        {title ? (
          <Text variant="title" align="center" style={styles.title}>
            {title}
          </Text>
        ) : null}
        {/* Long sheets (forms, city lists) scroll instead of overflowing the screen. */}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" bounces={false}>
          {children}
        </ScrollView>
      </View>
      {dialog ? <View style={styles.dialogSpacer} pointerEvents="none" /> : null}
    </Modal>
  );
}

export type SheetAction = { label: string; icon?: IconName; onPress: () => void; destructive?: boolean; testID?: string };

export function ActionSheet({
  visible,
  onClose,
  title,
  actions,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  actions: SheetAction[];
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.actions}>
        {actions.map((a) => (
          <Tappable
            key={a.label}
            testID={a.testID}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            onPress={() => {
              onClose();
              a.onPress();
            }}
            style={({ pressed }) => [styles.action, pressed ? styles.pressed : null]}>
            {a.icon ? <Icon name={a.icon} size={20} color={a.destructive ? 'danger' : 'text'} /> : null}
            <Text variant="bodyStrong" color={a.destructive ? 'danger' : 'text'}>
              {a.label}
            </Text>
          </Tappable>
        ))}
        <Tappable accessibilityRole="button" onPress={onClose} style={[styles.action, styles.cancel]}>
          <Text variant="bodyStrong" color="textMuted">
            Annuler
          </Text>
        </Tappable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.md,
    width: '100%',
    maxWidth: layout.maxContentWidth + 40,
    maxHeight: '90%',
    alignSelf: 'center',
  },
  dialog: {
    maxWidth: 520,
    maxHeight: '80%',
    borderRadius: radius.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.xl,
  },
  dialogWide: { maxWidth: 760 },
  dialogSpacer: { flex: 1 },
  scroll: { flexGrow: 0 },
  content: { gap: spacing.md },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border },
  title: { marginBottom: spacing.xs },
  actions: { gap: spacing.xs },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  cancel: { justifyContent: 'center' },
  pressed: { backgroundColor: colors.surfaceMuted },
});

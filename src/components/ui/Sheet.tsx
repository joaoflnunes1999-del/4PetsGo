import { BlurView } from 'expo-blur';
import { useEffect, type ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APPEAR_FROM_SCALE } from '@/features/motion/appear';
import { useIsWide } from '@/lib/useBreakpoint';
import { colors, concentricRadius, layout, radius, spacing, themedStyles } from '@/theme';

import { DialogGlass, dialogGround } from './DialogGlass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { ConcentricScope } from './Concentric';
import { Tappable } from './Tappable';

type Props = { visible: boolean; onClose: () => void; title?: string; children: ReactNode; /** Web dialog wide enough for two calendar months. */ wide?: boolean };

/**
 * Bottom sheet built on Modal (works on iOS and web, unlike Alert with buttons). UX law 6 (founder's plan of
 * 02/12/2026): the screen behind is blurred under a light green veil, so the eye goes to the sheet; the sheet rises
 * with a soft spring (a centred dialog settles from 0.96 on a computer, motion rule 1). "Reduce motion": a plain fade.
 */
export function Sheet({ visible, onClose, title, children, wide }: Props) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // Web app on a tablet or computer: a centred dialog (Esc or a click outside closes it) instead of a bottom sheet.
  const dialog = useIsWide();
  // Entrance driven by a shared value (not a Reanimated layout animation: on the web those animate a copy of the
  // sheet, and a field typed into during the entrance never reached the app).
  const enter = useSharedValue(0);
  useEffect(() => {
    if (!visible) return;
    enter.set(0);
    enter.set(reduced ? withTiming(1, { duration: 120 }) : withSpring(1, { damping: 22, stiffness: 220, mass: 0.9 }));
  }, [visible, reduced, enter]);
  // Pulled down by its handle or title, the sheet follows the finger and closes past 90 pt or on a flick
  // (UX review, rule 14, as every iOS sheet); otherwise it springs back. Motion rule 8: springs that keep the
  // finger's speed, and a grab during the spring-back takes the sheet where it is (interruptible).
  const drag = useSharedValue(0);
  const grabbedAt = useSharedValue(0);
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);
  const pan = Gesture.Pan()
    .activeOffsetY(6)
    .onBegin(() => {
      grabbedAt.set(drag.get());
    })
    .onUpdate((e) => {
      drag.set(Math.max(0, grabbedAt.get() + e.translationY));
    })
    .onEnd((e) => {
      if (drag.get() > 90 || e.velocityY > 900) {
        if (reduced) runOnJS(onClose)();
        else
          drag.set(
            withSpring(SHEET_OUT, { ...SHEET_SPRING, velocity: e.velocityY, overshootClamping: true }, (done) => {
              if (done) runOnJS(onClose)();
            }),
          );
      } else drag.set(reduced ? 0 : withSpring(0, { ...SHEET_SPRING, velocity: e.velocityY }));
    });
  const entering = useAnimatedStyle(() => {
    const v = enter.get();
    if (reduced) return { opacity: v, transform: [{ translateY: drag.get() }] };
    return dialog
      ? { opacity: Math.min(1, v * 1.4), transform: [{ scale: APPEAR_FROM_SCALE + (1 - APPEAR_FROM_SCALE) * v }] }
      : { transform: [{ translateY: (1 - v) * 420 + drag.get() }] };
  });
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* A Modal is its own root: the swipe-down gesture needs its own handler root there. */}
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      <BlurView intensity={28} tint="light" style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Tappable noSpring style={() => (dialog ? [StyleSheet.absoluteFill, styles.backdrop] : styles.backdrop)} onPress={onClose} accessibilityLabel="Fermer" />
      {dialog ? <View style={styles.dialogSpacer} pointerEvents="none" /> : null}
      <Animated.View style={[entering, styles.sheet, dialog ? [styles.dialog, wide ? styles.dialogWide : null, dialogGround ? null : styles.clear] : { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {dialog ? <DialogGlass radius={radius.xl} /> : null}
        <GestureDetector gesture={pan.enabled(!dialog)}>
          <View testID="sheet-grab">
            {dialog ? null : <View style={styles.handle} />}
            {title ? (
              <Text variant="title" align="center" style={styles.title}>
                {title}
              </Text>
            ) : null}
          </View>
        </GestureDetector>
        {/* Long sheets (forms, city lists) scroll instead of overflowing the screen. */}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" bounces={false}>
          {/* Concentric corners: buttons, fields and cards inside follow the sheet's corners. */}
          <ConcentricScope outer={radius.xl} gap={dialog ? spacing.xl : layout.screenPadding}>
            {children}
          </ConcentricScope>
        </ScrollView>
      </Animated.View>
      {dialog ? <View style={styles.dialogSpacer} pointerEvents="none" /> : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Spring of a dragged sheet (back to its place, or out of the screen when it closes). */
const SHEET_SPRING = { damping: 20, stiffness: 240 } as const;
/** Far enough below the screen for any sheet to be out of sight. */
const SHEET_OUT = 1200;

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

const styles = themedStyles(() => ({
  backdrop: { flex: 1, backgroundColor: colors.scrimBlur },
  /** Opaque window over the blurred screen (glass is only for bars and buttons, founder's rule of 22/12/2026). */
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
  clear: { backgroundColor: 'transparent' },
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
    borderRadius: concentricRadius(radius.xl, layout.screenPadding),
  },
  cancel: { justifyContent: 'center' },
  pressed: { backgroundColor: colors.surfaceMuted },
}));

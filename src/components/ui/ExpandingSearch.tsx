import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { stripInvisible } from '@/features/security/sanitize';
import { useT } from '@/i18n';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  /** Shown beside the closed round button, so it says what it searches. */
  label: string;
  testID?: string;
};

const SIZE = 48;
const SPRING = { damping: 20, stiffness: 230, mass: 0.8 } as const;

/**
 * A search that opens (founder's request of 30/12/2026, mock-up approved; replaces the always-open field of the
 * Pet Sitter's home): a round button with a magnifier unrolls into a text field, the magnifier slides to the other
 * end and the cursor is already in the field. The field is revealed by a clip that only translates, so its text is
 * never squeezed. Échap (or leaving it empty) closes it and gives the focus back to the magnifier.
 */
export function ExpandingSearch({ value, onChangeText, placeholder, label, testID }: Props) {
  const t = useT();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(0);
  const o = useSharedValue(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const button = useRef<ComponentRef<typeof View>>(null);
  const travel = Math.max(0, width - SIZE);

  const show = () => {
    setOpen(true);
    o.set(reduced ? 1 : withSpring(1, SPRING));
    input.current?.focus();
  };
  const hide = () => {
    setOpen(false);
    onChangeText('');
    o.set(reduced ? 0 : withTiming(0, { duration: 220 }));
    if (Platform.OS === 'web') (button.current as unknown as HTMLElement | null)?.focus?.();
  };

  const clip = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - o.get()) * travel }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - o.get()) * travel }] }));
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: -o.get() * travel }] }));
  const caption = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, o.get() * 2) }));

  return (
    <View style={styles.root} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.caption, caption]} pointerEvents={open ? 'none' : 'auto'}>
        <Pressable onPress={show} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.captionTap}>
          <Text variant="callout" color="textMuted" numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      </Animated.View>
      {width ? (
        <Animated.View style={[styles.clip, clip]} pointerEvents={open ? 'auto' : 'none'}>
          <Animated.View style={[styles.field, { width }, back]}>
            <TextInput
              ref={input}
              value={value}
              onChangeText={(x) => onChangeText(stripInvisible(x))}
              placeholder={t(placeholder)}
              placeholderTextColor={colors.textSubtle}
              maxLength={80}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              accessibilityRole="search"
              accessibilityElementsHidden={!open}
              tabIndex={open ? 0 : -1}
              onBlur={() => !value.trim() && open && hide()}
              onKeyPress={(e) => e.nativeEvent.key === 'Escape' && hide()}
              style={styles.input}
              testID={testID}
            />
          </Animated.View>
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.lensWrap, lens]}>
        <Pressable
          ref={button}
          accessibilityRole="button"
          accessibilityLabel={t(label)}
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={() => (open ? input.current?.focus() : show())}
          style={[styles.lens, open ? null : styles.lensClosed]}
          testID={testID ? `${testID}-open` : undefined}>
          <Icon name="search" size={20} color={open ? 'textSubtle' : 'text'} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  root: { height: SIZE, justifyContent: 'center' },
  caption: { position: 'absolute', left: 0, right: SIZE + spacing.sm, top: 0, bottom: 0, justifyContent: 'center' },
  captionTap: { minHeight: SIZE, justifyContent: 'center' },
  clip: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden', borderRadius: radius.pill },
  field: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.fieldBorder, justifyContent: 'center' },
  input: { ...typography.body, color: colors.text, paddingLeft: SIZE, paddingRight: spacing.lg, height: SIZE, outlineStyle: 'none' } as never,
  lensWrap: { position: 'absolute', right: 0, top: 0 },
  lens: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  lensClosed: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.fieldBorder },
}));

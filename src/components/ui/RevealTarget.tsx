import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, Platform, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { tr, useLanguage } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { colors, radius, spacing, themedStyles } from '@/theme';

import { useConcentricRadius } from './Concentric';
import { Text } from './Text';
import { useShake } from './useShake';

type ViewRef = ComponentRef<typeof View>;
type ScrollRef = ComponentRef<typeof ScrollView>;

/**
 * "Go to the field that is missing" (founder's bug report, 02/12/2026: the walk price field was out of sight below
 * a short window, the button stayed grey and the member could not tell where to go). A form wraps the fields it may
 * point to in <RevealTarget id>; `reveal(id)` scrolls the form to it (centred) and, on the web, puts the cursor in it.
 */
/**
 * The field a continue button pointed to (founder's request of 01/01/2027: pressed with an answer missing, the button
 * shows where): its short message and a count that grows at each press, so each press shakes it again.
 */
export type MissingFlag = { id: string; text: string; n: number };
export type RevealRegistry = { targets: Map<string, ViewRef>; scroller: RefObject<ScrollRef | null>; flag: MissingFlag | null; listeners: Set<() => void> };
type Registry = RevealRegistry;
const RevealContext = createContext<Registry | null>(null);

export function useRevealRegistry(scroller: RefObject<ScrollRef | null>): Registry {
  const [reg] = useState<Registry>(() => ({ targets: new Map(), scroller, flag: null, listeners: new Set() }));
  return reg;
}

function setFlag(reg: Registry, flag: MissingFlag | null) {
  reg.flag = flag;
  reg.listeners.forEach((l) => l());
}

const noFlag = () => null;
const noSubscribe = () => () => undefined;
function useFlag(reg: Registry | null): MissingFlag | null {
  const subscribe = useCallback(
    (l: () => void) => {
      if (!reg) return () => undefined;
      reg.listeners.add(l);
      return () => void reg.listeners.delete(l);
    },
    [reg],
  );
  return useSyncExternalStore(reg ? subscribe : noSubscribe, reg ? () => reg.flag : noFlag, reg ? () => reg.flag : noFlag);
}

/** A field on another step of the form: flagged as soon as that step shows it (3 s at most). */
let pending: { id: string; text: string; at: number } | null = null;
const PENDING_MS = 3000;
/** Time for the step to slide in before the form scrolls to the field. */
const AFTER_SLIDE_MS = 450;

/** Given by a <RevealTarget> to the `Input` inside it: the flag, when that input is the target's only field. */
export const FlagContext = createContext<{ flag: MissingFlag | null; field: boolean; claim: () => () => void } | null>(null);

export function RevealProvider({ registry, children }: { registry: Registry; children: ReactNode }) {
  return <RevealContext.Provider value={registry}>{children}</RevealContext.Provider>;
}

/**
 * A field a form can point to. Flagged by a continue button: a single `Input` inside turns red with the message and
 * shakes; anything else (a group of chips, a card) gets a red outline, the message below, and shakes as a whole.
 */
export function RevealTarget({ id, children }: { id: string; children: ReactNode }) {
  const reg = useContext(RevealContext);
  const ref = useRef<ViewRef>(null);
  useEffect(() => {
    const view = ref.current;
    if (!reg || !view) return;
    reg.targets.set(id, view);
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (pending?.id === id && Date.now() - pending.at < PENDING_MS) {
      setFlag(reg, { id, text: pending.text, n: (reg.flag?.n ?? 0) + 1 });
      pending = null;
      timer = setTimeout(() => reveal(reg, id), AFTER_SLIDE_MS);
    }
    return () => {
      if (timer) clearTimeout(timer);
      if (reg.targets.get(id) === view) reg.targets.delete(id);
    };
  }, [reg, id]);
  const flag = useFlag(reg);
  const mine = flag?.id === id ? flag : null;
  const [claims, setClaims] = useState(0);
  const claim = useCallback(() => {
    setClaims((c) => c + 1);
    return () => setClaims((c) => c - 1);
  }, []);
  const field = claims === 1;
  const ctx = useMemo(() => ({ flag: mine, field, claim }), [mine, field, claim]);
  const group = mine && !field ? mine : null;
  const shaking = useShake(group ? group.n : undefined);
  const corner = useConcentricRadius(radius.md);
  return (
    <FlagContext.Provider value={ctx}>
      <View ref={ref} testID={`reveal-${id}`}>
        <Animated.View style={[styles.box, { borderRadius: corner }, group ? styles.flagged : null, shaking]} testID={group ? 'missing-group' : undefined}>
          {children}
        </Animated.View>
        {group ? (
          <Text variant="caption" color="danger" style={styles.message} testID="missing-flag">
            {group.text}
          </Text>
        ) : null}
      </View>
    </FlagContext.Provider>
  );
}

const styles = themedStyles(() => ({
  // The outline sits around the content without moving it: padding and negative margin cancel out.
  box: { borderWidth: 1.5, borderColor: 'transparent', padding: spacing.xs, margin: -(spacing.xs + 1.5) },
  flagged: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  message: { marginTop: spacing.sm },
}));

/** Scrolls the form to the field and focuses it (web). Returns false when the field is not on screen. */
export function reveal(reg: Registry, id: string, opts: { focus?: boolean } = {}): boolean {
  const view = reg.targets.get(id);
  if (!view) return false;
  if (Platform.OS === 'web') {
    const el = view as unknown as HTMLElement;
    el.scrollIntoView?.({ block: opts.focus === false ? 'nearest' : 'center', behavior: 'smooth' });
    if (opts.focus === false) return true;
    const field = el.querySelector?.('input, textarea') as HTMLElement | null;
    // After the smooth scroll, so the browser does not jump.
    setTimeout(() => field?.focus({ preventScroll: true }), 350);
    return true;
  }
  const scroller = reg.scroller.current;
  const inner = (scroller as unknown as { getInnerViewRef?: () => ViewRef | null }).getInnerViewRef?.();
  if (!scroller || !inner) return false;
  view.measureLayout(inner as never, (_x: number, y: number) => scroller.scrollTo({ y: Math.max(0, y - 120), animated: true }));
  return true;
}

export function useReveal() {
  const reg = useContext(RevealContext);
  // Stable: it can sit in an effect's dependencies.
  return useCallback((id: string, opts?: { focus?: boolean }) => (reg ? reveal(reg, id, opts) : false), [reg]);
}

/**
 * Pressed with an answer missing: vibrate (error), say it to VoiceOver, then flag the field and bring it into view
 * (or flag it as soon as its step shows it). Without a field, only the vibration and the message.
 */
export function useMissingNudge(missingId: string | undefined) {
  const reg = useContext(RevealContext);
  const lang = useLanguage();
  // The red goes as soon as the member answers: the first missing answer is then another one, or none.
  useEffect(() => {
    if (reg?.flag && reg.flag.id !== missingId) setFlag(reg, null);
  }, [reg, missingId]);
  return useCallback(
    (text: string, id?: string) => {
      haptic('error');
      AccessibilityInfo.announceForAccessibility(tr(text, lang));
      if (!id) return;
      if (reg?.targets.has(id)) {
        setFlag(reg, { id, text, n: (reg.flag?.n ?? 0) + 1 });
        reveal(reg, id);
      } else pending = { id, text, at: Date.now() };
    },
    [reg, lang],
  );
}

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, ScrollView, View } from 'react-native';

type ViewRef = ComponentRef<typeof View>;
type ScrollRef = ComponentRef<typeof ScrollView>;

/**
 * "Go to the field that is missing" (founder's bug report, 02/12/2026: the walk price field was out of sight below
 * a short window, the button stayed grey and the member could not tell where to go). A form wraps the fields it may
 * point to in <RevealTarget id>; `reveal(id)` scrolls the form to it (centred) and, on the web, puts the cursor in it.
 */
export type RevealRegistry = { targets: Map<string, ViewRef>; scroller: RefObject<ScrollRef | null> };
type Registry = RevealRegistry;
const RevealContext = createContext<Registry | null>(null);

export function useRevealRegistry(scroller: RefObject<ScrollRef | null>): Registry {
  const [reg] = useState<Registry>(() => ({ targets: new Map(), scroller }));
  return reg;
}

export function RevealProvider({ registry, children }: { registry: Registry; children: ReactNode }) {
  return <RevealContext.Provider value={registry}>{children}</RevealContext.Provider>;
}

export function RevealTarget({ id, children }: { id: string; children: ReactNode }) {
  const reg = useContext(RevealContext);
  const ref = useRef<ViewRef>(null);
  useEffect(() => {
    const view = ref.current;
    if (!reg || !view) return;
    reg.targets.set(id, view);
    return () => {
      if (reg.targets.get(id) === view) reg.targets.delete(id);
    };
  }, [reg, id]);
  return (
    <View ref={ref} testID={`reveal-${id}`}>
      {children}
    </View>
  );
}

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

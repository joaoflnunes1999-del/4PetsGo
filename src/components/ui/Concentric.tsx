import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { concentricRadius, radius } from '@/theme';

/**
 * Concentric corners (Apple HIG, iOS 26; founder's request of 12/12/2026). A rounded container tells the rounded
 * controls inside it which radius curves around its own corners (`concentricRadius`: outer − padding, 8 at least);
 * Button, Input, SearchField and a nested Card read it. React Native has no SwiftUI ConcentricRectangle: this is
 * its equivalent for the app (iPhone and web). Circles and capsules keep their shape.
 */
const InnerRadius = createContext<number | undefined>(undefined);

/** The radius of a rounded control inside the nearest concentric container, or its own outside one. */
export function useConcentricRadius(own: number): number {
  const inner = useContext(InnerRadius);
  return inner === undefined || own >= radius.pill ? own : inner;
}

/** Gives the controls inside the radius that is concentric with a container of `outer` radius and `gap` padding. */
export function ConcentricScope({ outer, gap, children }: { outer: number | undefined; gap: number; children: ReactNode }) {
  return <InnerRadius.Provider value={outer === undefined ? undefined : concentricRadius(outer, gap)}>{children}</InnerRadius.Provider>;
}

/** Corner radius and smallest padding of a style, read once (horizontal padding first: buttons sit at the sides). */
export function shapeOf(style: StyleProp<ViewStyle>): { outer: number | undefined; gap: number } {
  const s = StyleSheet.flatten(style) ?? {};
  const n = (v: unknown) => (typeof v === 'number' ? v : undefined);
  const outer = n(s.borderRadius);
  const gap = n(s.paddingHorizontal) ?? n(s.paddingLeft) ?? n(s.padding) ?? 0;
  return { outer, gap };
}

/** A rounded View whose rounded children (buttons, fields) get concentric corners. */
export function ConcentricView({ style, children, ...rest }: ViewProps) {
  const { outer, gap } = shapeOf(style);
  return (
    <View style={style} {...rest}>
      <ConcentricScope outer={outer} gap={gap}>
        {children}
      </ConcentricScope>
    </View>
  );
}

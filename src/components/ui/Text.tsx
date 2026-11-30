import { Children, isValidElement, type ReactNode } from 'react';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { tr, useLanguage, type Language } from '@/i18n';
import { colors, typography, type TypographyVariant } from '@/theme';

type ColorToken = keyof typeof colors;

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
  align?: TextStyle['textAlign'];
  /** Member-written content (chat, descriptions, names): shown as typed, never translated. */
  raw?: boolean;
};

/**
 * Interface strings are written in French and translated here, at display time: plain children are joined
 * into one sentence (so "Bonjour {name} 👋" is matched as a whole), mixed children are translated piece by piece.
 */
function translateChildren(children: ReactNode, lang: Language): ReactNode {
  if (lang === 'fr') return children;
  const list = Children.toArray(children);
  if (list.every((c) => typeof c === 'string' || typeof c === 'number')) {
    return list.length ? tr(list.join(''), lang) : children;
  }
  // Inline elements (a name in bold…) become {0}, {1} so the whole sentence is translated, then go back in place.
  const elements: ReactNode[] = [];
  const template = list.map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : `{${elements.push(c) - 1}}`)).join('');
  const out = tr(template, lang);
  if (out !== template) {
    return out.split(/\{(\d+)\}/).map((part, i) => (i % 2 ? elements[Number(part)] : part));
  }
  return list.map((c) => (typeof c === 'string' ? tr(c, lang) : isValidElement(c) ? c : c));
}

export function Text({ variant = 'body', color = 'text', align, style, raw, children, accessibilityLabel, ...rest }: TextProps) {
  const lang = useLanguage();
  return (
    <RNText
      {...rest}
      accessibilityLabel={accessibilityLabel ? tr(accessibilityLabel, lang) : undefined}
      style={[typography[variant], { color: colors[color] }, align ? { textAlign: align } : null, style]}>
      {raw ? children : translateChildren(children, lang)}
    </RNText>
  );
}

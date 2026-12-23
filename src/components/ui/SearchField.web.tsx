import type { TextInputProps } from 'react-native';
import { View } from 'react-native';

import { GlassInput } from '@/components/liquid-glass/glass-input';
import { stripInvisible } from '@/features/security/sanitize';
import { useT } from '@/i18n';
import { colors } from '@/theme';

import { Icon } from './Icon';

type Props = Omit<TextInputProps, 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
  variant?: 'filled' | 'card';
  surface?: { background: string; border: string };
};

/**
 * Web beta (23/12/2026): the search field is Liquid Glass UI's GlassInput (its clear button pinches off the end as a
 * droplet). Same props and sanitising as SearchField.tsx (invisible characters removed, 80 characters at most).
 */
export function SearchField({ value, onChangeText, variant = 'filled', placeholder, accessibilityLabel, testID, onSubmitEditing, autoFocus }: Props) {
  const t = useT();
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <GlassInput
        size="lg"
        className={`w-full ${variant === 'card' ? 'h-[52px]' : ''}`}
        start={<Icon name="search" size={18} color="textSubtle" />}
        clearable={value !== ''}
        clearLabel={t('Effacer la recherche')}
        value={value}
        onValueChange={(next: string) => onChangeText(stripInvisible(next).slice(0, 80))}
        maxLength={80}
        type="search"
        enterKeyHint="search"
        autoCapitalize="none"
        autoCorrect="off"
        autoFocus={autoFocus}
        placeholder={placeholder ? t(placeholder) : undefined}
        aria-label={accessibilityLabel ? t(accessibilityLabel) : placeholder ? t(placeholder) : undefined}
        data-testid={testID}
        onKeyDown={(e: { key: string }) => {
          if (e.key === 'Enter') onSubmitEditing?.({} as never);
        }}
        style={{ color: colors.text }}
      />
    </View>
  );
}

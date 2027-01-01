import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon, Input, RevealTarget, Tappable, Text, useReveal } from '@/components/ui';
import type { Country } from '@/domain/types';
import { countryName } from '@/features/locale/countries';
import { MIN_QUERY, type AddressSuggestion } from '@/features/location/addressSearch';
import { tr, useLanguage } from '@/i18n';
import { searchAddresses } from '@/lib/addressSearch';
import { deviceCountry } from '@/lib/deviceRegion';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * Address suggestions while the member types, shared by the sign-up location (AddressPicker) and the plain address
 * fields (the vet's address in the care sheet, founder's request 01/01/2027). A short pause after the last key, the
 * previous search cancelled; text set by choosing a suggestion is not searched again (`quiet`).
 */
export function useAddressSuggestions(query: string, country: Country) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  // No directory answered: the member is told.
  const [unavailable, setUnavailable] = useState(false);
  const quiet = useRef(false);

  useEffect(() => {
    if (quiet.current) {
      quiet.current = false;
      return;
    }
    const q = query.trim();
    if (q.length < MIN_QUERY) {
      const t = setTimeout(() => {
        setSuggestions([]);
        setUnavailable(false);
      }, 0);
      return () => clearTimeout(t);
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setSearching(true);
      searchAddresses(q, country, ctrl.signal)
        .then(({ list, unavailable: down }) => {
          if (ctrl.signal.aborted) return;
          setSuggestions(list);
          setUnavailable(down);
        })
        .finally(() => !ctrl.signal.aborted && setSearching(false));
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, country]);

  /** Call before setting text that was not typed (a chosen suggestion, the GPS address): closes the list, no new search. */
  const picked = () => {
    quiet.current = true;
    setSuggestions([]);
  };
  return { suggestions, searching, unavailable, picked };
}

/** The list under the field; it scrolls into view when it opens (otherwise hidden under the keyboard). */
export function AddressSuggestionList({
  suggestions,
  onChoose,
  revealId,
  testID,
}: {
  suggestions: AddressSuggestion[];
  onChoose: (sug: AddressSuggestion) => void;
  revealId: string;
  testID: string;
}) {
  const reveal = useReveal();
  const lang = useLanguage();
  useEffect(() => {
    if (!suggestions.length) return;
    const t = setTimeout(() => reveal(revealId, { focus: false }), 50);
    return () => clearTimeout(t);
  }, [suggestions, reveal, revealId]);
  if (!suggestions.length) return null;
  return (
    <RevealTarget id={revealId}>
      <View style={styles.list} accessibilityRole="list" testID={testID}>
        {suggestions.map((sug, i) => (
          <Tappable
            key={sug.id}
            accessibilityRole="button"
            onPress={() => onChoose(sug)}
            style={[styles.suggestion, i > 0 ? styles.divider : null]}
            testID={`${testID.replace(/s$/, '')}-${i}`}>
            <Icon name="map-pin" size={16} color="textMuted" />
            <View style={styles.flex}>
              <Text variant="body" raw numberOfLines={1}>
                {sug.street ?? sug.label}
              </Text>
              <Text variant="caption" color="textMuted" raw numberOfLines={1}>
                {[sug.postalCode, sug.city].filter(Boolean).join(' ')} · {tr(countryName(sug.country), lang)}
              </Text>
            </View>
          </Tappable>
        ))}
      </View>
    </RevealTarget>
  );
}

/** A free-text address field that suggests full addresses; choosing one writes its whole line. */
export function AddressInput({
  label,
  value,
  onChangeText,
  maxLength,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  maxLength?: number;
  testID: string;
}) {
  const [country] = useState<Country>(deviceCountry);
  const { suggestions, searching, unavailable, picked } = useAddressSuggestions(value, country);
  return (
    <View style={styles.wrap}>
      <Input
        label={label}
        value={value}
        onChangeText={onChangeText}
        autoComplete="street-address"
        autoCorrect={false}
        maxLength={maxLength}
        trailing={searching ? <ActivityIndicator size="small" color={colors.textMuted} /> : undefined}
        helper={unavailable && !suggestions.length ? 'Suggestions indisponibles pour le moment.' : undefined}
        testID={testID}
      />
      <AddressSuggestionList
        suggestions={suggestions}
        revealId={`${testID}-suggestions`}
        testID={`${testID}-suggestions`}
        onChoose={(sug) => {
          picked();
          onChangeText(sug.label);
        }}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.sm },
  flex: { flex: 1 },
  list: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
}));

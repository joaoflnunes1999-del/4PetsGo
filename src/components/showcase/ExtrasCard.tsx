import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Card, Icon, Tappable, Text } from "@/components/ui";
import { EXTRAS, type ExtraKey } from "@/features/extras/extras";
import { useAppStore } from "@/store/useAppStore";
import { colors, radius, spacing } from "@/theme";

/**
 * « Mes extras » (4PetsGo Pro, 03/12/2026): the paid extras the Pet Sitter offers. Extras carry no price here: each is
 * priced in the request, like the stay; compact 2-column grid with the save button beside the title (04/12/2026). In the profile editor, after the presentation (founder's request, 08/12/2026).
 */
export function ExtrasCard() {
  const sitter = useAppStore((s) => s.mySitter);
  const [draft, setDraft] = useState<ExtraKey[]>();
  const [saved, setSaved] = useState(false);
  if (!sitter) return null;
  const extras = draft ?? sitter.extras ?? [];
  const toggle = (k: ExtraKey) => {
    setSaved(false);
    setDraft(
      extras.includes(k) ? extras.filter((x) => x !== k) : [...extras, k],
    );
  };
  const changed =
    draft !== undefined &&
    [...draft].sort().join() !== [...(sitter.extras ?? [])].sort().join();

  return (
    <Card style={styles.extrasCard} testID="showcase-extras">
      <View style={styles.row}>
        <Text variant="title" style={styles.flex}>
          Mes extras
        </Text>
        <Button
          label="Enregistrer"
          size="sm"
          fullWidth={false}
          onPress={() => {
            useAppStore
              .getState()
              .updateMySitter({
                extras: EXTRAS.map((e) => e.key).filter((k) =>
                  extras.includes(k),
                ),
              });
            setDraft(undefined);
            setSaved(true);
          }}
          disabled={!changed}
          testID="showcase-extras-save"
        />
      </View>
      <Text variant="caption" color="textMuted">
        Le propriétaire choisit ses extras dans sa demande et propose un prix
        pour chacun, comme pour la garde. Vous répondez avec vos prix.
      </Text>
      <View style={styles.extrasGrid}>
        {EXTRAS.map((e) => {
          const on = extras.includes(e.key);
          return (
            <Tappable
              key={e.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={e.label}
              onPress={() => toggle(e.key)}
              style={[styles.extra, on && styles.extraOn]}
              testID={`showcase-extra-${e.key}`}
            >
              <Icon name={e.icon} size={18} color="primary" />
              <View style={styles.flex}>
                <Text variant="label" numberOfLines={2}>
                  {e.label}
                </Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {e.kind === "unit"
                    ? "Payé à l’unité"
                    : "Un prix pour tout le séjour"}
                </Text>
              </View>
              <Icon
                name={on ? "check-circle" : "circle"}
                size={18}
                color={on ? "primary" : "textSubtle"}
              />
            </Tappable>
          );
        })}
      </View>
      {saved ? (
        <Text variant="caption" color="success" testID="showcase-extras-saved">
          Extras enregistrés.
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  flex: { flex: 1 },
  extrasCard: { gap: spacing.sm },
  extrasGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.xs,
  },
  extra: {
    width: "49%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  extraOn: {
    borderColor: colors.primary,
    backgroundColor: colors.brandSurface,
  },
});

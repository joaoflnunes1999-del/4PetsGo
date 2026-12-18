import { useState } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Button, Icon, Sheet, Text } from '@/components/ui';
import type { PetProfile } from '@/domain/types';
import { doseText, routeText } from '@/features/care/careSheet';
import { colors, concentricRadius, layout, radius, spacing, themedStyles } from '@/theme';

type Done = { ok: true } | { ok: false; error: string };

/** The attestation (version `ATTESTATION_VERSION`). ⚠️ À valider par un juriste. */
function attestation(pet: string): { title: string; body: string }[] {
  return [
    {
      title: '1. Vos informations.',
      body: `Je déclare que la fiche de soins de ${pet} est exacte, complète et à jour : médicaments, quantités, unités, horaires, façon de les donner, allergies et soins particuliers.`,
    },
    {
      title: '2. Doses.',
      body: 'Les quantités indiquées sont celles prescrites par mon vétérinaire. Je les ai vérifiées, unité comprise. En cas de doute, je demande à mon vétérinaire avant de signer.',
    },
    {
      title: '3. Sans médicament.',
      body: `Quand j’ai répondu « Non », je déclare que ${pet} ne prend aucun médicament, n’a aucune allergie connue ou ne demande aucun soin particulier, selon la question.`,
    },
    {
      title: '4. Le rôle de 4PetsGo.',
      body: '4PetsGo transmet la fiche telle que je l’ai écrite, sans la vérifier ni la modifier. 4PetsGo n’est pas vétérinaire et ne donne aucun avis médical.',
    },
    {
      title: '5. Le Pet Sitter.',
      body: 'Le Pet Sitter suit la fiche signée. Il n’est pas responsable d’une erreur ou d’un oubli de ma part dans la fiche (dose, unité, horaire, allergie). En cas d’urgence, il contacte mon vétérinaire ou le vétérinaire le plus proche et me prévient.',
    },
    {
      title: '6. Mises à jour.',
      body: 'Je mets la fiche à jour dès qu’un traitement change. Toute modification demande une nouvelle signature. Le Pet Sitter d’une mission voit la dernière fiche signée.',
    },
    {
      title: '7. Signature.',
      body: 'En touchant « Je signe », je signe cette fiche électroniquement. 4PetsGo garde comme preuve une copie exacte de la fiche, avec la date et l’heure de ma signature.',
    },
  ];
}

/**
 * Signing the care sheet (founder's request of 09/12/2026): the attestation must be read to the end before
 * « Je signe »; then a last message with the doses, and « Je signe » again. Mounted afresh at each opening
 * (`key`), so it always starts at the attestation.
 */
export function CareSignSheet({
  visible,
  onClose,
  pet,
  care,
  onSign,
}: {
  visible: boolean;
  onClose: () => void;
  pet: string;
  care: PetProfile['care'];
  onSign: () => Promise<Done>;
}) {
  const [step, setStep] = useState<'read' | 'confirm'>('read');
  const [atEnd, setAtEnd] = useState(false);
  const [boxH, setBoxH] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 24) setAtEnd(true);
  };
  const sign = async () => {
    setBusy(true);
    setError(undefined);
    const r = await onSign();
    setBusy(false);
    if (!r.ok) setError(r.error);
  };
  const none = !care.medications.length && !care.allergies && !care.specialCare && !care.healthConditions;

  return (
    <Sheet visible={visible} onClose={onClose} title={step === 'read' ? 'Attestation de la fiche de soins' : undefined}>
      {step === 'read' ? (
        <>
          <ScrollView
            style={styles.box}
            contentContainerStyle={styles.boxContent}
            onScroll={onScroll}
            scrollEventThrottle={64}
            onLayout={(e) => setBoxH(e.nativeEvent.layout.height)}
            // Short enough to be read without scrolling: it counts as read.
            onContentSizeChange={(_w, h) => boxH && h <= boxH + 4 && setAtEnd(true)}
            nestedScrollEnabled
            testID="care-attestation">
            {attestation(pet).map((s) => (
              <Text key={s.title} variant="callout">
                <Text variant="callout" style={styles.strong}>
                  {s.title}
                </Text>{' '}
                {s.body}
              </Text>
            ))}
          </ScrollView>
          {!atEnd ? (
            <View style={styles.hint}>
              <Icon name="chevrons-down" size={16} color="textMuted" />
              <Text variant="caption" color="textMuted">
                Faites défiler jusqu’en bas pour signer
              </Text>
            </View>
          ) : null}
          <Button label="Je signe" icon="edit-3" disabled={!atEnd} onPress={() => setStep('confirm')} testID="care-sign-read" />
        </>
      ) : (
        <View style={styles.confirm} testID="care-sign-confirm-step">
          <View style={styles.bang}>
            <Text variant="displayS" color="warning">
              !
            </Text>
          </View>
          <Text variant="title" style={styles.center}>
            {`Une fiche bien remplie protège ${pet}`}
          </Text>
          <Text variant="callout" color="textMuted" style={styles.center}>
            Il est important que cette fiche soit bien remplie pour le bien-être de votre animal.
          </Text>
          {none ? null : (
            <Text variant="callout" color="textMuted" style={styles.center}>
              Vérifiez une dernière fois chaque quantité et son unité.
            </Text>
          )}
          {none ? (
            <Text variant="callout" style={styles.recap}>
              {`Je confirme que ${pet} ne prend aucun médicament, n’a aucune allergie et ne demande aucun soin particulier.`}
            </Text>
          ) : (
            <View style={styles.recap}>
              {care.medications.map((m) => (
                <View key={m.id} testID={`care-recap-${m.id}`}>
                  <Text variant="callout" raw>
                    <Text variant="callout" style={styles.strong} raw>
                      {m.name}
                    </Text>
                    {' · '}
                    <Text variant="callout" style={styles.strong}>
                      {doseText(m)}
                    </Text>
                    {' · '}
                    <Text variant="callout">{routeText(m.route)}</Text>
                  </Text>
                  <Text variant="caption" color="textMuted" raw>
                    {m.schedule}
                  </Text>
                </View>
              ))}
              <Text variant="caption" color="textMuted">
                {`Allergies : ${care.allergies ? care.allergies : 'aucune'} · Soins particuliers : ${care.specialCare || care.healthConditions ? 'oui' : 'aucun'}`}
              </Text>
            </View>
          )}
          {error ? (
            <Text variant="callout" color="danger" testID="care-sign-error">
              {error}
            </Text>
          ) : null}
          <Button label="Je signe" icon="edit-3" loading={busy} onPress={sign} testID="care-sign-confirm" />
          <Button label="Revoir la fiche" variant="ghost" onPress={onClose} testID="care-sign-back" />
        </View>
      )}
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  box: { maxHeight: 300, borderRadius: concentricRadius(radius.xl, layout.screenPadding), borderWidth: 1, borderColor: colors.border, backgroundColor: colors.field },
  boxContent: { padding: spacing.md, gap: spacing.md },
  strong: { fontWeight: '700' },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  confirm: { gap: spacing.md, alignItems: 'stretch' },
  bang: {
    alignSelf: 'center',
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warningSoft,
  },
  center: { textAlign: 'center' },
  recap: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.field },
}));

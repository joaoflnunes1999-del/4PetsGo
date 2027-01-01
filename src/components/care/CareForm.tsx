import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';

import { AddressInput } from '@/components/onboarding/AddressSuggestions';
import { PhoneInput } from '@/components/onboarding/PhoneInput';
import { Button, Card, Chip, Icon, Input, RevealTarget, Text, Tappable } from '@/components/ui';
import type { CareFile, Medication } from '@/domain/types';
import {
  MAX_CARE_FILES,
  MAX_MEDS,
  MED_ROUTES,
  MED_UNITS,
  careFileError,
  formatQuantity,
  parseQuantity,
  sizeText,
  type CareForm as Form,
} from '@/features/care/careSheet';
import { defaultDialIso, dialFor, phoneValue, splitPhone } from '@/features/account/signup';
import { useLanguage } from '@/i18n';
import { newId } from '@/store/ids';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';

type Props = {
  petName: string;
  form: Form;
  onChange: (form: Form) => void;
  files: CareFile[];
  onFilesChange: (files: CareFile[]) => void;
};

/** A care sheet phone with the country's dialling code; stored in E.164 (founder's request of 01/01/2027). */
function CarePhone({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  const language = useLanguage();
  const addressCountry = useAppStore((s) => s.myAddress?.country);
  const [initial] = useState(() => splitPhone(value, defaultDialIso({ addressCountry, language })));
  const [iso, setIso] = useState(initial.iso);
  const [typed, setTyped] = useState(initial.national);
  const write = (nextIso: string, nextTyped: string) => onChange(phoneValue(dialFor(nextIso), nextTyped));
  return (
    <PhoneInput
      label={label}
      dialIso={iso}
      onDialChange={(next) => {
        setIso(next);
        write(next, typed);
      }}
      value={typed}
      onChangeText={(t) => {
        setTyped(t);
        write(iso, t);
      }}
      testID={testID}
    />
  );
}

/** One yes / no question of the care sheet. */
function Question({ title, no, value, onChange, testID }: { title: string; no: string; value?: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <View style={styles.question}>
      <Text variant="title">{title}</Text>
      <View style={styles.chips}>
        <Chip label={no} selected={value === false} onPress={() => onChange(false)} testID={`${testID}-no`} />
        <Chip label="Oui" selected={value === true} onPress={() => onChange(true)} testID={`${testID}-yes`} />
      </View>
    </View>
  );
}

/** The care sheet's questions (09/12/2026): medications with explicit doses, allergies, special care, prescriptions. */
export function CareForm({ petName, form, onChange, files, onFilesChange }: Props) {
  // The quantity as typed (« 1, » on the way to « 1,5 »); the form keeps the number.
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(form.medications.map((m) => [m.id!, m.quantity ? formatQuantity(m.quantity) : ''])),
  );
  const [fileError, setFileError] = useState<string>();

  const set = (patch: Partial<Form>) => onChange({ ...form, ...patch });
  const setMed = (id: string, patch: Partial<Medication>) => set({ medications: form.medications.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  const addMed = () => set({ medications: [...form.medications, { id: newId('med'), name: '', schedule: '' }] });

  const answerMeds = (v: boolean) => {
    // « Oui » opens a first medication to fill in.
    if (v && !form.medications.length) set({ answers: { ...form.answers, meds: true }, medications: [{ id: newId('med'), name: '', schedule: '' }] });
    else set({ answers: { ...form.answers, meds: v } });
  };

  const addFile = (f: CareFile) => {
    const error = careFileError(f, files.length);
    setFileError(error);
    if (!error) onFilesChange([...files, f]);
  };
  const sizeOf = async (uri: string, size?: number) => size ?? (await (await fetch(uri)).blob()).size;
  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    const mime = a.mimeType && a.mimeType !== 'image/jpg' ? a.mimeType : 'image/jpeg';
    addFile({ id: newId('rx'), name: a.fileName ?? 'ordonnance.jpg', mime, size: await sizeOf(a.uri, a.fileSize), uri: a.uri });
  };
  const pickPdf = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    addFile({ id: newId('rx'), name: a.name, mime: a.mimeType ?? 'application/pdf', size: await sizeOf(a.uri, a.size), uri: a.uri });
  };

  return (
    <View style={styles.wrap}>
      <RevealTarget id="careMeds">
        <Question title="Prend-il des médicaments ?" no="Non, aucun" value={form.answers.meds} onChange={answerMeds} testID="care-meds" />
      </RevealTarget>
      {form.answers.meds ? (
      <RevealTarget id="careMedList">
      <View style={styles.wrap}>
      {form.answers.meds
        ? form.medications.map((m, i) => {
            const typed = qty[m.id!] ?? '';
            return (
              <Card key={m.id} tone="muted" style={styles.med} testID={`care-med-${i}`}>
                <View style={styles.medHeader}>
                  <Text variant="bodyStrong" style={styles.flex}>
                    {`Médicament ${i + 1}`}
                  </Text>
                  <Tappable
                    accessibilityRole="button"
                    accessibilityLabel={`Retirer le médicament ${i + 1}`}
                    onPress={() => set({ medications: form.medications.filter((x) => x.id !== m.id) })}
                    testID={`care-med-${i}-remove`}>
                    <Icon name="trash-2" color="textMuted" />
                  </Tappable>
                </View>
                <Input
                  label="Nom du médicament *"
                  value={m.name ?? ''}
                  onChangeText={(t) => setMed(m.id!, { name: t })}
                  placeholder="Ex. Insuline Caninsulin"
                  maxLength={100}
                  testID={`care-med-${i}-name`}
                />
                <Input
                  label="Quantité *"
                  value={typed}
                  onChangeText={(t) => {
                    setQty({ ...qty, [m.id!]: t });
                    setMed(m.id!, { quantity: parseQuantity(t) });
                  }}
                  keyboardType="decimal-pad"
                  placeholder="Ex. 8"
                  error={typed.trim() && !parseQuantity(typed) ? 'Un nombre plus grand que 0' : undefined}
                  testID={`care-med-${i}-qty`}
                />
                <Text variant="label" color="textMuted">
                  Unité *
                </Text>
                <View style={styles.chips}>
                  {MED_UNITS.map((u) => (
                    <Chip key={u.value} label={u.label} selected={m.unit === u.value} onPress={() => setMed(m.id!, { unit: u.value })} testID={`care-med-${i}-unit-${u.value}`} />
                  ))}
                </View>
                <Text variant="label" color="textMuted">
                  Comment *
                </Text>
                <View style={styles.chips}>
                  {MED_ROUTES.map((r) => (
                    <Chip key={r.value} label={r.label} selected={m.route === r.value} onPress={() => setMed(m.id!, { route: r.value })} testID={`care-med-${i}-route-${r.value}`} />
                  ))}
                </View>
                <Input
                  label="Quand *"
                  value={m.schedule ?? ''}
                  onChangeText={(t) => setMed(m.id!, { schedule: t })}
                  placeholder="Ex. Matin et soir, après le repas"
                  maxLength={200}
                  testID={`care-med-${i}-when`}
                />
              </Card>
            );
          })
        : null}
      {form.answers.meds && form.medications.length < MAX_MEDS ? (
        <Button label="Ajouter un médicament" icon="plus" variant="secondary" onPress={addMed} testID="care-med-add" />
      ) : null}
      </View>
      </RevealTarget>
      ) : null}

      <RevealTarget id="careAllergies">
      <Question
        title="A-t-il des allergies ?"
        no="Non, aucune"
        value={form.answers.allergies}
        onChange={(v) => set({ answers: { ...form.answers, allergies: v } })}
        testID="care-allergies"
      />
      </RevealTarget>
      {form.answers.allergies ? (
        <RevealTarget id="careAllergiesText">
        <Input
          label="Ses allergies *"
          value={form.allergies}
          onChangeText={(t) => set({ allergies: t })}
          placeholder="Ex. poulet, pollen, piqûres d’abeille"
          maxLength={1000}
          multiline
          testID="care-allergies-text"
        />
        </RevealTarget>
      ) : null}

      <RevealTarget id="careSpecial">
      <Question
        title="Soins particuliers ?"
        no="Non, aucun"
        value={form.answers.special}
        onChange={(v) => set({ answers: { ...form.answers, special: v } })}
        testID="care-special"
      />
      </RevealTarget>
      {form.answers.special ? (
        <RevealTarget id="careSpecialText">
        <View style={styles.wrap}>
          <Input
            label="Soins particuliers"
            value={form.specialCare}
            onChangeText={(t) => set({ specialCare: t })}
            placeholder="Ex. régime, collerette, ne pas monter les escaliers"
            maxLength={2000}
            multiline
            testID="care-special-text"
          />
          <Input
            label="Maladies ou problèmes de santé connus"
            value={form.healthConditions}
            onChangeText={(t) => set({ healthConditions: t })}
            placeholder="Ex. diabète, épilepsie, arthrose"
            maxLength={1000}
            multiline
            testID="care-conditions-text"
          />
        </View>
        </RevealTarget>
      ) : null}

      <View style={styles.question} testID="care-emergency">
        <Text variant="title">En cas d’urgence</Text>
        <Input label="Vétérinaire habituel" value={form.vetName} onChangeText={(t) => set({ vetName: t })} maxLength={100} testID="care-vet-name" />
        <RevealTarget id="careVetPhone">
          <CarePhone label="Téléphone du vétérinaire" value={form.vetPhone} onChange={(v) => set({ vetPhone: v })} testID="care-vet-phone" />
        </RevealTarget>
        <AddressInput label="Adresse du vétérinaire (facultatif)" value={form.vetAddress} onChangeText={(t) => set({ vetAddress: t })} maxLength={300} testID="care-vet-address" />
        <RevealTarget id="careEmergencyName">
        <Input
          label="Contact d’urgence (nom)"
          value={form.emergencyName}
          onChangeText={(t) => set({ emergencyName: t })}
          placeholder="Ex. Marie, ma sœur"
          maxLength={100}
          testID="care-emergency-name"
        />
        </RevealTarget>
        <RevealTarget id="careEmergencyPhone">
          <CarePhone label="Téléphone du contact d’urgence" value={form.emergencyPhone} onChange={(v) => set({ emergencyPhone: v })} testID="care-emergency-phone" />
        </RevealTarget>
        <RevealTarget id="careLimit">
        <Input
          label="Soins urgents si je ne réponds pas : jusqu’à (montant)"
          value={form.emergencyLimit}
          onChangeText={(t) => set({ emergencyLimit: t.replace(/\D/g, '') })}
          keyboardType="number-pad"
          placeholder="0 = toujours me joindre d’abord"
          maxLength={5}
          testID="care-emergency-limit"
        />
        </RevealTarget>
        <Text variant="caption" color="textMuted">
          Les frais vétérinaires restent à votre charge. 4PetsGo ne fournit pas d’assurance.
        </Text>
      </View>

      <View style={styles.question}>
        <Text variant="title">Ordonnance du vétérinaire</Text>
        <Text variant="callout" color="textMuted">
          {`Facultatif, mais recommandé : le Pet Sitter la verra avec la fiche de ${petName}.`}
        </Text>
        {files.map((f) => (
          <View key={f.id} style={styles.file} testID={`care-file-${f.id}`}>
            <View style={styles.fileIcon}>
              <Icon name={f.mime === 'application/pdf' ? 'file-text' : 'image'} size={18} color="primary" />
            </View>
            <View style={styles.flex}>
              <Text variant="callout" numberOfLines={1} raw>
                {f.name}
              </Text>
              <Text variant="caption" color="textMuted">
                {`${f.mime === 'application/pdf' ? 'PDF' : 'Photo'} · ${sizeText(f.size)}`}
              </Text>
            </View>
            <Tappable accessibilityRole="button" onPress={() => onFilesChange(files.filter((x) => x.id !== f.id))} testID={`care-file-remove-${f.id}`}>
              <Text variant="callout" color="danger">
                Retirer
              </Text>
            </Tappable>
          </View>
        ))}
        {files.length < MAX_CARE_FILES ? (
          <View style={styles.chips}>
            <Button label="Photo" icon="camera" variant="secondary" size="sm" onPress={pickPhoto} testID="care-file-photo" />
            <Button label="PDF" icon="file-text" variant="secondary" size="sm" onPress={pickPdf} testID="care-file-pdf" />
          </View>
        ) : null}
        <Text variant="caption" color={fileError ? 'danger' : 'textMuted'}>
          {fileError ?? 'Image ou PDF, 10 Mo au plus. Ajouter ou retirer une ordonnance demande une nouvelle signature.'}
        </Text>
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.lg },
  question: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  med: { gap: spacing.sm },
  medHeader: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, gap: spacing.xxs },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  fileIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
}));

import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Badge, Button, Card, Input, Sheet, Text } from '@/components/ui';
import type { CareFile } from '@/domain/types';
import { careFileError } from '@/features/care/careSheet';
import {
  currentDocument,
  daysLeft,
  DOCUMENT_HINTS,
  DOCUMENT_KINDS,
  DOCUMENT_LABELS,
  expiryState,
  parseExpiry,
  type DocumentKind,
  type ProDocument,
} from '@/features/documents/documents';
import { useT } from '@/i18n';
import { toIsoDay } from '@/lib/dates';
import { useDocumentStore } from '@/store/documents';
import { useAppStore } from '@/store/useAppStore';
import { spacing, themedStyles } from '@/theme';

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** The reminder of a document 30 and 7 days before its end, and once it has ended (`undefined` while fine). */
export function useExpiryText() {
  const t = useT();
  return (doc: ProDocument, today: string): string | undefined => {
    const state = expiryState(doc.expiresOn, today);
    const label = t(DOCUMENT_LABELS[doc.kind]);
    if (state === 'expired') return t('{0} : fin de validité dépassée. Ajoutez le nouveau justificatif.').replace('{0}', label);
    if (state === 'ok') return undefined;
    return t('{0} : fin de validité dans {1} jours. Pensez à ajouter le nouveau.')
      .replace('{0}', label)
      .replace('{1}', String(daysLeft(doc.expiresOn, today)));
  };
}

/** The reminders of my current documents (none for a refused one: it shows its reason instead). */
export function documentReminders(docs: ProDocument[], today: string, text: (d: ProDocument, today: string) => string | undefined): string[] {
  return DOCUMENT_KINDS.map((k) => currentDocument(docs, k))
    .filter((d): d is ProDocument => !!d && d.status !== 'refused')
    .map((d) => text(d, today))
    .filter((s): s is string => !!s);
}

/**
 * « Mes justificatifs » (legal review, block B2, mock-up approved by the founder on 31/12/2026), under « Mon statut » in
 * the profile editor, professionals only: the civil liability insurance and the qualification, each with its expiry
 * date and its status; private files, validated by 4PetsGo. Both validated and valid, with the business verified,
 * give the badge « Professionnel vérifié ».
 */
export function DocumentsCard() {
  const t = useT();
  const sitter = useAppStore((s) => s.mySitter);
  const docs = useDocumentStore((s) => s.docs);
  const load = useDocumentStore((s) => s.load);
  const [adding, setAdding] = useState(false);
  const expiryText = useExpiryText();
  useEffect(() => {
    void load();
  }, [load]);
  if (sitter?.sitterStatus !== 'professional') return null;
  const today = toIsoDay(new Date());
  return (
    <Card style={styles.card} testID="edit-documents">
      <Text variant="title">Mes justificatifs</Text>
      {DOCUMENT_KINDS.map((kind) => {
        const doc = currentDocument(docs, kind);
        const reminder = doc && doc.status !== 'refused' ? expiryText(doc, today) : undefined;
        return (
          <View key={kind} style={styles.doc} testID={`document-${kind}`}>
            <View style={styles.line}>
              <Text variant="bodyStrong" style={styles.flex}>
                {DOCUMENT_LABELS[kind]}
              </Text>
              {doc ? (
                <Badge
                  label={doc.status === 'validated' ? 'Validé' : doc.status === 'refused' ? 'Refusé' : 'En attente'}
                  tone={doc.status === 'validated' ? 'success' : doc.status === 'refused' ? 'danger' : 'muted'}
                  icon={doc.status === 'validated' ? 'check' : undefined}
                />
              ) : (
                <Badge label="À ajouter" tone="warning" />
              )}
            </View>
            <Text variant="caption" color="textMuted" raw>
              {doc ? `${t(DOCUMENT_HINTS[kind])} · ${t('valable jusqu’au {0}').replace('{0}', dmy(doc.expiresOn))}` : t(DOCUMENT_HINTS[kind])}
            </Text>
            {doc?.status === 'refused' && doc.refusalReason ? (
              <Text variant="caption" color="danger" raw testID={`document-${kind}-refusal`}>
                {`${t('Motif')} : ${doc.refusalReason}`}
              </Text>
            ) : null}
            {reminder ? (
              <Text variant="caption" color="danger" raw testID={`document-${kind}-reminder`}>
                {reminder}
              </Text>
            ) : null}
          </View>
        );
      })}
      <Card tone="muted" style={styles.notice}>
        <Text variant="caption">Fichiers privés : visibles seulement par vous et par 4PetsGo, jamais par les propriétaires. Effacés 3 mois après leur fin de validité.</Text>
      </Card>
      <Button label="Ajouter un justificatif" variant="secondary" onPress={() => setAdding(true)} testID="documents-add" />
      <AddDocumentSheet visible={adding} onClose={() => setAdding(false)} />
    </Card>
  );
}

function AddDocumentSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const add = useDocumentStore((s) => s.add);
  const [kind, setKind] = useState<DocumentKind>('insurance');
  const [file, setFile] = useState<CareFile>();
  const [date, setDate] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const today = toIsoDay(new Date());
  const expiresOn = parseExpiry(date, today);

  const close = () => {
    setFile(undefined);
    setDate('');
    setError(undefined);
    onClose();
  };
  const choose = (f: CareFile) => {
    const e = careFileError(f, 0);
    setError(e);
    setFile(e ? undefined : f);
  };
  const sizeOf = async (uri: string, size?: number) => size ?? (await (await fetch(uri)).blob()).size;
  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    const mime = a.mimeType && a.mimeType !== 'image/jpg' ? a.mimeType : 'image/jpeg';
    choose({ id: `doc_${Date.now()}`, name: a.fileName ?? 'justificatif.jpg', mime, size: await sizeOf(a.uri, a.fileSize), uri: a.uri });
  };
  const pickPdf = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    choose({ id: `doc_${Date.now()}`, name: a.name, mime: a.mimeType ?? 'application/pdf', size: await sizeOf(a.uri, a.size), uri: a.uri });
  };
  const send = async () => {
    if (!file || !expiresOn) return;
    setBusy(true);
    const r = await add(kind, file, expiresOn);
    setBusy(false);
    if (r.ok) close();
    else setError(r.error);
  };

  return (
    <Sheet visible={visible} onClose={close} title="Ajouter un justificatif">
      <View style={styles.kinds}>
        {DOCUMENT_KINDS.map((k) => (
          <Button
            key={k}
            label={DOCUMENT_LABELS[k]}
            variant={kind === k ? 'primary' : 'secondary'}
            size="sm"
            fullWidth={false}
            style={styles.flex}
            onPress={() => setKind(k)}
            testID={`documents-kind-${k}`}
          />
        ))}
      </View>
      <Text variant="caption" color="textMuted">
        {DOCUMENT_HINTS[kind]}
      </Text>
      <View style={styles.kinds}>
        <Button label="Photo" icon="image" variant="secondary" size="sm" fullWidth={false} style={styles.flex} onPress={pickPhoto} testID="documents-photo" />
        <Button label="PDF" icon="file-text" variant="secondary" size="sm" fullWidth={false} style={styles.flex} onPress={pickPdf} testID="documents-pdf" />
      </View>
      {file ? (
        <Text variant="callout" raw testID="documents-file">
          {file.name}
        </Text>
      ) : null}
      <Input
        label="Fin de validité"
        placeholder="JJ/MM/AAAA"
        value={date}
        onChangeText={setDate}
        maxLength={10}
        keyboardType="numbers-and-punctuation"
        error={date.length >= 8 && !expiresOn ? 'Date valide à partir d’aujourd’hui, 10 ans au plus.' : undefined}
        testID="documents-expiry"
      />
      {error ? (
        <Text variant="callout" color="danger">
          {error}
        </Text>
      ) : null}
      <Button label="Envoyer" disabled={!file || !expiresOn} loading={busy} onPress={send} testID="documents-send" />
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.sm },
  doc: { gap: spacing.xxs },
  line: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm },
  flex: { flex: 1 },
  notice: { padding: spacing.sm },
  kinds: { flexDirection: 'row' as const, gap: spacing.sm },
}));

/**
 * The in-app reminder of a professional's documents (B2: 30 and 7 days before their end, then once ended), at the top
 * of Demandes; « Mettre à jour » opens the profile editor. Nothing while everything is fine.
 */
export function DocumentsReminder() {
  const sitter = useAppStore((s) => s.mySitter);
  const docs = useDocumentStore((s) => s.docs);
  const load = useDocumentStore((s) => s.load);
  const expiryText = useExpiryText();
  useEffect(() => {
    if (sitter?.sitterStatus === 'professional') void load();
  }, [load, sitter?.sitterStatus]);
  if (sitter?.sitterStatus !== 'professional') return null;
  const lines = documentReminders(docs, toIsoDay(new Date()), expiryText);
  if (!lines.length) return null;
  return (
    <Card tone="muted" style={styles.card} testID="documents-reminder">
      <Text variant="bodyStrong">Mes justificatifs</Text>
      {lines.map((l) => (
        <Text key={l} variant="callout" raw>
          {l}
        </Text>
      ))}
      <Button label="Mettre à jour" variant="secondary" size="sm" onPress={() => router.push('/profile/edit')} testID="documents-reminder-open" />
    </Card>
  );
}

import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Section } from '@/components/admin/AdminParts';
import { Button, Card, Input, Text } from '@/components/ui';
import { DOCUMENT_HINTS, DOCUMENT_LABELS } from '@/features/documents/documents';
import { adminDocumentUrl, adminReviewDocument, fetchAdminDocuments, type AdminDocument } from '@/lib/admin';
import { spacing, themedStyles } from '@/theme';

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/**
 * « Justificatifs à valider » (legal review, block B2, admin only, French only): each waiting insurance or qualification,
 * its file through a link of 10 minutes, « Valider » or « Refuser… » with a reason the Pet Sitter reads.
 */
export function DocumentsSection() {
  const [docs, setDocs] = useState<AdminDocument[]>();
  const [error, setError] = useState<string>();
  const load = async () => {
    const r = await fetchAdminDocuments('pending');
    if (r.ok) setDocs(r.value);
    else setError(r.error);
  };
  useEffect(() => {
    let alive = true;
    fetchAdminDocuments('pending').then((r) => alive && (r.ok ? setDocs(r.value) : setError(r.error)));
    return () => {
      alive = false;
    };
  }, []);
  return (
    <DocumentsList
      docs={docs}
      error={error}
      onOpen={async (path) => {
        const url = await adminDocumentUrl(path);
        if (url) void Linking.openURL(url);
        else setError('Le fichier n’a pas pu être ouvert.');
      }}
      onReview={async (id, validate, reason) => {
        const r = await adminReviewDocument(id, validate, reason);
        if (r.ok) await load();
        return r.ok ? undefined : r.error;
      }}
    />
  );
}

type Review = (id: string, validate: boolean, reason?: string) => Promise<string | undefined>;

/** The list itself (data given). */
export function DocumentsList({ docs, error, onOpen, onReview }: { docs?: AdminDocument[]; error?: string; onOpen: (path: string) => void; onReview: Review }) {
  return (
    <Section title={docs ? `Justificatifs à valider (${docs.length})` : 'Justificatifs à valider'} testID="admin-documents">
      {!docs && !error ? (
        <Text variant="callout" color="textMuted">
          Chargement…
        </Text>
      ) : null}
      {error ? (
        <Text variant="callout" color="danger">
          {error}
        </Text>
      ) : null}
      {docs && !docs.length ? (
        <Text variant="callout" color="textMuted" testID="admin-documents-empty">
          Aucun justificatif en attente.
        </Text>
      ) : null}
      {docs?.map((d) => <DocumentRow key={d.id} doc={d} onOpen={onOpen} onReview={onReview} />)}
    </Section>
  );
}

function DocumentRow({ doc, onOpen, onReview }: { doc: AdminDocument; onOpen: (path: string) => void; onReview: Review }) {
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const review = async (validate: boolean) => {
    setBusy(true);
    setError(await onReview(doc.id, validate, validate ? undefined : reason.trim()));
    setBusy(false);
  };
  return (
    <Card tone="muted" style={styles.row} testID={`admin-document-${doc.id}`}>
      <Text variant="bodyStrong" raw>
        {`@${doc.handle ?? 'membre'} · ${DOCUMENT_LABELS[doc.kind]} · valable jusqu’au ${dmy(doc.expires_on)}`}
      </Text>
      <Text variant="caption" color="textMuted" raw>
        {`${DOCUMENT_HINTS[doc.kind]} · ${doc.file_name} · ${doc.business_verified ? 'Entreprise vérifiée' : 'Entreprise pas encore vérifiée'}`}
      </Text>
      <View style={styles.actions}>
        <Button label="Ouvrir le fichier" variant="secondary" size="sm" fullWidth={false} onPress={() => onOpen(doc.path)} testID={`admin-document-open-${doc.id}`} />
        <Button label="Valider" size="sm" fullWidth={false} loading={busy && !refusing} onPress={() => review(true)} testID={`admin-document-validate-${doc.id}`} />
        <Button label="Refuser…" variant="secondary" size="sm" fullWidth={false} onPress={() => setRefusing(true)} testID={`admin-document-refuse-${doc.id}`} />
      </View>
      {refusing ? (
        <View style={styles.refuse}>
          <Input label="Motif (lu par le Pet Sitter)" value={reason} onChangeText={setReason} maxLength={300} />
          <Button label="Refuser" variant="danger" size="sm" disabled={!reason.trim()} loading={busy} onPress={() => review(false)} testID={`admin-document-refuse-send-${doc.id}`} />
        </View>
      ) : null}
      {error ? (
        <Text variant="callout" color="danger">
          {error}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = themedStyles(() => ({
  row: { gap: spacing.xs },
  actions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs },
  refuse: { gap: spacing.xs },
}));

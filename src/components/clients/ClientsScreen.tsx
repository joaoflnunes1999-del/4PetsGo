import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ProBadge } from '@/components/pro/ProBadge';
import { ProLocked } from '@/components/pro/ProLocked';
import { useWalletLines } from '@/components/wallet/useWalletLines';
import { Button, Card, EmptyState, Icon, Input, Screen, Sheet, Tappable, Text } from '@/components/ui';
import { canInvite, clientsFrom, type Client } from '@/features/clients/clients';
import { formatMoney } from '@/features/pricing/pricing';
import { isProActive } from '@/features/pro/pro';
import { formatDay } from '@/lib/dates';
import { inviteClientRemote, saveClientNote } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

const INVITE_DAYS = 30;
const PERKS = [
  'Tous vos clients et leurs animaux, au même endroit',
  'Vos notes privées sur chaque client',
  'Proposer une nouvelle garde à un client en un geste',
];

/** Last invitation still inside the 30 days during which a client cannot be invited again. */
const recentInvite = (at?: string) => (at && Date.now() - Date.parse(at) < INVITE_DAYS * 86_400_000 ? at : undefined);

/**
 * « Mes clients » (4PetsGo Pro, founder's decision of 03/12/2026): the Owners the Pet Sitter has worked with, a
 * private note on each (only they read it), and an invitation to book again through 4PetsGo (once a month).
 */
export function ClientsScreen({ asTab }: { asTab?: boolean }) {
  const frame = asTab ? { hero: { title: 'Mes clients', right: <ProBadge /> } } : { back: true, title: 'Mes clients', headerRight: <ProBadge /> };
  const sitter = useAppStore((s) => s.mySitter);
  const requests = useAppStore((s) => s.requests);
  const notes = useAppStore((s) => s.clientNotes) ?? {};
  const invitedAt = useAppStore((s) => s.clientInvitedAt) ?? {};
  const lines = useWalletLines();
  const [open, setOpen] = useState<Client>();

  if (!sitter) {
    return (
      <Screen {...frame}>
        <EmptyState icon="users" title="Mes clients" body="Réservé aux Pet Sitters." />
      </Screen>
    );
  }
  if (!isProActive(sitter.proUntil)) {
    return (
      <Screen {...frame}>
        <ProLocked title="Mes clients avec 4PetsGo Pro" perks={PERKS} testID="clients-locked" />
      </Screen>
    );
  }
  const clients = clientsFrom(lines, requests);
  return (
    <Screen {...frame}>
      {clients.length === 0 ? (
        <EmptyState icon="users" title="Pas encore de client" body="Vos clients apparaîtront ici dès votre première mission acceptée." />
      ) : (
        <View style={styles.list} testID="clients-list">
          <Text variant="caption" color="textMuted">
            Vos notes sont privées : seul vous les lisez.
          </Text>
          {clients.map((c) => (
            <Tappable key={c.ownerId} accessibilityRole="button" accessibilityLabel={c.name} onPress={() => setOpen(c)} testID={`client-${c.name}`}>
              <Card style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.avatar}>
                    <Icon name="user" size={20} color="primary" />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" raw>
                      {c.name ? `@${c.name}` : '—'}
                    </Text>
                    <Text variant="caption" color="textMuted" raw numberOfLines={1}>
                      {c.pets.join(', ')}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={20} color="textSubtle" />
                </View>
                <View style={styles.facts}>
                  <Fact icon="calendar" text={c.missions === 1 ? '1 mission' : `${c.missions} missions`} />
                  <Fact icon="clock" text={`Dernière : ${formatDay(c.lastDate)}`} />
                  <Fact icon="credit-card" text={c.earned.map((e) => formatMoney(e.cents, e.currency)).join(' · ')} raw />
                </View>
                {notes[c.ownerId] ? (
                  <Text variant="caption" color="textMuted" raw numberOfLines={2} testID={`client-note-preview-${c.name}`}>
                    {notes[c.ownerId]}
                  </Text>
                ) : null}
              </Card>
            </Tappable>
          ))}
        </View>
      )}
      {open ? <ClientSheet client={open} note={notes[open.ownerId] ?? ''} invitedAt={recentInvite(invitedAt[open.ownerId])} onClose={() => setOpen(undefined)} /> : null}
    </Screen>
  );
}

function Fact({ icon, text, raw }: { icon: 'calendar' | 'clock' | 'credit-card'; text: string; raw?: boolean }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={14} color="textMuted" />
      <Text variant="caption" color="textMuted" raw={raw}>
        {text}
      </Text>
    </View>
  );
}

function ClientSheet({ client, note, invitedAt, onClose }: { client: Client; note: string; invitedAt?: string; onClose: () => void }) {
  const t = useT();
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const [draft, setDraft] = useState(note);
  const [busy, setBusy] = useState<'note' | 'invite'>();
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string }>();

  const save = async () => {
    setBusy('note');
    setMessage(undefined);
    try {
      if (live) await saveClientNote(uid!, client.ownerId, draft);
      useAppStore.getState().setClientNote(client.ownerId, draft.trim());
      setMessage({ tone: 'success', text: t('Note enregistrée.') });
    } catch (e) {
      setMessage({ tone: 'danger', text: t((e as Error).message) });
    }
    setBusy(undefined);
  };
  const invite = async () => {
    setBusy('invite');
    setMessage(undefined);
    try {
      const at = live ? await inviteClientRemote(client.ownerId) : new Date().toISOString();
      const s = useAppStore.getState();
      s.setClientData({ invitedAt: { ...s.clientInvitedAt, [client.ownerId]: at } });
      setMessage({ tone: 'success', text: t(`Invitation envoyée. @${client.name} la verra dans ses notifications.`) });
    } catch (e) {
      setMessage({ tone: 'danger', text: t((e as Error).message) });
    }
    setBusy(undefined);
  };

  return (
    <Sheet visible onClose={onClose} title={client.name ? `@${client.name}` : undefined}>
      <View style={styles.sheet} testID="client-sheet">
        <Text variant="callout" raw>
          {client.pets.join(', ')}
        </Text>
        <Text variant="caption" color="textMuted">
          {`Client depuis le ${formatDay(client.firstDate)} · ${client.missions === 1 ? '1 mission' : `${client.missions} missions`}`}
        </Text>
        <Input label="Note privée" value={draft} onChangeText={setDraft} multiline placeholder="Habitudes, accès, préférences…" testID="client-note" />
        <Button label="Enregistrer la note" variant="secondary" onPress={save} loading={busy === 'note'} disabled={draft.trim() === note.trim()} testID="client-note-save" />
        <View style={styles.divider} />
        <Text variant="bodyStrong">Proposer une nouvelle garde</Text>
        <Text variant="caption" color="textMuted">
          Le client reçoit une invitation dans 4PetsGo et peut vous envoyer une demande. Une invitation par mois au plus.
        </Text>
        {invitedAt ? (
          <Text variant="callout" color="textMuted" testID="client-invited">
            {`Invitation envoyée le ${formatDay(invitedAt.slice(0, 10)).replace(/\.$/, '')}.`}
          </Text>
        ) : canInvite(client) ? (
          <Button label="Inviter à réserver" icon="send" onPress={invite} loading={busy === 'invite'} testID="client-invite" />
        ) : (
          <Text variant="callout" color="textMuted">
            Vous pourrez inviter ce client une fois une mission terminée avec lui.
          </Text>
        )}
        {message ? (
          <Text variant="callout" color={message.tone} raw testID="client-message">
            {message.text}
          </Text>
        ) : null}
        {!live ? (
          <Text variant="caption" color="textMuted">
            Mode démo : enregistré sur cet appareil.
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  sheet: { gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});

import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Check } from '@/components/business/StatusStep';
import { Section } from '@/components/admin/AdminParts';
import { TicketBubble } from '@/components/support/TicketParts';
import { Button, Card, Icon, Input, Tappable, Text } from '@/components/ui';
import {
  alertText,
  bugLine,
  bugTitle,
  dmy,
  frTime,
  ticketLine,
  ticketTitle,
  type AdminAlert,
  type AdminTicket,
  type AdminTodo,
  type Facts,
  type TodoBug,
  type TodoTask,
  type TodoTicket,
} from '@/features/admin/todo';
import { kindLabel } from '@/features/support/support';
import {
  adminAddTask,
  adminCloseTicket,
  adminFixError,
  adminNoteTicket,
  adminReplyTicket,
  adminResolveAlert,
  adminSetTask,
  adminSupportFileUrl,
  fetchAdminTicket,
} from '@/lib/admin';
import { colors, radius, spacing, themedStyles } from '@/theme';

type Props = {
  sub: string;
  todo?: AdminTodo;
  /** Reads « À faire » again after an action (the pulses also do, for the others' changes). */
  onChanged: () => void;
  /** Opens another admin place (« Offrir encore » → Outils › Cadeaux, documents, individuals). */
  onOpenTool: (sub: 'gifts' | 'documents' | 'individuals') => void;
};

/**
 * « À faire » (founder's request of 31/12/2026, mock-ups approved; admin only, French only): what the server wrote
 * for the founder, in four sub-tabs. Nothing here goes to a member except the support's replies.
 */
export function TodoSection({ sub, todo, onChanged, onOpenTool }: Props) {
  const [ticket, setTicket] = useState<string>();
  if (!todo)
    return (
      <Text variant="callout" color="textMuted">
        Chargement…
      </Text>
    );
  if (ticket && sub === 'reports') return <TicketDetail id={ticket} onBack={() => setTicket(undefined)} onChanged={onChanged} />;
  switch (sub) {
    case 'reports':
      return <Reports tickets={todo.tickets} onOpen={setTicket} onChanged={onChanged} />;
    case 'bugs':
      return <Bugs bugs={todo.bugs} onChanged={onChanged} />;
    case 'tasks':
      return <Tasks tasks={todo.tasks} onChanged={onChanged} />;
    default:
      return <Alerts todo={todo} onChanged={onChanged} onOpenTool={onOpenTool} />;
  }
}

// ---- Alertes -------------------------------------------------------------------------------------------------------
function Alerts({ todo, onChanged, onOpenTool }: { todo: AdminTodo; onChanged: () => void; onOpenTool: Props['onOpenTool'] }) {
  const gifts = todo.alerts.filter((a) => a.kind !== 'payment_failed');
  const payments = todo.alerts.filter((a) => a.kind === 'payment_failed');
  const nothing = !todo.alerts.length && !todo.checks.documents && !todo.checks.individuals;
  return (
    <>
      {nothing ? (
        <Section title="Alertes" testID="admin-alerts">
          <Text variant="callout" color="textMuted" testID="admin-alerts-empty">
            Rien à faire pour le moment.
          </Text>
        </Section>
      ) : null}
      {gifts.length ? (
        <Section title="Abonnements offerts" testID="admin-alerts">
          {gifts.map((a) => (
            <AlertCard key={a.id} alert={a} onChanged={onChanged} onOffer={() => onOpenTool('gifts')} />
          ))}
        </Section>
      ) : null}
      {payments.length ? (
        <Section title="Paiements" testID="admin-alerts-payments">
          {payments.map((a) => (
            <AlertCard key={a.id} alert={a} onChanged={onChanged} />
          ))}
        </Section>
      ) : null}
      {todo.checks.documents || todo.checks.individuals ? (
        <Section title="À vérifier" testID="admin-checks">
          {todo.checks.documents ? (
            <CheckCard
              title={`${todo.checks.documents} document${todo.checks.documents > 1 ? 's' : ''} à valider`}
              body="Professionnels · qualification et assurance."
              onOpen={() => onOpenTool('documents')}
              testID="admin-check-documents"
            />
          ) : null}
          {todo.checks.individuals ? (
            <CheckCard
              title={`${todo.checks.individuals} particulier${todo.checks.individuals > 1 ? 's' : ''} au-delà des seuils`}
              body="Pas encore contacté."
              onOpen={() => onOpenTool('individuals')}
              testID="admin-check-individuals"
            />
          ) : null}
        </Section>
      ) : null}
    </>
  );
}

function CheckCard({ title, body, onOpen, testID }: { title: string; body: string; onOpen: () => void; testID: string }) {
  return (
    <Card tone="muted" style={styles.card} testID={testID}>
      <Text variant="bodyStrong" raw>
        {title}
      </Text>
      <Text variant="caption" color="textMuted">
        {body}
      </Text>
      <View style={styles.actions}>
        <Button label="Ouvrir" size="sm" fullWidth={false} onPress={onOpen} testID={`${testID}-open`} />
      </View>
    </Card>
  );
}

function AlertCard({ alert, onChanged, onOffer }: { alert: AdminAlert; onChanged: () => void; onOffer?: () => void }) {
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState(alert.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const t = alertText(alert);
  const resolve = async (status: 'done' | 'ignored') => {
    setBusy(true);
    const r = await adminResolveAlert(alert.id, status, note.trim() || undefined);
    setBusy(false);
    if (r.ok) onChanged();
    else setError(r.error);
  };
  return (
    <Card tone="muted" style={styles.card} testID={`admin-alert-${alert.id}`}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={styles.flex} raw>
          {t.title}
        </Text>
        <Text variant="caption" color="textMuted" raw>
          {frTime(alert.created_at)}
        </Text>
      </View>
      <Text variant="callout" raw>
        {t.body}
      </Text>
      {alert.note ? (
        <Text variant="caption" color="textMuted" raw>{`Note : ${alert.note}`}</Text>
      ) : null}
      <View style={styles.actions}>
        {alert.kind === 'gift_ending' ? (
          <>
            <Button label="Offrir encore" size="sm" fullWidth={false} onPress={() => onOffer?.()} testID={`admin-alert-offer-${alert.id}`} />
            <Button label="Laisser finir" variant="secondary" size="sm" fullWidth={false} loading={busy} onPress={() => resolve('done')} testID={`admin-alert-done-${alert.id}`} />
          </>
        ) : (
          <>
            <Button label="Fait" size="sm" fullWidth={false} loading={busy} onPress={() => resolve('done')} testID={`admin-alert-done-${alert.id}`} />
            <Button label="Ignorer" variant="secondary" size="sm" fullWidth={false} onPress={() => resolve('ignored')} testID={`admin-alert-ignore-${alert.id}`} />
            <Button label="Note" variant="ghost" size="sm" fullWidth={false} onPress={() => setNoting((v) => !v)} testID={`admin-alert-note-${alert.id}`} />
          </>
        )}
      </View>
      {noting ? <Input label="Note (gardée avec l’alerte)" value={note} onChangeText={setNote} maxLength={500} /> : null}
      {error ? (
        <Text variant="callout" color="danger" raw>
          {error}
        </Text>
      ) : null}
    </Card>
  );
}

// ---- Signalements -------------------------------------------------------------------------------------------------
function Reports({ tickets, onOpen, onChanged }: { tickets: TodoTicket[]; onOpen: (id: string) => void; onChanged: () => void }) {
  const open = tickets.filter((t) => t.status === 'open');
  const waiting = tickets.filter((t) => t.status === 'answered');
  return (
    <>
      <Section title={`Signalements (${open.length})`} testID="admin-reports">
        {!open.length ? (
          <Text variant="callout" color="textMuted" testID="admin-reports-empty">
            Aucun signalement en attente.
          </Text>
        ) : null}
        {open.map((t) => (
          <TicketCard key={t.id} ticket={t} onOpen={onOpen} onChanged={onChanged} />
        ))}
      </Section>
      {waiting.length ? (
        <Section title={`En attente du membre (${waiting.length})`} testID="admin-reports-waiting">
          {waiting.map((t) => (
            <TicketCard key={t.id} ticket={t} onOpen={onOpen} onChanged={onChanged} />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function TicketCard({ ticket, onOpen, onChanged }: { ticket: TodoTicket; onOpen: (id: string) => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const red = (ticket.flags ?? []).find((f) => f.level === 'red') ?? (ticket.flags ?? [])[0];
  return (
    <Card tone="muted" style={styles.card} testID={`admin-ticket-${ticket.number}`}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={styles.flex} raw>
          {ticketTitle(ticket)}
        </Text>
        <Text variant="caption" color="textMuted" raw>
          {frTime(ticket.updated_at)}
        </Text>
      </View>
      <Text variant="caption" color="textMuted" raw>
        {ticketLine(ticket)}
      </Text>
      <Text variant="callout" numberOfLines={2} raw>{`« ${ticket.excerpt} »`}</Text>
      {red ? (
        <Text variant="caption" color={red.level === 'red' ? 'danger' : 'accent'} style={styles.bold} raw>
          {red.text}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button label="Ouvrir" size="sm" fullWidth={false} onPress={() => onOpen(ticket.id)} testID={`admin-ticket-open-${ticket.number}`} />
        <Button
          label="Traité"
          variant="secondary"
          size="sm"
          fullWidth={false}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await adminCloseTicket(ticket.id);
            setBusy(false);
            onChanged();
          }}
          testID={`admin-ticket-close-${ticket.number}`}
        />
      </View>
    </Card>
  );
}

function TicketDetail({ id, onBack, onChanged }: { id: string; onBack: () => void; onChanged: () => void }) {
  const [t, setT] = useState<AdminTicket>();
  const [error, setError] = useState<string>();
  const [reply, setReply] = useState('');
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState<'reply' | 'close' | 'note'>();
  const [sent, setSent] = useState<string>();
  const [chatOpen, setChatOpen] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    fetchAdminTicket(id).then((r) => {
      if (!alive) return;
      if (r.ok) setT(r.value);
      else setError(r.error);
    });
    return () => {
      alive = false;
    };
  }, [id, version]);

  const send = async () => {
    if (!reply.trim() || busy) return;
    setBusy('reply');
    setError(undefined);
    const r = await adminReplyTicket(id, reply);
    setBusy(undefined);
    if (!r.ok) return setError(r.error);
    setReply('');
    setSent(r.emailed ? `E-mail envoyé à @${t?.handle ?? 'membre'} · ${frTime(new Date().toISOString())}` : 'Réponse enregistrée. L’e-mail n’est pas parti : le membre la verra dans l’app.');
    setVersion((v) => v + 1);
    onChanged();
  };
  const close = async () => {
    setBusy('close');
    const r = await adminCloseTicket(id, note);
    setBusy(undefined);
    if (!r.ok) return setError(r.error);
    onChanged();
    onBack();
  };

  return (
    <Section title={t ? ticketTitle(t) : 'Signalement'} testID="admin-ticket-detail">
      <Tappable accessibilityRole="button" onPress={onBack} style={styles.back} testID="admin-ticket-back">
        <Icon name="chevron-left" size={18} color="primary" />
        <Text variant="callout" color="primary">
          À faire
        </Text>
      </Tappable>
      {!t && !error ? (
        <Text variant="callout" color="textMuted">
          Chargement…
        </Text>
      ) : null}
      {error ? (
        <Text variant="callout" color="danger" testID="admin-ticket-error" raw>
          {error}
        </Text>
      ) : null}
      {t ? (
        <>
          <Text variant="caption" color="textMuted" raw>
            {[
              `@${t.handle ?? 'membre'} · ${t.role === 'sitter' ? 'Pet Sitter' : 'Propriétaire'}`,
              t.about_handle ? `au sujet de @${t.about_handle}` : t.mission_start ? `mission du ${dmy(t.mission_start).slice(0, 5)}${t.other_handle ? ` avec @${t.other_handle}` : ''}` : '',
              frTime(t.created_at),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text variant="caption" color="textMuted" raw>
            {`${t.include_chat ? 'Conversation jointe par le membre' : 'Conversation non jointe'}${t.screenshot_path ? ' · capture jointe' : ''}`}
          </Text>
          <FactsCard facts={t.facts} kind={t.kind} />
          {t.screenshot_path ? (
            <Button
              label="Voir la capture"
              icon="image"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={async () => {
                const url = await adminSupportFileUrl(t.screenshot_path!);
                if (url) void Linking.openURL(url);
                else setError('La capture n’a pas pu être ouverte.');
              }}
              testID="admin-ticket-shot"
            />
          ) : null}
          <View style={styles.thread}>
            {t.messages.map((m) => (
              <TicketBubble key={m.id} message={m} mine={m.author === 'support'} />
            ))}
            {sent ? (
              <Text variant="caption" color="textMuted" style={styles.center} testID="admin-ticket-sent" raw>
                {sent}
              </Text>
            ) : null}
          </View>
          {t.chat ? (
            <View style={styles.chat}>
              <Button
                label={chatOpen ? 'Masquer la conversation de la mission' : `Conversation de la mission (${t.chat.length} messages)`}
                variant="ghost"
                size="sm"
                onPress={() => setChatOpen((v) => !v)}
                testID="admin-ticket-chat"
              />
              {chatOpen
                ? t.chat.map((c, i) => (
                    <Text key={i} variant="caption" raw>{`${frTime(c.at)} · @${c.handle} : ${c.body ?? ''}${c.file ? ` [${c.file}]` : ''}`}</Text>
                  ))
                : null}
            </View>
          ) : null}
          {t.status !== 'closed' ? (
            <>
              <Input multiline label={`Répondre à @${t.handle ?? 'membre'}`} value={reply} onChangeText={setReply} maxLength={2000} testID="admin-ticket-reply" />
              <Button label="Répondre" icon="send" disabled={!reply.trim()} loading={busy === 'reply'} onPress={send} testID="admin-ticket-reply-send" />
              <Text variant="caption" color="textMuted">
                Le membre reçoit la réponse dans l’app et un e-mail qui dit seulement qu’une réponse l’attend.
              </Text>
              <Input multiline label="Note (pour vous seulement)" value={note ?? t.admin_note ?? ''} onChangeText={setNote} maxLength={1000} testID="admin-ticket-note" />
              <View style={styles.actions}>
                <Button
                  label="Enregistrer la note"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  disabled={note === undefined}
                  loading={busy === 'note'}
                  onPress={async () => {
                    setBusy('note');
                    const r = await adminNoteTicket(id, note ?? '');
                    setBusy(undefined);
                    if (!r.ok) setError(r.error);
                  }}
                  testID="admin-ticket-note-save"
                />
                <Button label="Traité" size="sm" fullWidth={false} loading={busy === 'close'} onPress={close} testID="admin-ticket-close" />
              </View>
            </>
          ) : (
            <Text variant="callout" color="textMuted" raw>{`Traité le ${dmy(t.closed_at)}${t.admin_note ? ` · ${t.admin_note}` : ''}`}</Text>
          )}
        </>
      ) : null}
    </Section>
  );
}

/** « Pré-analyse »: facts from the database, frozen when the ticket was sent (no AI). */
function FactsCard({ facts, kind }: { facts: Facts; kind: string }) {
  const flags = facts.flags ?? [];
  const rows = facts.rows ?? [];
  const timeline = facts.timeline ?? [];
  if (!flags.length && !rows.length && !timeline.length) return null;
  return (
    <Card style={styles.facts} testID="admin-ticket-facts">
      <View style={styles.rowTop}>
        <Icon name="trending-up" size={16} color="primary" />
        <Text variant="bodyStrong" color="primary">
          Pré-analyse
        </Text>
      </View>
      {flags.map((f, i) => (
        <Text key={i} variant="callout" color={f.level === 'red' ? 'danger' : 'accent'} style={styles.bold} raw>
          {f.text}
        </Text>
      ))}
      {timeline.map((e, i) => (
        <View key={`t${i}`} style={styles.factRow}>
          <Text variant="caption" color="textMuted" style={styles.factLabel} raw>
            {frTime(e.at)}
          </Text>
          <Text variant="caption" style={styles.flex} raw>
            {e.text}
          </Text>
        </View>
      ))}
      {rows.map((r, i) => (
        <View key={`r${i}`} style={styles.factRow}>
          <Text variant="caption" color="textMuted" style={styles.factLabel} raw>
            {r.label}
          </Text>
          <Text variant="caption" style={styles.flex} raw>
            {r.value}
          </Text>
        </View>
      ))}
      <Text variant="caption" color="textSubtle" raw>{`Faits tirés de la base 4PetsGo au moment du signalement (${kindLabel(kind)}).`}</Text>
    </Card>
  );
}

// ---- Bugs ----------------------------------------------------------------------------------------------------------
function Bugs({ bugs, onChanged }: { bugs: TodoBug[]; onChanged: () => void }) {
  return (
    <Section title={`Bugs (${bugs.length})`} testID="admin-bugs">
      {!bugs.length ? (
        <Text variant="callout" color="textMuted" testID="admin-bugs-empty">
          Aucune erreur de l’app en ce moment.
        </Text>
      ) : null}
      {bugs.map((b) => (
        <BugCard key={b.fingerprint} bug={b} onChanged={onChanged} />
      ))}
      <Text variant="caption" color="textMuted">
        Erreurs envoyées par l’app, sans e-mail ni numéro. Un bug corrigé qui revient se rouvre tout seul.
      </Text>
    </Section>
  );
}

function BugCard({ bug, onChanged }: { bug: TodoBug; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card tone="muted" style={styles.card} testID={`admin-bug-${bug.fingerprint}`}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={styles.flex} raw>
          {bugTitle(bug)}
        </Text>
        <Text variant="caption" color="textMuted" raw>
          {frTime(bug.last_at)}
        </Text>
      </View>
      <Text variant="caption" color="textMuted" raw>
        {bugLine(bug)}
      </Text>
      {open ? (
        <Text variant="caption" raw>{`${bug.message}\nÉcran : ${bug.screen ?? '—'}\nPremière fois : ${frTime(bug.first_at)}`}</Text>
      ) : null}
      <View style={styles.actions}>
        <Button label={open ? 'Masquer' : 'Détails'} variant="secondary" size="sm" fullWidth={false} onPress={() => setOpen((v) => !v)} testID={`admin-bug-details-${bug.fingerprint}`} />
        <Button
          label="Corrigé"
          size="sm"
          fullWidth={false}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await adminFixError(bug.fingerprint);
            setBusy(false);
            onChanged();
          }}
          testID={`admin-bug-fixed-${bug.fingerprint}`}
        />
      </View>
    </Card>
  );
}

// ---- Mes tâches ----------------------------------------------------------------------------------------------------
/** « 10/01/2027 » or « 10/01 » (this year) → « 2027-01-10 »; empty → none; anything else → invalid. */
export function parseDue(text: string, now = new Date()): string | null | undefined {
  const s = text.trim();
  if (!s) return null;
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(s);
  if (!m) return undefined;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : now.getFullYear()];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return undefined;
  return date.toISOString().slice(0, 10);
}

function Tasks({ tasks, onChanged }: { tasks: TodoTask[]; onChanged: () => void }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const add = async () => {
    const d = parseDue(due);
    if (d === undefined) return setError('Date : JJ/MM ou JJ/MM/AAAA.');
    setBusy(true);
    const r = await adminAddTask(title, d);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setTitle('');
    setDue('');
    setError(undefined);
    onChanged();
  };
  return (
    <Section title="Mes tâches" testID="admin-tasks">
      {tasks.map((k) => (
        <View key={k.id} style={styles.task} testID={`admin-task-${k.id}`}>
          <View style={styles.flex}>
            <Check on={!!k.done_at} label={k.title} onPress={async () => (await adminSetTask(k.id, !k.done_at), onChanged())} testID={`admin-task-check-${k.id}`} />
            {k.due_on ? (
              <Text variant="caption" color={!k.done_at && k.due_on <= today ? 'danger' : 'textMuted'} style={styles.due} raw>{`avant le ${dmy(k.due_on).slice(0, 5)}`}</Text>
            ) : null}
          </View>
          <Tappable accessibilityRole="button" accessibilityLabel="Supprimer la tâche" onPress={async () => (await adminSetTask(k.id, null, true), onChanged())} testID={`admin-task-delete-${k.id}`}>
            <Icon name="trash-2" size={18} color="textMuted" />
          </Tappable>
        </View>
      ))}
      <Input label="Nouvelle tâche" value={title} onChangeText={setTitle} maxLength={200} testID="admin-task-title" />
      <Input label="Avant le (facultatif, JJ/MM)" value={due} onChangeText={setDue} maxLength={10} testID="admin-task-due" />
      {error ? (
        <Text variant="callout" color="danger" raw>
          {error}
        </Text>
      ) : null}
      <Button label="+ Ajouter une tâche" variant="secondary" disabled={!title.trim()} loading={busy} onPress={add} testID="admin-task-add" />
    </Section>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  bold: { fontWeight: '700' as const },
  card: { gap: spacing.xs },
  rowTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs },
  actions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs },
  back: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 2, alignSelf: 'flex-start' as const },
  thread: { gap: spacing.sm },
  chat: { gap: spacing.xxs },
  center: { textAlign: 'center' as const },
  facts: { gap: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg },
  factRow: { flexDirection: 'row' as const, gap: spacing.sm },
  factLabel: { width: 120 },
  task: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm },
  due: { paddingLeft: 32 },
}));

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Chip, ConfirmSheet, Icon, Input, Text } from '@/components/ui';
import { formatDay } from '@/lib/dates';
import { adminFindMember, adminGiveMembership, adminListGifts, adminRevokeGift, adminTestGiftEmail, GIFT_DURATIONS, type AdminGift, type AdminMember } from '@/lib/admin';
import { colors, radius, spacing, concentricRadius, themedStyles } from '@/theme';

const durationLabel = (n: number) => (n === 12 ? '1 an' : `${n} mois`);
/** « lun. 7 juin 2027 »: an end date always with its year (a gift of 1 year ends on the same day). */
const endDay = (iso: string) => `${formatDay(iso.slice(0, 10))} ${iso.slice(0, 4)}`;
const kindLabel = (k: 'club' | 'pro') => (k === 'club' ? 'Owner Club' : '4PetsGo Plus');

/**
 * « Offrir un abonnement » (founder's request, 06/12/2026): find a member by e-mail, give Owner Club (Owner) or
 * 4PetsGo Pro (Pet Sitter) for 1, 3, 6, 9 months or 1 year, added to the current end; the member receives the
 * congratulations e-mail in their app language. History of the gifts, each one can be withdrawn.
 */
export function GiftsSection() {
  const [email, setEmail] = useState('');
  const [member, setMember] = useState<AdminMember | null>();
  const [months, setMonths] = useState<number>(3);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string }>();
  const [gifts, setGifts] = useState<AdminGift[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [revoke, setRevoke] = useState<AdminGift>();

  const loadGifts = async () => {
    const r = await adminListGifts();
    if (r.ok) setGifts(r.value ?? []);
  };
  useEffect(() => {
    let alive = true;
    adminListGifts().then((r) => alive && r.ok && setGifts(r.value ?? []));
    return () => {
      alive = false;
    };
  }, []);

  const find = async () => {
    setNote(undefined);
    setBusy(true);
    const r = await adminFindMember(email.trim());
    setBusy(false);
    if (!r.ok) return setNote({ ok: false, text: r.error });
    setMember(r.value);
    if (!r.value) setNote({ ok: false, text: 'Aucun compte avec cette adresse e-mail.' });
    else if (!r.value.profile) setNote({ ok: false, text: 'Ce compte n’a pas encore de profil 4PetsGo.' });
  };
  const give = async () => {
    setConfirm(false);
    if (!member?.email) return;
    setBusy(true);
    const r = await adminGiveMembership(member.email, months);
    setBusy(false);
    if (!r.ok) return setNote({ ok: false, text: r.error });
    const until = r.value.gift.until ? endDay(r.value.gift.until) : '';
    setNote({
      ok: r.value.emailed,
      text: r.value.emailed
        ? `${kindLabel(r.value.gift.kind ?? 'club')} offert jusqu’au ${until}. E-mail envoyé (${r.value.lang.toUpperCase()}).`
        : `${kindLabel(r.value.gift.kind ?? 'club')} offert jusqu’au ${until}, mais l’e-mail n’est pas parti : ${r.value.error ?? ''}`,
    });
    setMember({ ...member, until: r.value.gift.until });
    void loadGifts();
  };
  const test = async () => {
    setBusy(true);
    const r = await adminTestGiftEmail(member?.kind ?? 'club', months, member?.language ?? 'fr');
    setBusy(false);
    setNote(r.ok ? { ok: true, text: `E-mail d’exemple envoyé à ${r.value.to}.` } : { ok: false, text: r.error });
  };
  const doRevoke = async () => {
    if (!revoke) return;
    const r = await adminRevokeGift(revoke.id);
    setRevoke(undefined);
    setNote(r.ok ? { ok: true, text: 'Offre annulée.' } : { ok: false, text: r.error });
    void loadGifts();
  };

  const active = member?.until && new Date(member.until) > new Date();
  return (
    <Card style={styles.card} testID="admin-gifts">
      <Text variant="title">Offrir un abonnement</Text>
      <Text variant="callout" color="textMuted">
        Owner Club pour un propriétaire, 4PetsGo Plus pour un Pet Sitter. La durée s’ajoute à la fin de l’abonnement actuel, et le membre reçoit un
        e-mail de félicitations dans sa langue.
      </Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Input label="E-mail du membre" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" testID="admin-gift-email" />
        </View>
        <Button label="Chercher" size="sm" variant="secondary" onPress={find} disabled={!email.includes('@')} loading={busy && !member} testID="admin-gift-find" />
      </View>

      {member?.profile ? (
        <View style={styles.member} testID="admin-gift-member">
          <Icon name={member.kind === 'pro' ? 'mci:check-decagram' : 'mci:crown'} size={22} color="accent" />
          <View style={styles.flex}>
            <Text variant="bodyStrong" raw>
              {`@${member.handle} · ${member.role === 'sitter' ? 'Pet Sitter' : 'Propriétaire'}`}
            </Text>
            <Text variant="caption" color="textMuted" raw>
              {`${kindLabel(member.kind ?? 'club')} · ${active ? `actif jusqu’au ${endDay(member.until!)}` : 'pas d’abonnement'} · langue ${(member.language ?? '—').toUpperCase()}`}
            </Text>
          </View>
        </View>
      ) : null}

      {member?.profile ? (
        <>
          <Text variant="label" color="textMuted">
            Durée
          </Text>
          <View style={styles.chips}>
            {GIFT_DURATIONS.map((n) => (
              <Chip key={n} label={durationLabel(n)} selected={months === n} onPress={() => setMonths(n)} testID={`admin-gift-${n}`} />
            ))}
          </View>
          <Button label={`Offrir ${kindLabel(member.kind ?? 'club')} · ${durationLabel(months)}`} icon="gift" loading={busy} onPress={() => setConfirm(true)} testID="admin-gift-give" />
          <Button label="M’envoyer un e-mail d’exemple" variant="ghost" icon="mail" onPress={test} testID="admin-gift-test" />
        </>
      ) : null}

      {note ? (
        <Text variant="callout" color={note.ok ? 'success' : 'danger'} testID="admin-gift-note">
          {note.text}
        </Text>
      ) : null}

      {gifts.length ? (
        <View style={styles.history}>
          <Text variant="label" color="textMuted">
            Dernières offres
          </Text>
          {gifts.map((g) => (
            <View key={g.id} style={styles.giftRow}>
              <View style={styles.flex}>
                <Text variant="callout" raw style={g.revoked_at ? styles.struck : undefined}>
                  {`@${g.handle} · ${kindLabel(g.kind)} · ${durationLabel(g.months)}`}
                </Text>
                <Text variant="caption" color="textMuted" raw>
                  {g.revoked_at ? `annulée le ${formatDay(g.revoked_at.slice(0, 10))}` : `jusqu’au ${endDay(g.ends_at)} · offert le ${formatDay(g.created_at.slice(0, 10))}`}
                </Text>
              </View>
              {!g.revoked_at ? <Button label="Annuler" size="sm" variant="ghost" onPress={() => setRevoke(g)} testID={`admin-gift-revoke-${g.id}`} /> : null}
            </View>
          ))}
        </View>
      ) : null}

      <ConfirmSheet
        visible={confirm}
        onClose={() => setConfirm(false)}
        title={`Offrir ${kindLabel(member?.kind ?? 'club')} ?`}
        message={`@${member?.handle ?? ''} reçoit ${kindLabel(member?.kind ?? 'club')} pour ${durationLabel(months)}, et un e-mail de félicitations.`}
        confirmLabel="Offrir"
        onConfirm={give}
      />
      <ConfirmSheet
        visible={!!revoke}
        onClose={() => setRevoke(undefined)}
        title="Annuler cette offre ?"
        message={`@${revoke?.handle ?? ''} perd les ${durationLabel(revoke?.months ?? 1)} offerts (son abonnement payé reste).`}
        confirmLabel="Annuler l’offre"
        destructive
        onConfirm={doRevoke}
      />
    </Card>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  flex: { flex: 1 },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: concentricRadius(radius.lg, spacing.lg), backgroundColor: colors.accentSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  history: { gap: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.md },
  giftRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  struck: { textDecorationLine: 'line-through', color: colors.textMuted },
}));

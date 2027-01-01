import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ReportSheet } from '@/components/support/ReportSheet';
import { ThemeChips } from '@/components/system/ThemeChoice';
import { Button, Card, Chip, ConfirmSheet, Icon, type IconName, Screen, Sheet, Tappable, Text } from '@/components/ui';
import { formatMoney } from '@/features/pricing/pricing';
import { unreadCount } from '@/features/support/support';
import { useSupportStore } from '@/store/support';
import { getCity } from '@/features/sitters/cities';
import { LEGAL_NOTICE_PUBLISHED } from '@/features/legal/legalNotice';
import { LANGUAGES, currentLanguage, useLanguage } from '@/i18n';
import { closeRemoteAccount, signOutRemote } from '@/lib/remote';
import { deviceCountry } from '@/lib/deviceRegion';
import { useAppStore } from '@/store/useAppStore';
import { colors, spacing, themedStyles } from '@/theme';

/** Legal pages of the site by language; a language without its own page opens the French one (the reference). */
const LEGAL: Record<'terms' | 'privacy' | 'cookies' | 'notice', Partial<Record<string, string>> & { fr: string }> = {
  terms: {
    fr: '/conditions.html',
    pt: '/pt/termos.html',
    en: '/en/terms.html',
    es: '/es/condiciones.html',
    de: '/de/nutzungsbedingungen.html',
    nl: '/nl/voorwaarden.html',
    it: '/it/condizioni.html',
  },
  privacy: { fr: '/confidentialite.html', pt: '/pt/privacidade.html' },
  cookies: { fr: '/cookies.html', pt: '/pt/cookies.html' },
  notice: { fr: '/mentions-legales.html' },
};

/** Opens a legal page of the site in the browser (a new tab on the web), in the member's language when it exists. */
function openLegal(page: keyof typeof LEGAL) {
  return WebBrowser.openBrowserAsync(`https://4petsgo.com${LEGAL[page][currentLanguage()] ?? LEGAL[page].fr}`);
}

function Row({ icon, label, value, count, onPress, children, testID }: { icon: IconName; label: string; value?: string; count?: number; onPress?: () => void; children?: ReactNode; testID?: string }) {
  const body = (
    <>
      <View style={styles.rowTop}>
        <Icon name={icon} size={20} color="textMuted" />
        <Text variant="body" style={styles.flex}>
          {label}
        </Text>
        {value ? (
          <Text variant="callout" color="textMuted" numberOfLines={1} style={styles.value}>
            {value}
          </Text>
        ) : null}
        {count ? (
          <View style={styles.count} testID={testID ? `${testID}-count` : undefined}>
            <Text variant="badge" color="textInverse" raw>
              {count > 99 ? '99+' : String(count)}
            </Text>
          </View>
        ) : null}
        {onPress ? <Icon name="chevron-right" size={18} color="textSubtle" /> : null}
      </View>
      {children}
    </>
  );
  return onPress ? (
    <Tappable accessibilityRole="button" onPress={onPress} style={styles.row} testID={testID}>
      {body}
    </Tappable>
  ) : (
    <View style={styles.row} testID={testID}>
      {body}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" color="textMuted" style={styles.sectionTitle}>
        {title}
      </Text>
      <Card padded={false} style={styles.card}>
        {children}
      </Card>
    </View>
  );
}

/** App settings (gear on the Profil tab): language, country and currency, search position, account. */
export default function SettingsScreen() {
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const mySitter = useAppStore((s) => s.mySitter);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  // Linked to a 4PetsGo account on the server (Supabase): sign-out, and deletion also on the server.
  const linked = useAppStore((s) => !!s.sync?.uid);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const [walletDue, setWalletDue] = useState<string>();
  const [missionsClosed, setMissionsClosed] = useState(0);
  const leave = () => {
    // Settings sits above the tabs: go back to the bottom of the stack, then swap it for the entry screen.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/welcome');
  };
  const language = useLanguage();
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState(false);
  const supportUnread = useSupportStore((s) => unreadCount(s.tickets ?? []));

  const cityId = role === 'sitter' ? mySitter?.cityId : owner?.cityId;
  const country = cityId ? getCity(cityId).country : 'FR';
  const handle = role === 'sitter' ? mySitter?.handle : owner?.handle;

  return (
    <Screen back title="Réglages">
      <Section title="Général">
        <Row icon="globe" label="Langue" testID="settings-language">
          <View style={styles.chips}>
            {LANGUAGES.map((l) => (
              <Chip key={l.id} label={l.label} selected={language === l.id} onPress={() => useAppStore.getState().setLanguage(l.id)} testID={`settings-language-${l.id}`} />
            ))}
          </View>
        </Row>
        <Row icon="moon" label="Apparence" testID="settings-theme">
          <ThemeChips />
          <Text variant="caption" color="textMuted">
            Automatique suit le réglage du téléphone.
          </Text>
        </Row>
        <Row icon="credit-card" label="Monnaie" testID="settings-country">
          {role === 'owner' ? (
            <>
              <View style={styles.chips}>
                {/* Euro: every served country but Switzerland; switching from CHF goes to the device's euro country, else France. */}
                <Chip
                  label="EUR"
                  selected={country !== 'CH'}
                  onPress={() => country === 'CH' && useAppStore.getState().setOwnerCountry(deviceCountry() === 'CH' ? 'FR' : deviceCountry())}
                  testID="settings-country-FR"
                />
                <Chip label="CHF" selected={country === 'CH'} onPress={() => useAppStore.getState().setOwnerCountry('CH')} testID="settings-country-CH" />
              </View>
              <Text variant="caption" color="textMuted">
                Fixe les prix minimums. Changer de monnaie efface votre position de recherche.
              </Text>
            </>
          ) : (
            <Text variant="caption" color="textMuted">
              {country === 'CH' ? 'CHF' : 'EUR'}, selon l’adresse de votre profil.
            </Text>
          )}
        </Row>
      </Section>

      {role === 'owner' && owner ? (
        <Section title="Recherche">
          <Row icon="map-pin" label="Ma position" value={owner.location ? owner.location.label : 'Non définie'} testID="settings-location">
            {owner.location ? (
              <Tappable accessibilityRole="button" onPress={() => useAppStore.getState().clearOwnerLocation()} style={styles.inlineAction} testID="settings-clear-location">
                <Text variant="callout" color="primary">
                  Effacer ma position
                </Text>
              </Tappable>
            ) : null}
          </Row>
          <View style={styles.divider} />
          <Row icon="heart" label="Mes favoris" value={String(favorites.length)} onPress={() => router.push('/favorites')} testID="settings-favorites" />
        </Section>
      ) : null}

      <Section title="Compte">
        {handle ? (
          <Row
            icon="at-sign"
            label="Nom d’utilisateur"
            value={copied ? 'Copié' : `@${handle}`}
            onPress={async () => {
              await Clipboard.setStringAsync(`@${handle}`);
              setCopied(true);
            }}
            testID="settings-handle"
          />
        ) : null}
        {linked ? (
          <>
            {handle ? <View style={styles.divider} /> : null}
            <Row
              icon="log-out"
              label="Se déconnecter"
              onPress={async () => {
                await signOutRemote();
                useAppStore.getState().forgetAccount();
                leave();
              }}
              testID="settings-signout"
            />
          </>
        ) : null}
      </Section>
      <Text variant="caption" color="textMuted" style={styles.note}>
        {linked
          ? 'Votre profil, vos animaux et leurs photos sont enregistrés sur votre compte 4PetsGo. Les demandes et les messages restent pour l’instant sur cet appareil.'
          : 'Vos profils, photos et messages sont pour l’instant enregistrés uniquement sur cet appareil.'}
      </Text>

      {/* Support (founder's request of 31/12/2026): straight to the admin's « À faire », replies in « Mes signalements ». */}
      <Section title="Aide">
        <Row
          icon="inbox"
          label="Mes signalements"
          count={supportUnread}
          onPress={() => router.push('/support')}
          testID="settings-support-list"
        />
        <View style={styles.divider} />
        <Row icon="flag" label="Signaler un problème" onPress={() => setReport(true)} testID="settings-report" />
      </Section>
      <ReportSheet visible={report} onClose={() => setReport(false)} />

      <Section title="À propos">
        <Row icon="info" label="Version" value={Constants.expoConfig?.version ?? '—'} />
        {/* The legal pages of 4petsgo.com (in Portuguese for a Portuguese-speaking member, in French otherwise). */}
        <Row icon="file-text" label="Conditions d’utilisation" onPress={() => void openLegal('terms')} testID="settings-terms" />
        <Row icon="shield" label="Politique de confidentialité" onPress={() => void openLegal('privacy')} testID="settings-privacy" />
        <Row icon="cookie-outline" label="Politique de cookies" onPress={() => void openLegal('cookies')} testID="settings-cookies" />
        {LEGAL_NOTICE_PUBLISHED ? <Row icon="info" label="Mentions légales" onPress={() => void openLegal('notice')} testID="settings-notice" /> : null}
      </Section>

      {/* Founder's request of 08/12/2026: the account deletion sits alone at the bottom of the page. */}
      <Card padded={false} style={[styles.card, styles.deleteCard]}>
        <Tappable accessibilityRole="button" onPress={() => setConfirmReset(true)} style={styles.row} testID="reset">
          <View style={styles.rowTop}>
            <Icon name="trash-2" size={20} color="danger" />
            <Text variant="body" color="danger" style={styles.flex}>
              Supprimer mon compte et mes données
            </Text>
          </View>
        </Tappable>
      </Card>

      <ConfirmSheet
        visible={confirmReset}
        onClose={() => setConfirmReset(false)}
        hold
        title="Tout supprimer ?"
        message={
          !linked
            ? 'Profil, animaux, photos, demandes et messages seront supprimés de cet appareil. Cette action est définitive.'
            : role === 'sitter'
              ? 'Vos missions à venir seront annulées et les propriétaires remboursés intégralement ; une mission en cours s’arrête et les jours restants sont remboursés. Si de l’argent vous est dû, il doit d’abord être versé sur votre compte bancaire. Profil, photos et données personnelles seront supprimés. Cette action est définitive.'
              : 'Vos demandes en cours seront annulées. Les missions à venir seront annulées selon les règles d’annulation (remboursement selon le délai, frais de service 4PetsGo non remboursés) ; une mission en cours se termine sans remboursement. Profil, animaux et photos seront supprimés. Cette action est définitive.'
        }
        confirmLabel={busy ? 'Suppression…' : 'Tout effacer'}
        destructive
        onConfirm={async () => {
          const s = useAppStore.getState();
          if (s.sync?.uid) {
            setBusy(true);
            setDeleteError(undefined);
            try {
              const r = await closeRemoteAccount(s.photos.map((p) => p.remotePath).filter((p): p is string => !!p), s.sync.uid);
              if (r.status === 'wallet_pending') {
                // Founder's rule: a Pet Sitter's money must reach them before the account goes.
                setMissionsClosed(r.missionsClosed);
                setWalletDue(formatMoney(r.pendingCents, r.currency === 'CHF' ? 'CHF' : 'EUR'));
                return;
              }
              await signOutRemote();
            } catch {
              setDeleteError('La suppression n’a pas abouti. Réessayez dans un instant.');
              return;
            } finally {
              setBusy(false);
            }
          }
          useAppStore.getState().resetAll();
          leave();
        }}
      />
      {deleteError ? (
        <Text variant="caption" color="danger">
          {deleteError}
        </Text>
      ) : null}

      <Sheet visible={!!walletDue} onClose={() => setWalletDue(undefined)} title="Votre portefeuille n’est pas vide">
        <Text variant="body">{`Vous avez encore ${walletDue ?? ''} à recevoir. Ce montant doit être versé sur votre compte bancaire avant la suppression de votre compte.`}</Text>
        {missionsClosed ? (
          <Text variant="callout" color="textMuted">
            Vos missions ont été annulées et les propriétaires prévenus.
          </Text>
        ) : null}
        <Text variant="caption" color="textMuted">
          Le versement part automatiquement dès que vos paiements sont configurés. Revenez ensuite supprimer votre compte.
        </Text>
        <Button
          label="Ouvrir mon portefeuille"
          icon="credit-card"
          onPress={() => {
            setWalletDue(undefined);
            router.push('/missions');
          }}
          testID="delete-wallet-open"
        />
        <Button label="Fermer" variant="ghost" onPress={() => setWalletDue(undefined)} />
      </Sheet>
    </Screen>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  value: { flexShrink: 1, maxWidth: '55%' },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.xs },
  sectionTitle: { paddingHorizontal: spacing.xs },
  card: { overflow: 'hidden' },
  deleteCard: { marginTop: spacing.lg },
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: spacing.lg },
  inlineAction: { alignSelf: 'flex-start', paddingVertical: spacing.xxs },
  note: { marginTop: -spacing.sm, paddingHorizontal: spacing.xs },
}));

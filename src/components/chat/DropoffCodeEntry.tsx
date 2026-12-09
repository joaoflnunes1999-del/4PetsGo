import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Input, Text } from '@/components/ui';

import { QrScanner } from './QrScanner';
import { spacing } from '@/theme';

type Outcome = 'started' | 'invalid' | 'locked_out' | { error: string };
type Props = { onSubmit: (code: string) => Outcome | Promise<Outcome>; label?: string; testPrefix?: string };

/**
 * The receiving party enters the other's 6-digit code (5 attempts): by scanning its QR code with the camera
 * (09/12/2026), or by typing it.
 */
export function DropoffCodeEntry({ onSubmit, label = 'Valider la remise', testPrefix = 'dropoff' }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const digits = code.replace(/\D/g, '');
  const submit = async (value: string) => {
    if (busy) return;
    setBusy(true);
    const r = await onSubmit(value);
    setBusy(false);
    if (r === 'invalid') setError('Code incorrect.');
    else if (r === 'locked_out') setError('Trop d’essais. Contactez le support 4PetsGo.');
    else if (typeof r === 'object') setError(r.error);
  };
  return (
    <View style={styles.wrap}>
      <Button label="Scanner le QR code" icon="mci:qrcode-scan" loading={busy && scanning} onPress={() => setScanning(true)} testID={`${testPrefix}-scan`} />
      <Text variant="caption" color="textMuted" align="center">
        ou saisissez le code
      </Text>
      <Input
        value={code}
        onChangeText={(t) => {
          setCode(t);
          setError(undefined);
        }}
        keyboardType="number-pad"
        maxLength={7}
        placeholder="000 000"
        error={error}
        testID={`${testPrefix}-input`}
      />
      <Button label={label} variant="secondary" disabled={digits.length !== 6} loading={busy && !scanning} onPress={() => submit(digits)} testID={`${testPrefix}-submit`} />
      <Text variant="caption" color="textMuted" align="center">
        5 essais maximum.
      </Text>
      <QrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onCode={async (scanned) => {
          setScanning(false);
          setCode(`${scanned.slice(0, 3)} ${scanned.slice(3)}`);
          setError(undefined);
          await submit(scanned);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.sm } });

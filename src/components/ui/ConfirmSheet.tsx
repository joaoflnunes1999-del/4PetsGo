import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Button } from './Button';
import { HoldToConfirm } from './HoldToConfirm';
import { Sheet } from './Sheet';
import { Text } from './Text';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Deletions: the confirm button must be held (`HoldToConfirm`, founder's request of 30/12/2026). */
  hold?: boolean;
  /** The button that keeps things as they are (« Annuler » by default). */
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmSheet({ visible, title, message, confirmLabel, destructive, hold, cancelLabel = 'Annuler', onConfirm, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Text variant="body" color="textMuted" align="center">
        {message}
      </Text>
      <View style={styles.actions}>
        {hold ? (
          <HoldToConfirm
            label={confirmLabel}
            onConfirm={() => {
              onClose();
              onConfirm();
            }}
            testID="confirm-hold"
          />
        ) : (
          <Button
            label={confirmLabel}
            variant={destructive ? 'danger' : 'primary'}
            onPress={() => {
              onClose();
              onConfirm();
            }}
          />
        )}
        <Button label={cancelLabel} variant="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ actions: { gap: spacing.sm, marginTop: spacing.sm } });

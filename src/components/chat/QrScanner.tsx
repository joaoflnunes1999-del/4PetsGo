import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Tappable, Text } from '@/components/ui';
import { codeFromQr } from '@/features/chat/qrCode';
import { prepareQrReader } from '@/lib/qrReader';
import { colors, radius, spacing, themedStyles } from '@/theme';

type Props = { visible: boolean; onClose: () => void; onCode: (code: string) => void };

/**
 * « Scanner le QR code » (founder's request, 09/12/2026): the camera reads the other party's mission QR code; a
 * code of ours is passed on at once (the server checks it as a typed code), any other QR code is ignored.
 */
export function QrScanner({ visible, onClose, onCode }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [foreign, setForeign] = useState(false);
  const done = useRef(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    done.current = false;
    prepareQrReader();
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [visible, permission, requestPermission]);

  const scanned = ({ data }: BarcodeScanningResult) => {
    if (done.current) return;
    const code = codeFromQr(data);
    if (!code) {
      setForeign(true);
      return;
    }
    done.current = true;
    onCode(code);
  };

  const denied = permission && !permission.granted && !permission.canAskAgain;
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.screen} testID="qr-scanner">
        {permission?.granted ? (
          <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={scanned} />
        ) : null}
        <View style={styles.center} pointerEvents="box-none">
          {denied ? (
            <View style={styles.denied}>
              <Text variant="body" color="textInverse" align="center">
                Autorisez l’appareil photo pour scanner le QR code, ou saisissez le code.
              </Text>
              <Button label="Saisir le code" variant="secondary" onPress={onClose} testID="qr-scanner-type" />
            </View>
          ) : (
            <>
              <View style={styles.frame}>
                <View style={[styles.corner, styles.tl]} />
                <View style={[styles.corner, styles.tr]} />
                <View style={[styles.corner, styles.bl]} />
                <View style={[styles.corner, styles.br]} />
              </View>
              <View style={styles.pill}>
                <Text variant="callout" color="textInverse" testID="qr-scanner-hint">
                  {foreign ? 'Ce QR code n’est pas un code 4PetsGo.' : 'Placez le QR code dans le cadre'}
                </Text>
              </View>
            </>
          )}
        </View>
        <Tappable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={[styles.close, { top: insets.top + spacing.md }]} testID="qr-scanner-close">
          <Icon name="x" size={22} color="textInverse" />
        </Tappable>
      </View>
    </Modal>
  );
}

const FRAME = 240;
const CORNER = 40;
const styles = themedStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.overlay },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  frame: { width: FRAME, height: FRAME },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.scanFrame },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: radius.lg },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: radius.lg },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: radius.lg },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: radius.lg },
  pill: { backgroundColor: colors.scanPill, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  denied: { gap: spacing.lg, alignItems: 'stretch', maxWidth: 320 },
  close: {
    position: 'absolute',
    right: spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.scanPill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

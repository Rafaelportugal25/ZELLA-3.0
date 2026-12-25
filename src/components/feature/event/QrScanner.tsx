import { CameraView, useCameraPermissions } from 'expo-camera';
import { Linking, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { radius, space } from '@/theme';

const t = copy.checkIn.real;

export const CAN_SCAN = true;

/** The camera, looking for a QR code. */
export function QrScanner({ onRead }: { onRead: (data: string) => void }) {
  const [permission, ask] = useCameraPermissions();
  if (!permission?.granted) {
    return (
      <View style={styles.ask}>
        <Text align="center" color="muted">
          {t.cameraWhy}
        </Text>
        <Button
          label={t.allowCamera}
          // After a "never", only the settings of the phone can change it.
          onPress={() =>
            void (permission && !permission.canAskAgain ? Linking.openSettings() : ask())
          }
        />
      </View>
    );
  }
  return (
    <CameraView
      style={styles.camera}
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={({ data }) => onRead(data)}
    />
  );
}

const styles = StyleSheet.create({
  ask: { gap: space.lg, paddingVertical: space.xl, alignItems: 'center' },
  camera: { alignSelf: 'stretch', aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden' },
});

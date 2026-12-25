import * as ImagePicker from 'expo-image-picker';
import { ImagePlus, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale, Text, useToast } from '@/components/ui';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError, services, type PhotoBucket } from '@/services';
import { useTheme } from '@/theme';

const t = copy.editor;

interface AddPhotoProps {
  bucket: PhotoBucket;
  /** How many more fit. */
  room?: number;
  /** Lets the person cut it to this shape first. Only for one picture. */
  shape?: [number, number];
  /** Each one, as it arrives. */
  onDone: (ref: string) => void;
  onBusy?: (busy: boolean) => void;
  /** Too small for words: only the icon. */
  small?: boolean;
  style: StyleProp<ViewStyle>;
}

/** Opens the photos of the person and sends the ones they choose. */
export function AddPhoto({ bucket, room = 1, shape, onDone, onBusy, small, style }: AddPhotoProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [progress, setProgress] = useState<number | null>(null);
  /** What did not arrive, to try again. */
  const [failed, setFailed] = useState<string[]>([]);

  const send = async (uris: string[]) => {
    onBusy?.(true);
    setFailed([]);
    for (const [i, uri] of uris.entries()) {
      setProgress(0);
      try {
        onDone(await services.photo.upload(bucket, uri, setProgress));
      } catch (error) {
        // Only what the connection stopped is worth sending again.
        if (isServiceError(error, 'network')) setFailed(uris.slice(i));
        showToast(errorText(error), 'error');
        break;
      }
    }
    setProgress(null);
    onBusy?.(false);
  };
  const pick = async () => {
    // The system shows its own picker, so the app needs no permission to the whole gallery.
    const { assets } = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: room > 1,
      selectionLimit: room,
      // The cut of the iPhone is always square: other shapes are cut by the frame of the app.
      allowsEditing: shape !== undefined && (Platform.OS === 'android' || shape[0] === shape[1]),
      aspect: shape,
      quality: 1,
      exif: false,
    });
    if (assets) await send(assets.slice(0, room).map(({ uri }) => uri));
  };

  const busy = progress !== null;
  const Icon = failed.length > 0 ? RotateCcw : ImagePlus;
  const label = busy ? t.sending : failed.length > 0 ? t.sendAgain : t.addPhoto;
  return (
    <PressableScale
      onPress={() =>
        void (failed.length > 0 ? send(failed) : pick()).catch((error: unknown) =>
          showToast(errorText(error), 'error'),
        )
      }
      disabled={busy}
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      testID={`add-photo-${bucket}`}
      style={[styles.tile, { borderColor: colors.line, backgroundColor: colors.surface }, style]}
    >
      {busy ? (
        <Text variant="headline">{`${Math.round(progress * 100)}%`}</Text>
      ) : (
        <View style={styles.inside}>
          <Icon size={24} color={colors.blueText} strokeWidth={1.75} />
          {small ? null : (
            <Text variant="callout" align="center" numberOfLines={2}>
              {label}
            </Text>
          )}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  inside: { alignItems: 'center', gap: 4 },
});

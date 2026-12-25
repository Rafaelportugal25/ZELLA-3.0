import { Linking, StyleSheet, View } from 'react-native';

import { ListGroup, Photo, PressableScale, Screen, Text, useToast } from '@/components/ui';
import { allPhotos, photoSeed } from '@/data/photos';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { radius, space } from '@/theme';

const t = copy.photos;
const SOURCE = 'Unsplash';
/** For the pictures whose file does not say which page they came from. */
const HOME = 'https://unsplash.com';

/** Who took each picture of the app, with the way to the original. */
export default function CreditsScreen() {
  const goBack = useGoBack('/settings');
  const { showToast } = useToast();
  return (
    <Screen name="credits" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Text color="muted">{t.text}</Text>
      <ListGroup>
        {allPhotos.map(({ slot, photographer, page }) => {
          const by = photographer ?? t.unknown;
          return (
            <PressableScale
              key={slot}
              accessibilityRole="link"
              accessibilityLabel={`${by}. ${SOURCE}`}
              testID={`credit-${slot}`}
              onPress={() =>
                void Linking.openURL(page ?? HOME).catch((error: unknown) =>
                  showToast(errorText(error), 'error'),
                )
              }
              style={styles.row}
            >
              <View style={styles.thumb}>
                <Photo seed={photoSeed(slot)} thumb />
              </View>
              <View style={styles.text}>
                <Text variant="headline" numberOfLines={1}>
                  {by}
                </Text>
                <Text variant="callout" color="muted">
                  {SOURCE}
                </Text>
              </View>
            </PressableScale>
          );
        })}
      </ListGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.md },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, overflow: 'hidden' },
  text: { flex: 1, gap: 2 },
});

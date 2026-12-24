import { Share2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button, Photo, PhotoShade, Text, useToast, Wordmark } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { sports } from '@/data/sports';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { bestRecord, recordValue } from '@/lib/profile';
import type { UserView } from '@/services';
import { radius, space, ThemeScope } from '@/theme';

const t = copy.insights.year;
const NUMBERS = ['workouts', 'km', 'hours', 'races'] as const;

/** The year in one picture, to share. */
export function YearCard({ me }: { me: UserView }) {
  const { showToast } = useToast();
  const best = bestRecord(me);
  return (
    <ThemeScope scheme="dark">
      <View style={styles.card} testID="insight-year">
        <Photo seed={photoSeed('hero-running')} />
        <PhotoShade tone />
        <Wordmark />
        <Text variant="serif">{t.title}</Text>
        <View style={styles.numbers}>
          {NUMBERS.map((id) => (
            <View key={id} style={styles.number}>
              <Text variant="metricXl">{formatNumber(me.stats[id])}</Text>
              <Text variant="callout">{t[id]}</Text>
            </View>
          ))}
        </View>
        <View>
          {me.sports.length > 0 ? <Text>{t.sport(sports[me.sports[0]].name)}</Text> : null}
          {best ? <Text variant="headline">{t.record(best.label, recordValue(best))}</Text> : null}
        </View>
        <Button
          variant="secondary"
          icon={Share2}
          label={t.share}
          testID="year-share"
          style={styles.button}
          onPress={() => {
            haptic.success();
            showToast(t.shared);
          }}
        />
      </View>
    </ThemeScope>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 480,
    justifyContent: 'flex-end',
    gap: space.lg,
    padding: space.xl,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  number: { width: '50%' },
  button: { alignSelf: 'flex-start' },
});

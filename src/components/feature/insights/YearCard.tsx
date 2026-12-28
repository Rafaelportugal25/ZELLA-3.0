import { Share2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button, Photo, PhotoShade, Text, Wordmark } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { sports } from '@/data/sports';
import { usePicture } from '@/hooks/use-picture';
import { copy } from '@/lib/copy';
import { bestRecord, recordValue, statLabel, statText } from '@/lib/profile';
import type { UserView } from '@/services';
import { radius, space, ThemeScope } from '@/theme';

const t = copy.insights.year;
const NUMBERS = ['workouts', 'steps', 'hours', 'races'] as const;

/** The year in one picture, to share. */
export function YearCard({ me }: { me: UserView }) {
  const { ref, busy, share } = usePicture('zella-meu-ano');
  const best = bestRecord(me);
  return (
    <ThemeScope scheme="dark">
      <View style={styles.box} testID="insight-year">
        <View ref={ref} collapsable={false} style={styles.card}>
          <Photo seed={photoSeed('hero-running')} />
          <PhotoShade tone />
          <Wordmark />
          <Text variant="serif">{t.title}</Text>
          <View style={styles.numbers}>
            {NUMBERS.map((id) => (
              <View key={id} style={styles.number}>
                <Text variant="metricXl">{statText(id, me.stats[id])}</Text>
                <Text variant="callout">{statLabel(id, me.stats[id]).toLowerCase()}</Text>
              </View>
            ))}
          </View>
          <View>
            {me.sports.length > 0 ? <Text>{t.sport(sports[me.sports[0]].name)}</Text> : null}
            {best ? (
              <Text variant="headline">{t.record(best.label, recordValue(best))}</Text>
            ) : null}
          </View>
        </View>
        <Button
          variant="secondary"
          icon={Share2}
          label={t.share}
          testID="year-share"
          style={styles.button}
          disabled={busy}
          onPress={share}
        />
      </View>
    </ThemeScope>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  card: {
    minHeight: 420,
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

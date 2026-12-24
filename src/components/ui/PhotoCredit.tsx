import { Info } from 'lucide-react-native';

import { creditOf } from '@/data/photos';
import { copy } from '@/lib/copy';
import { useTheme } from '@/theme';
import type { CityId, SportId } from '@/types/models';
import { StyleSheet } from 'react-native';

import { PressableScale } from './PressableScale';
import { useToast } from './Toast';

interface PhotoCreditProps {
  seed: string;
  sport?: SportId;
  city?: CityId;
}

/** Quiet mark on the corner of a big photo. Touching it says who took the picture. */
export function PhotoCredit({ seed, sport, city }: PhotoCreditProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const credit = creditOf(seed, sport, city);
  if (!credit) return null;
  return (
    <PressableScale
      onPress={() => showToast(copy.photos.by(credit.photographer, credit.source))}
      accessibilityLabel={copy.photos.open}
      hapticFeedback={false}
      hitSlop={8}
      testID="photo-credit"
      style={styles.button}
    >
      <Info size={16} color={colors.onBlue} strokeWidth={1.75} opacity={0.8} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
});

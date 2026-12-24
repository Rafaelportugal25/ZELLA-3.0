import { LinearGradient } from 'expo-linear-gradient';
import { Download, Share2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { WithMe } from '@/components/feature/create/Editor';
import {
  Avatar,
  Button,
  LevelBadge,
  LevelRing,
  ProBadge,
  QrCode,
  Screen,
  Text,
  useToast,
  Wordmark,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { bestRecord, recordValue } from '@/lib/profile';
import type { UserView } from '@/services';
import { fonts, gradients, radius, space, ThemeScope, useTheme } from '@/theme';

const t = copy.athleteCard;

export default function AthleteCardScreen() {
  return (
    <WithMe name="profile-card" title={t.title}>
      {(me) => <CardScreen me={me} />}
    </WithMe>
  );
}

function CardScreen({ me }: { me: UserView }) {
  const goBack = useGoBack('/profile/me');
  const { showToast } = useToast();
  // There is no file yet: the picture comes with the real sharing (APP.md, 8.13).
  const finish = (message: string) => {
    haptic.success();
    showToast(message);
  };
  return (
    <Screen
      name="profile-card"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
      footer={
        <View style={styles.footer}>
          <Button
            variant="primary"
            full
            size="lg"
            icon={Share2}
            label={t.share}
            testID="card-share"
            onPress={() => finish(t.shared)}
          />
          <Button
            full
            variant="ghost"
            icon={Download}
            label={t.save}
            testID="card-save"
            onPress={() => finish(t.saved)}
          />
        </View>
      }
    >
      <ThemeScope scheme="dark">
        <AthleteCard me={me} />
      </ThemeScope>
    </Screen>
  );
}

const NUMBERS = ['workouts', 'km', 'hours'] as const;

function AthleteCard({ me }: { me: UserView }) {
  const { colors } = useTheme();
  const best = bestRecord(me);
  return (
    <View
      accessibilityLabel={t.label(me.name)}
      testID="athlete-card"
      style={[styles.card, { borderColor: colors.glass }]}
    >
      <LinearGradient
        colors={gradients.blue}
        locations={[0, 0.72, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[colors.glass, 'transparent', colors.glass]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 0.7 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.spread}>
        <Wordmark />
        <View style={styles.badges}>
          {me.isPro ? <ProBadge /> : null}
          <LevelBadge tier={me.tier.tier} />
        </View>
      </View>
      <View style={styles.who}>
        <LevelRing progress={me.tier.progress} size={64}>
          <Avatar id={me.id} name={me.name} size="lg" />
        </LevelRing>
        <View style={styles.flex}>
          <Text numberOfLines={2} style={styles.name}>
            {me.name}
          </Text>
          <Text variant="callout">{me.sports.map((id) => sports[id].name).join(' · ')}</Text>
        </View>
      </View>
      <View style={styles.numbers}>
        {NUMBERS.map((id) => (
          <View key={id} style={styles.flex}>
            <Text variant="metric">{formatNumber(me.stats[id])}</Text>
            <Text variant="callout">{copy.profile.stats[id]}</Text>
          </View>
        ))}
      </View>
      <View style={styles.bottom}>
        <View style={styles.best}>
          {best ? (
            <>
              <Text variant="callout">
                {t.best} · {best.label}
              </Text>
              <Text numberOfLines={1} style={styles.record}>
                {recordValue(best)}
              </Text>
            </>
          ) : null}
          <Text variant="callout">{t.scan}</Text>
        </View>
        <QrCode seed={me.id} size={92} accessibilityLabel={t.qr} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { justifyContent: 'center' },
  footer: { gap: space.sm },
  card: {
    minHeight: 460,
    padding: space.xl,
    justifyContent: 'space-between',
    gap: space.xl,
    borderWidth: 1,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badges: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  name: { fontFamily: fonts.tight, fontSize: 38, lineHeight: 39, textTransform: 'uppercase' },
  numbers: { flexDirection: 'row', gap: space.md },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg },
  record: { fontFamily: fonts.tight, fontSize: 46, lineHeight: 50 },
  best: { flex: 1, gap: space.xs },
});

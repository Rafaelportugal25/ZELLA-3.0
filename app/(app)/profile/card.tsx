import { Download, Share2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { WithMe } from '@/components/feature/create/Editor';
import {
  Avatar,
  Button,
  LevelBadge,
  LevelRing,
  Photo,
  PhotoShade,
  ProBadge,
  QrCode,
  Screen,
  Text,
  Wordmark,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useGoBack } from '@/hooks/use-go-back';
import { usePicture } from '@/hooks/use-picture';
import { appUrl } from '@/lib/app-url';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { coverSeed } from '@/lib/photos';
import { bestRecord, recordValue } from '@/lib/profile';
import type { UserView } from '@/services';
import { fonts, radius, space, ThemeScope, useTheme } from '@/theme';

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
  const { ref, busy, share, save } = usePicture('zella-cartao');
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
            disabled={busy}
            onPress={share}
          />
          <Button
            full
            variant="ghost"
            icon={Download}
            label={t.save}
            testID="card-save"
            disabled={busy}
            onPress={save}
          />
        </View>
      }
    >
      <ThemeScope scheme="dark">
        <View ref={ref} collapsable={false}>
          <AthleteCard me={me} />
        </View>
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
      <Photo seed={coverSeed(me.sports[0])} />
      <PhotoShade tone />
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
          <Text variant="hero" numberOfLines={2}>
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
        <QrCode data={appUrl(`/profile/${me.id}`)} size={92} accessibilityLabel={t.qr} />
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
  numbers: { flexDirection: 'row', gap: space.md },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg },
  record: { fontFamily: fonts.tight, fontSize: 46, lineHeight: 50 },
  best: { flex: 1, gap: space.xs },
});

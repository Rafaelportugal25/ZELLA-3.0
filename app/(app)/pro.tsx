import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import {
  CalendarSync,
  ChartLine,
  Check,
  Crown,
  MessageCircle,
  Minus,
  UsersRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useConfirm } from '@/components/feature/create/use-leave-guard';
import {
  Button,
  Card,
  Confetti,
  OptionCard,
  ProBadge,
  Screen,
  Text,
  useSheet,
  useToast,
} from '@/components/ui';
import { PRO_PRICING } from '@/config/pro';
import { useIsPro, useSetPro } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatNumber, formatPrice } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { gradients, layout, radius, space, ThemeScope, useTheme } from '@/theme';

const t = copy.pro;
type Cycle = keyof typeof t.cycles;
type Benefit = keyof typeof t.benefits;

const MONTHS = 12;
const yearlyByMonth = PRO_PRICING.yearly / MONTHS;
/** Rounded down, so it never promises more than it saves. */
const saving = formatNumber(Math.floor((1 - yearlyByMonth / PRO_PRICING.monthly) * 100));

const benefits: { id: Benefit; icon: LucideIcon }[] = [
  { id: 'adaptive_plan', icon: CalendarSync },
  { id: 'coach', icon: MessageCircle },
  { id: 'advanced_insights', icon: ChartLine },
  { id: 'compare_athletes', icon: UsersRound },
];
const table: { id: keyof typeof t.table; isFree: boolean }[] = [
  { id: 'social', isFree: true },
  { id: 'profile', isFree: true },
  { id: 'insights', isFree: true },
  { id: 'week', isFree: true },
  { id: 'adaptive', isFree: false },
  { id: 'coach', isFree: false },
  { id: 'advanced', isFree: false },
  { id: 'peers', isFree: false },
];

export default function ProScreen() {
  const isPro = useIsPro();
  /** Subscribed just now: the screen celebrates. */
  const [isNew, setIsNew] = useState(false);
  return isPro ? <Active isNew={isNew} /> : <Offer onSubscribed={() => setIsNew(true)} />;
}

function Offer({ onSubscribed }: { onSubscribed: () => void }) {
  const goBack = useGoBack();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { openSheet } = useSheet();
  const { showToast } = useToast();
  const [cycle, setCycle] = useState<Cycle>('yearly');
  const reason = from && from in t.reasons ? t.reasons[from as keyof typeof t.reasons] : t.text;
  return (
    <Screen
      name="pro"
      header={{ onBack: goBack }}
      contentStyle={styles.page}
      footer={
        <Button
          full
          size="lg"
          label={t.trial}
          testID="pro-trial"
          onPress={() =>
            openSheet(<Subscribe cycle={cycle} onSubscribed={onSubscribed} />, {
              title: t.sheet.title,
            })
          }
        />
      }
    >
      <Hero title={t.title} text={reason} />
      <View style={styles.benefits}>
        {benefits.map(({ id, icon }) => (
          <BenefitRow key={id} icon={icon} {...t.benefits[id]} />
        ))}
      </View>
      <View style={styles.group}>
        <OptionCard
          title={t.cycles.yearly}
          text={`${formatPrice(PRO_PRICING.yearly)} ${t.perYear} · ${t.save(saving)}`}
          selected={cycle === 'yearly'}
          testID="cycle-yearly"
          onPress={() => setCycle('yearly')}
        />
        <OptionCard
          title={t.cycles.monthly}
          text={`${formatPrice(PRO_PRICING.monthly)} ${t.perMonth}`}
          selected={cycle === 'monthly'}
          testID="cycle-monthly"
          onPress={() => setCycle('monthly')}
        />
        <Text variant="caption" color="muted" align="center">
          {t.demo}
        </Text>
      </View>
      <Compare />
      <View style={styles.legal}>
        <Button
          size="sm"
          variant="ghost"
          label={t.restorePurchase}
          testID="pro-restore"
          style={styles.middle}
          onPress={() => showToast(t.restored)}
        />
        <Text variant="caption" color="muted" align="center">
          {t.legal}
        </Text>
      </View>
    </Screen>
  );
}

function Hero({ title, text }: { title: string; text: string }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <ThemeScope scheme="dark">
      <View style={[styles.hero, { paddingTop: insets.top + layout.headerHeight }]}>
        <LinearGradient
          colors={gradients.achievement}
          locations={[0, 0.7, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1.15 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[gradients.heroGlow, 'transparent']}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.3, y: 0.7 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.crown}>
          <LinearGradient
            colors={gradients.pro}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {/* On the web, only a view is drawn over the gradient. */}
          <View>
            <Crown size={28} color={colors.onFill} strokeWidth={2} />
          </View>
        </View>
        <Text variant="overline">{t.name}</Text>
        <Text variant="h1" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text variant="h3" testID="pro-reason" style={styles.reason}>
          {text}
        </Text>
      </View>
    </ThemeScope>
  );
}

function BenefitRow({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.benefit}>
      <View style={[styles.icon, { backgroundColor: colors.track }]}>
        <Icon size={22} color={colors.brandText} strokeWidth={1.75} />
      </View>
      <View style={styles.flex}>
        <Text variant="h3">{title}</Text>
        <Text color="muted">{text}</Text>
      </View>
    </View>
  );
}

function Compare() {
  const { colors } = useTheme();
  return (
    <Card style={styles.table}>
      <View style={styles.line}>
        <Text variant="h2" style={styles.flex}>
          {t.compare}
        </Text>
        <Text variant="caption" color="muted" align="center" style={styles.cell}>
          {t.free}
        </Text>
        <View style={[styles.cell, styles.center]}>
          <ProBadge />
        </View>
      </View>
      {table.map(({ id, isFree }) => (
        <View
          key={id}
          accessible
          accessibilityLabel={`${t.table[id]}. ${t.free}: ${isFree ? t.has : t.hasNot}. ${t.badge}: ${t.has}`}
          style={[styles.line, { borderTopWidth: 1, borderTopColor: colors.line }]}
        >
          <Text style={styles.flex}>{t.table[id]}</Text>
          {[isFree, true].map((has, i) => (
            <View key={i} style={[styles.cell, styles.center]}>
              {has ? (
                <Check
                  size={18}
                  color={i === 1 ? colors.brandText : colors.ink}
                  strokeWidth={2.5}
                />
              ) : (
                <Minus size={18} color={colors.muted} strokeWidth={2} />
              )}
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

function Subscribe({ cycle, onSubscribed }: { cycle: Cycle; onSubscribed: () => void }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: setPro, isPending } = useSetPro();
  const price =
    cycle === 'yearly'
      ? `${formatPrice(PRO_PRICING.yearly)} ${t.perYear}`
      : `${formatPrice(PRO_PRICING.monthly)} ${t.perMonth}`;
  const confirm = () =>
    setPro(true).then(
      () => {
        onSubscribed();
        closeSheet();
      },
      () => showToast(copy.common.error, 'error'),
    );
  return (
    <View style={styles.sheet}>
      <Text>{t.sheet.text}</Text>
      <Card variant="raised" style={styles.chosen}>
        <Text variant="overline" color="muted">
          {t.sheet.plan}
        </Text>
        <Text variant="h2">{t.cycles[cycle]}</Text>
        <Text>{price}</Text>
        <Text variant="caption" color="muted">
          {cycle === 'yearly' ? t.monthlyEquivalent(formatPrice(yearlyByMonth)) : t.monthlyNote}
        </Text>
        <Text variant="caption" color="muted">
          {t.demo}
        </Text>
      </Card>
      <Button
        full
        size="lg"
        label={t.sheet.confirm}
        loading={isPending}
        testID="pro-confirm"
        onPress={() => void confirm()}
      />
      <Button
        full
        variant="ghost"
        label={t.sheet.cancel}
        testID="pro-not-now"
        onPress={() => closeSheet()}
      />
    </View>
  );
}

/** What a subscriber sees: what is open now and the way out. */
function Active({ isNew }: { isNew: boolean }) {
  const router = useAppRouter();
  const goBack = useGoBack();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: setPro } = useSetPro();
  useEffect(() => {
    if (isNew) haptic.success();
  }, [isNew]);
  const cancel = () =>
    confirm({
      title: t.cancelTitle,
      text: t.cancelText,
      action: t.cancel,
      cancel: t.keep,
      onConfirm: () => {
        setPro(false).then(
          () => showToast(t.cancelled),
          () => showToast(copy.common.error, 'error'),
        );
      },
    });
  return (
    <Screen
      name="pro"
      header={{ onBack: goBack }}
      contentStyle={styles.page}
      footer={
        <View style={styles.group}>
          <Button
            full
            size="lg"
            label={t.done.cta}
            testID="pro-plan"
            onPress={() => router.dismissTo('/plan')}
          />
          <Button
            full
            variant="ghost"
            label={t.done.insights}
            testID="pro-insights"
            onPress={() => router.push('/insights')}
          />
        </View>
      }
    >
      <View testID="pro-active">
        <Animated.View entering={isNew ? ZoomIn.springify().damping(14) : undefined}>
          <Hero title={t.done.title} text={t.done.text} />
        </Animated.View>
        {isNew ? (
          <View style={styles.confetti}>
            <Confetti />
          </View>
        ) : null}
      </View>
      <View style={styles.benefits}>
        {benefits.map(({ id, icon }, i) => (
          <Animated.View
            key={id}
            entering={isNew ? FadeInDown.delay(200 + i * 90).duration(320) : undefined}
          >
            <BenefitRow icon={icon} {...t.benefits[id]} />
          </Animated.View>
        ))}
      </View>
      <View style={styles.legal}>
        <Text variant="caption" color="muted" align="center">
          {t.active}. {t.demo}.
        </Text>
        <Button
          size="sm"
          variant="ghost"
          label={t.cancel}
          testID="pro-cancel"
          style={styles.middle}
          onPress={cancel}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.xxl, paddingTop: 0 },
  hero: {
    marginHorizontal: -layout.gutter,
    paddingHorizontal: layout.gutter,
    paddingBottom: space.xxl,
    gap: space.sm,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.hero,
    borderBottomRightRadius: radius.hero,
  },
  crown: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: space.sm,
  },
  title: { fontSize: 36, lineHeight: 41 },
  reason: { maxWidth: 300 },
  confetti: { position: 'absolute', alignSelf: 'center', top: '45%' },
  benefits: { gap: space.lg },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  icon: {
    width: 48,
    height: 48,
    borderRadius: radius.inner,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: { gap: space.sm },
  table: { gap: 0, paddingVertical: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 46 },
  cell: { width: 52 },
  center: { alignItems: 'center' },
  middle: { alignSelf: 'center' },
  legal: { alignItems: 'center', gap: space.sm },
  sheet: { gap: space.lg },
  chosen: { gap: space.xs },
});

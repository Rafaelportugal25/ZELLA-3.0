import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { ArrowRight } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

import { useReplaceAccountGuard } from '@/components/feature/AuthParts';
import {
  Button,
  Screen,
  SportImage,
  Text,
  useFrameSize,
  useToast,
  Wordmark,
  type SportImageProps,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { useEnter, useSignInAsDemo } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { fonts, gradients, layout, radius, space, ThemeScope, useTheme } from '@/theme';

const t = copy.welcome;
const SLIDE_MS = 4500;

const scenes: SportImageProps[] = [
  { sport: 'run', seed: 'orla', landscape: 'rio', runners: 1 },
  { sport: 'cycling', seed: 'turma', landscape: 'sao_paulo', runners: 3 },
  { sport: 'triathlon', seed: 'plano', runners: 1 },
];

/** Always dark, like any screen built over a photo. */
export default function WelcomeScreen() {
  return (
    <ThemeScope scheme="dark">
      <StatusBar style="light" />
      <Welcome />
    </ThemeScope>
  );
}

function Welcome() {
  const router = useAppRouter();
  const enter = useEnter();
  const guard = useReplaceAccountGuard();
  const { showToast } = useToast();
  const { mutate: signInAsDemo } = useSignInAsDemo();
  const [slide, setSlide] = useState(0);

  const openDemo = () =>
    guard(() =>
      signInAsDemo(undefined, {
        onSuccess: () => enter('/home'),
        onError: () => showToast(copy.common.error, 'error'),
      }),
    );

  return (
    <Screen
      name="welcome"
      scroll={false}
      contentStyle={styles.content}
      background={
        <>
          {scenes.map((scene, i) => (
            <Scene key={scene.seed} {...scene} visible={i <= slide} />
          ))}
          <LinearGradient
            colors={gradients.photoScrim}
            locations={[0.2, 0.72]}
            style={StyleSheet.absoluteFill}
          />
        </>
      }
    >
      <View style={styles.logo}>
        <Wordmark />
      </View>
      <View style={styles.bottom}>
        <Text variant="h1" style={styles.title}>
          {t.title}
        </Text>
        <Text>{t.text}</Text>
        <Slides index={slide} onChange={setSlide} />
        <Button
          full
          size="lg"
          label={t.signup}
          icon={ArrowRight}
          iconPosition="right"
          testID="welcome-signup"
          onPress={() => router.push('/signup')}
        />
        <View style={styles.links}>
          <Button
            variant="ghost"
            label={t.login}
            testID="welcome-login"
            style={styles.link}
            onPress={() => router.push('/login')}
          />
          <Button
            variant="ghost"
            label={t.demo}
            testID="welcome-demo"
            style={styles.link}
            onPress={openDemo}
          />
        </View>
      </View>
    </Screen>
  );
}

/** Scenes are stacked in order, so each one fades in over the previous, never through black. */
function Scene({ visible, ...image }: SportImageProps & { visible: boolean }) {
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(visible ? 1 : 0, { duration: 700 }),
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <SportImage {...image} shape="tall" />
    </Animated.View>
  );
}

/** Advances by itself until the person swipes. Stays still with "reduce motion". */
function Slides({ index, onChange }: { index: number; onChange: (index: number) => void }) {
  const { colors } = useTheme();
  const width = useFrameSize().width - layout.gutter * 2;
  const reduced = useReducedMotion();
  const scroller = useRef<ScrollViewInstance>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (reduced || touched) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % t.slides.length;
      scroller.current?.scrollTo({ x: next * width, animated: true });
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, reduced, touched, width]);

  return (
    <View style={styles.slides}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t.slidesLabel}
        scrollEventThrottle={32}
        onScrollBeginDrag={() => setTouched(true)}
        onScroll={({ nativeEvent }) => {
          const now = Math.round(nativeEvent.contentOffset.x / width);
          if (now !== index && t.slides[now]) onChange(now);
        }}
      >
        {t.slides.map((slide) => (
          <View key={slide.title} style={{ width }}>
            <Text variant="h3">{slide.title}</Text>
            <Text color="muted" style={styles.slideText}>
              {slide.text}
            </Text>
          </View>
        ))}
      </ScrollView>
      <View aria-hidden style={styles.dots}>
        {t.slides.map((slide, i) => (
          <View
            key={slide.title}
            style={[
              styles.dot,
              { backgroundColor: colors.ink },
              i === index ? styles.dotOn : styles.dotOff,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  logo: { height: layout.headerHeight, justifyContent: 'center' },
  bottom: { gap: space.md },
  title: { fontFamily: fonts.extrabold, fontSize: 36, lineHeight: 40, letterSpacing: -1 },
  slides: { gap: space.md, paddingVertical: space.md },
  slideText: { fontSize: 14, lineHeight: 20 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { height: 5, borderRadius: radius.pill },
  dotOn: { width: 22 },
  dotOff: { width: 8, opacity: 0.35 },
  links: { flexDirection: 'row' },
  link: { flex: 1, paddingHorizontal: space.xs },
});

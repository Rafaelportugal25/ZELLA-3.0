import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

import { useReplaceAccountGuard } from '@/components/feature/AuthParts';
import {
  Button,
  Photo,
  PhotoCredit,
  PhotoShade,
  PressableScale,
  Screen,
  Text,
  useToast,
  Wordmark,
} from '@/components/ui';
import { BACKEND_ENABLED } from '@/config/backend';
import { photoSeed } from '@/data/photos';
import { useAppRouter } from '@/hooks/use-app-router';
import { useEnter, useSignInAsDemo } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { fonts, layout, radius, space, ThemeScope, useTheme } from '@/theme';

const t = copy.welcome;
const SCENE_MS = 4000;
const scenes = ['hero-running', 'hero-cycling', 'ropes-01', 'rio-city'].map(photoSeed);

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
  const [scene, setScene] = useScenes();

  const openDemo = () =>
    guard(() =>
      signInAsDemo(undefined, {
        onSuccess: () => enter('/home'),
        onError: (error: unknown) => showToast(errorText(error), 'error'),
      }),
    );

  return (
    <Screen
      name="welcome"
      scroll={false}
      contentStyle={styles.content}
      background={
        <>
          {scenes.map((seed, i) => (
            <Scene key={seed} seed={seed} visible={i === scene} />
          ))}
          <PhotoShade tone />
        </>
      }
    >
      <View style={styles.logo}>
        <Wordmark />
        <PhotoCredit seed={scenes[scene]} />
      </View>
      <View style={styles.bottom}>
        <View style={styles.intro}>
          <Text variant="serif">
            {t.title[0]}
            {'\n'}
            <Text variant="serif" accessibilityRole="none" style={styles.italic}>
              {t.title[1]}
            </Text>
          </Text>
          <Text color="muted">{t.text}</Text>
        </View>
        <Marks value={scene} onChange={setScene} />
        <View style={styles.buttons}>
          <Button
            variant="primary"
            full
            size="lg"
            arrow
            label={t.signup}
            testID="welcome-signup"
            onPress={() => router.push('/signup')}
          />
          <Button
            full
            size="lg"
            label={t.login}
            testID="welcome-login"
            onPress={() => router.push('/login')}
          />
          {BACKEND_ENABLED ? null : (
            <Button full variant="ghost" label={t.demo} testID="welcome-demo" onPress={openDemo} />
          )}
        </View>
      </View>
    </Screen>
  );
}

/** The scene on show. Moves on by itself, unless the person chose one or asked for less motion. */
function useScenes() {
  const reduced = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (reduced || touched) return;
    const timer = setInterval(() => setScene((now) => (now + 1) % scenes.length), SCENE_MS);
    return () => clearInterval(timer);
  }, [reduced, touched]);
  const choose = (index: number) => {
    setTouched(true);
    setScene(index);
  };
  return [scene, choose] as const;
}

function Scene({ seed, visible }: { seed: string; visible: boolean }) {
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(visible ? 1 : 0, { duration: 700 }),
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Photo seed={seed} />
    </Animated.View>
  );
}

function Marks({ value, onChange }: { value: number; onChange: (index: number) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.marks}>
      {scenes.map((seed, i) => (
        <PressableScale
          key={seed}
          onPress={() => onChange(i)}
          accessibilityLabel={t.scene(i + 1, scenes.length)}
          accessibilityState={{ selected: i === value }}
          testID={`welcome-scene-${i}`}
          style={styles.mark}
        >
          <View
            style={[styles.line, { backgroundColor: i === value ? colors.ink : colors.compare }]}
          />
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  logo: {
    height: layout.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottom: { gap: space.md },
  intro: { gap: space.md },
  italic: { fontFamily: fonts.serifItalic },
  marks: { flexDirection: 'row', gap: space.sm },
  mark: { width: 32, height: layout.minTouch, justifyContent: 'center' },
  line: { height: 2, borderRadius: radius.pill },
  buttons: { gap: space.sm },
});

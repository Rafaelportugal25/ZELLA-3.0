import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import {
  CalendarDays,
  ChartNoAxesColumn,
  House,
  Plus,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { layout, motion, radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { useTabBarHidden } from './TabBarVisibility';
import { Text } from './Text';

const items: Record<string, { label: string; short?: string; icon: LucideIcon }> = {
  'home/index': { label: copy.tabs.home, icon: House },
  'events/index': { label: copy.tabs.events, icon: CalendarDays },
  create: { label: copy.tabs.create, icon: Plus },
  'communities/index': {
    label: copy.tabs.communities,
    short: copy.tabs.communitiesShort,
    icon: Users,
  },
  'plan/index': { label: copy.tabs.plan, icon: ChartNoAxesColumn },
};

/** Floating pill. Slides away while scrolling down and returns on scroll up. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const hidden = useTabBarHidden();
  const bottom = Math.max(insets.bottom, layout.tabBarOffset);
  const travel = layout.tabBarHeight + bottom + space.xl;

  // Changing tabs always brings the bar back.
  useEffect(() => {
    hidden.set(withSpring(0, motion.spring));
  }, [hidden, state.index]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: hidden.get() * travel }] }));
  const ios = Platform.OS === 'ios';

  return (
    <Animated.View
      role="tablist"
      testID="tab-bar"
      style={[
        styles.bar,
        {
          bottom,
          backgroundColor: ios ? colors.barBlur : colors.bar,
          borderColor: colors.line,
          boxShadow: isDark ? undefined : `0px 8px 24px ${colors.shadow}`,
        },
        slide,
      ]}
    >
      {ios ? (
        <View style={styles.blurClip}>
          <BlurView
            intensity={40}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      {state.routes.map((route, index) => {
        const item = items[route.name];
        if (!item) return null;
        const focused = state.index === index;
        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <TabItem
            key={route.key}
            {...item}
            focused={focused}
            raised={route.name === 'create'}
            onPress={onPress}
            testID={`tab-${route.name.split('/')[0]}`}
          />
        );
      })}
    </Animated.View>
  );
}

interface TabItemProps {
  label: string;
  /** On the bar, when the name does not fit. */
  short?: string;
  icon: LucideIcon;
  focused: boolean;
  raised: boolean;
  onPress: () => void;
  testID: string;
}

function TabItem({
  label,
  short = label,
  icon: Icon,
  focused,
  raised,
  onPress,
  testID,
}: TabItemProps) {
  const { colors } = useTheme();
  const active = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    active.set(withSpring(focused ? 1 : 0, motion.spring));
  }, [active, focused]);

  const dot = useAnimatedStyle(() => ({
    opacity: active.get(),
    transform: [{ scale: 0.6 + active.get() * 0.4 }],
  }));

  if (raised) {
    return (
      <PressableScale
        onPress={onPress}
        testID={testID}
        role="tab"
        accessibilityLabel={label}
        aria-selected={false}
        style={[styles.plus, { backgroundColor: colors.blue }]}
      >
        <Icon size={28} color={colors.onBlue} strokeWidth={2.25} />
      </PressableScale>
    );
  }
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      role="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      aria-selected={focused}
      style={[styles.item, focused ? styles.wide : null]}
    >
      <Animated.View style={[styles.dot, { backgroundColor: colors.ink }, dot]} />
      {/* The View keeps the icon above the absolutely positioned dot on the web. */}
      <View style={styles.inside}>
        <Icon size={22} color={focused ? colors.bg : colors.muted} strokeWidth={1.75} />
        {focused ? (
          <Text variant="callout" color="bg" numberOfLines={1} maxFontSizeMultiplier={1.1}>
            {short}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: layout.tabBarGutter,
    right: layout.tabBarGutter,
    height: layout.tabBarHeight,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  blurClip: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  item: { minWidth: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  wide: { paddingHorizontal: space.md + 2 },
  inside: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.pill,
  },
  plus: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

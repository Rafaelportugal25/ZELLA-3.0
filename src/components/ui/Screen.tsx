import type { ReactNode, Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
  type FlatListProps,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, motion, space, useTheme } from '@/theme';

import { Header, type HeaderProps } from './Header';
import { useTabBarHidden } from './TabBarVisibility';

interface FrameProps {
  /** Becomes testID="screen-<name>". */
  name: string;
  header?: HeaderProps;
  /** Leaves room for the floating tab bar and hides it while scrolling down. */
  withTabBar?: boolean;
  /** Stays at the bottom, above the keyboard, while the content scrolls. */
  footer?: ReactNode;
  /** Fills the whole screen behind the content, e.g. a photo. */
  background?: ReactNode;
}

interface RefreshProps {
  onRefresh?: () => void;
  refreshing?: boolean;
}

export interface ScreenProps extends FrameProps, RefreshProps {
  children: ReactNode;
  scroll?: boolean;
  scrollRef?: Ref<ScrollViewInstance>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Runs when the content grows, e.g. to follow a conversation. */
  onContentSizeChange?: () => void;
}

export function Screen({
  children,
  scroll = true,
  scrollRef,
  onRefresh,
  refreshing,
  contentStyle,
  onContentSizeChange,
  ...frame
}: ScreenProps) {
  const { scrollY, onScroll } = useScreenScroll(frame.withTabBar);
  const padding = useScreenPadding(frame);
  const refreshControl = useRefreshControl(padding.paddingTop, { onRefresh, refreshing });
  return (
    <ScreenFrame {...frame} scrollY={scrollY}>
      {scroll ? (
        <Animated.ScrollView
          ref={scrollRef as Ref<Animated.ScrollView>}
          onScroll={onScroll}
          onContentSizeChange={onContentSizeChange}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={!frame.footer}
          contentContainerStyle={[styles.content, padding, contentStyle]}
          refreshControl={refreshControl}
        >
          {children}
        </Animated.ScrollView>
      ) : (
        <View style={[styles.root, padding, contentStyle]}>{children}</View>
      )}
    </ScreenFrame>
  );
}

export interface ListScreenProps<Item>
  extends
    FrameProps,
    RefreshProps,
    Pick<
      FlatListProps<Item>,
      | 'data'
      | 'keyExtractor'
      | 'ListHeaderComponent'
      | 'ListFooterComponent'
      | 'ListEmptyComponent'
      | 'onEndReached'
    > {
  renderItem: (info: { item: Item; index: number }) => React.ReactElement | null;
  gap?: number;
  contentStyle?: StyleProp<ViewStyle>;
  listRef?: Ref<Animated.FlatList<Item>>;
}

/** Screen for long lists: only the rows near the visible area are mounted. */
export function ListScreen<Item>({
  name,
  header,
  withTabBar,
  footer,
  background,
  onRefresh,
  refreshing,
  gap = space.lg,
  contentStyle,
  listRef,
  ...list
}: ListScreenProps<Item>) {
  const frame = { name, header, withTabBar, footer, background };
  const { scrollY, onScroll } = useScreenScroll(withTabBar);
  const padding = useScreenPadding(frame);
  const refreshControl = useRefreshControl(padding.paddingTop, { onRefresh, refreshing });
  return (
    <ScreenFrame {...frame} scrollY={scrollY}>
      <Animated.FlatList
        ref={listRef}
        {...list}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={!footer}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        onEndReachedThreshold={1.5}
        removeClippedSubviews={Platform.OS === 'android'}
        ItemSeparatorComponent={() => <View style={{ height: gap }} />}
        contentContainerStyle={[styles.content, padding, contentStyle]}
        refreshControl={refreshControl}
      />
    </ScreenFrame>
  );
}

function ScreenFrame({
  name,
  header,
  footer,
  background,
  scrollY,
  children,
}: FrameProps & { scrollY: SharedValue<number>; children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const content = (
    <>
      {children}
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              borderTopColor: colors.line,
              backgroundColor: colors.bg,
              paddingBottom: Math.max(insets.bottom, space.lg),
            },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </>
  );
  return (
    <View testID={`screen-${name}`} style={[styles.root, { backgroundColor: colors.bg }]}>
      {background ? <View style={styles.background}>{background}</View> : null}
      {footer ? (
        <KeyboardAvoidingView behavior="padding" style={styles.root}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
      {header ? <Header {...header} scrollY={scrollY} /> : null}
    </View>
  );
}

/** Points scrolled in one direction before the tab bar reacts. */
const TOGGLE_AFTER = 12;

/** Follows the scroll position and hides the tab bar on the way down. */
function useScreenScroll(withTabBar = false) {
  const scrollY = useSharedValue(0);
  const tabBarHidden = useTabBarHidden();
  const wasGoingDown = useSharedValue(true);
  const turnY = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler({
    onScroll: ({ contentOffset, contentSize, layoutMeasurement }) => {
      const y = contentOffset.y;
      const previous = scrollY.get();
      if (y === previous) return; // The web can report the same position twice.
      const goingDown = y > previous;
      scrollY.set(y);
      if (!withTabBar) return;

      const end = contentSize.height - layoutMeasurement.height;
      if (y <= 8) {
        turnY.set(0);
        tabBarHidden.set(withSpring(0, motion.spring));
        return;
      }
      if (y > end) return; // iOS bounce at the bottom is not a scroll up.
      // Distance since the last change of direction, so slow and fast scrolls behave the same.
      if (goingDown !== wasGoingDown.get()) {
        wasGoingDown.set(goingDown);
        turnY.set(previous);
      }
      const travelled = y - turnY.get();
      if (travelled > TOGGLE_AFTER && y > layout.headerHeight) {
        tabBarHidden.set(withSpring(1, motion.spring));
      } else if (travelled < -TOGGLE_AFTER) {
        tabBarHidden.set(withSpring(0, motion.spring));
      }
    },
  });
  return { scrollY, onScroll };
}

function useScreenPadding({ header, withTabBar, footer }: FrameProps) {
  const insets = useSafeAreaInsets();
  return {
    paddingTop: insets.top + (header ? layout.headerHeight : 0),
    paddingBottom: withTabBar
      ? layout.tabBarHeight + Math.max(insets.bottom, layout.tabBarOffset) + space.xxxl
      : footer
        ? space.xxl
        : insets.bottom + space.xxl,
    paddingHorizontal: layout.gutter,
  };
}

function useRefreshControl(top: number, { onRefresh, refreshing = false }: RefreshProps) {
  const { colors } = useTheme();
  return onRefresh ? (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.ink}
      progressViewOffset={top}
    />
  ) : undefined;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
  background: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none' },
  footer: { borderTopWidth: 1, paddingTop: space.md, paddingHorizontal: layout.gutter },
});

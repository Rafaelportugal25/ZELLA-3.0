import { X } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { copy } from '@/lib/copy';
import { layout, motion, radius, space, useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { useFrameSize } from './PhoneFrame';
import { Text } from './Text';

interface SheetOptions {
  title?: string;
  /** Runs whenever the sheet goes away, whatever closed it. */
  onClosed?: () => void;
}

interface SheetApi {
  openSheet: (content: ReactNode, options?: SheetOptions) => void;
  /** Runs `then` after the exit animation, e.g. to navigate or show a toast. */
  closeSheet: (then?: () => void) => void;
}

const SheetContext = createContext<SheetApi | null>(null);

export function useSheet(): SheetApi {
  const api = useContext(SheetContext);
  if (!api) throw new Error('useSheet needs SheetProvider');
  return api;
}

interface OpenSheet extends SheetOptions {
  id: number;
  content: ReactNode;
}

export function SheetProvider({ children }: PropsWithChildren) {
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [closing, setClosing] = useState(false);
  const nextId = useRef(0);
  const onClosedRef = useRef<SheetOptions['onClosed']>(undefined);
  const afterClose = useRef<(() => void) | undefined>(undefined);

  const openSheet = useCallback<SheetApi['openSheet']>((content, options) => {
    nextId.current += 1;
    afterClose.current = undefined;
    onClosedRef.current = options?.onClosed;
    setClosing(false);
    setSheet({ id: nextId.current, content, ...options });
  }, []);

  const closeSheet = useCallback<SheetApi['closeSheet']>((then) => {
    afterClose.current = then;
    setClosing(true);
  }, []);

  // Press handlers pass their event, which must not be taken for the `then` callback.
  const requestClose = useCallback(() => closeSheet(), [closeSheet]);

  const onClosed = useCallback(() => {
    setSheet(null);
    setClosing(false);
    onClosedRef.current?.();
    onClosedRef.current = undefined;
    const then = afterClose.current;
    afterClose.current = undefined;
    then?.();
  }, []);

  const api = useMemo(() => ({ openSheet, closeSheet }), [openSheet, closeSheet]);

  return (
    <SheetContext value={api}>
      {children}
      {sheet ? (
        <SheetHost onRequestClose={requestClose}>
          <SheetPanel
            key={sheet.id}
            title={sheet.title}
            closing={closing}
            onRequestClose={requestClose}
            onClosed={onClosed}
          >
            {sheet.content}
          </SheetPanel>
        </SheetHost>
      ) : null}
    </SheetContext>
  );
}

/** Native uses a transparent Modal. On the web a Modal would escape the phone frame, so it is inline. */
function SheetHost({
  children,
  onRequestClose,
}: PropsWithChildren<{ onRequestClose: () => void }>) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onRequestClose();
    };
    document.addEventListener('keydown', onKey);
    // The back button of the browser changes the screen underneath.
    window.addEventListener('popstate', onRequestClose);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onRequestClose);
    };
  }, [onRequestClose]);

  if (Platform.OS === 'web') return <View style={styles.host}>{children}</View>;
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}
    >
      <GestureHandlerRootView style={styles.fill}>{children}</GestureHandlerRootView>
    </Modal>
  );
}

interface SheetPanelProps extends PropsWithChildren {
  title?: string;
  closing: boolean;
  onRequestClose: () => void;
  onClosed: () => void;
}

function SheetPanel({ title, closing, onRequestClose, onClosed, children }: SheetPanelProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: frameHeight } = useFrameSize();
  const offset = useSharedValue(frameHeight);

  useEffect(() => {
    if (!closing) {
      offset.set(withSpring(0, motion.spring));
      return;
    }
    offset.set(
      withTiming(frameHeight, { duration: 220, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(onClosed);
      }),
    );
  }, [closing, frameHeight, offset, onClosed]);

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (event) => {
      // Dragging up only stretches a little.
      const y = event.translationY;
      offset.set(y > 0 ? y : y / 8);
    },
    onDeactivate: (event) => {
      if (event.translationY > 110 || event.velocityY > 900) scheduleOnRN(onRequestClose);
      else offset.set(withSpring(0, motion.spring));
    },
  });

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.max(0, offset.get()) / (frameHeight * 0.6)),
  }));

  return (
    <View style={styles.fill} accessibilityViewIsModal role="dialog" aria-modal aria-label={title}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrimStyle]}
      >
        <Pressable
          testID="sheet-backdrop"
          accessibilityRole="button"
          accessibilityLabel={copy.common.close}
          onPress={onRequestClose}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        testID="sheet"
        style={[
          styles.panel,
          {
            maxHeight: frameHeight * 0.9,
            // The extra tail covers the gap when the panel is stretched upwards.
            paddingBottom: insets.bottom + space.xl + TAIL,
            backgroundColor: colors.surface2,
            borderColor: colors.line,
          },
          panelStyle,
        ]}
      >
        <GestureDetector gesture={pan}>
          <View collapsable={false} style={styles.grip}>
            <View style={[styles.handle, { backgroundColor: colors.muted }]} />
            {title ? (
              <View style={styles.titleRow}>
                <Text variant="headline" accessibilityRole="header" style={styles.title}>
                  {title}
                </Text>
                <IconButton
                  icon={X}
                  label={copy.common.close}
                  onPress={onRequestClose}
                  testID="sheet-close"
                />
              </View>
            ) : null}
          </View>
        </GestureDetector>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const TAIL = 40;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  host: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    overflow: 'hidden',
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -TAIL,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
  },
  grip: { paddingTop: space.md, paddingHorizontal: layout.gutter, paddingBottom: space.md },
  handle: { width: 40, height: 4, borderRadius: radius.pill, alignSelf: 'center', opacity: 0.5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginTop: space.lg },
  title: { flex: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: layout.gutter, paddingBottom: space.sm },
});

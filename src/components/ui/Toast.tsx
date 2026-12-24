import { Check, TriangleAlert } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, SlideInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/lib/haptics';
import { layout, radius, space, useTheme } from '@/theme';

import { Text } from './Text';

type ToastKind = 'success' | 'error';
interface ToastApi {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
const DURATION = 2600;

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast needs ToastProvider');
  return api;
}

export function ToastProvider({ children }: PropsWithChildren) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; kind: ToastKind } | null>(null);
  const nextId = useRef(0);

  const showToast = useCallback<ToastApi['showToast']>((message, kind = 'success') => {
    nextId.current += 1;
    haptic[kind]();
    setToast({ id: nextId.current, message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DURATION);
    return () => clearTimeout(timer);
  }, [toast]);

  const api = useMemo(() => ({ showToast }), [showToast]);
  const isError = toast?.kind === 'error';
  const Icon = isError ? TriangleAlert : Check;

  return (
    <ToastContext value={api}>
      {children}
      <View style={[styles.host, { top: insets.top + space.md }]}>
        {toast ? (
          <Animated.View
            key={toast.id}
            entering={SlideInUp.springify().damping(18)}
            exiting={FadeOutUp.duration(180)}
            testID="toast"
            role="alert"
            accessibilityLiveRegion="polite"
            style={[
              styles.toast,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.line,
                boxShadow: `0px 8px 24px ${colors.shadow}`,
              },
            ]}
          >
            <View
              style={[styles.icon, { backgroundColor: isError ? colors.badFill : colors.volt }]}
            >
              <Icon size={16} color={isError ? colors.onFill : colors.voltInk} strokeWidth={2.5} />
            </View>
            <Text variant="h3" style={styles.message}>
              {toast.message}
            </Text>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: layout.gutter,
    right: layout.gutter,
    zIndex: 20,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    maxWidth: '100%',
    paddingVertical: space.md,
    paddingLeft: space.md,
    paddingRight: space.xl,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});

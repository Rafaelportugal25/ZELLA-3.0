import { createContext, useContext, type PropsWithChildren } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { frame } from '@/theme';

const FrameContext = createContext<{ width: number; height: number } | null>(null);

/** Size of the area the app draws in. Use it instead of useWindowDimensions. */
export function useFrameSize() {
  const framed = useContext(FrameContext);
  const { width, height } = useWindowDimensions();
  return framed ?? { width, height };
}

/** On wide browser windows, shows the app inside a centered 390 x 844 phone. */
export function PhoneFrame({ children }: PropsWithChildren) {
  const window = useWindowDimensions();
  const framed = Platform.OS === 'web' && window.width >= frame.minWindowWidth;
  const size = { width: frame.width, height: Math.min(frame.height, window.height - 32) };

  // One tree shape for both modes, so resizing the window never remounts the app.
  return (
    <FrameContext value={framed ? size : null}>
      <View style={framed ? styles.backdrop : styles.fill}>
        <View testID="phone-frame" style={framed ? [styles.phone, size] : styles.fill}>
          <FrameInsets framed={framed}>{children}</FrameInsets>
        </View>
      </View>
    </FrameContext>
  );
}

function FrameInsets({ framed, children }: PropsWithChildren<{ framed: boolean }>) {
  const device = useContext(SafeAreaInsetsContext);
  const insets = framed ? { top: 16, right: 0, bottom: 8, left: 0 } : device;
  return <SafeAreaInsetsContext value={insets}>{children}</SafeAreaInsetsContext>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: frame.backdrop,
  },
  phone: {
    boxSizing: 'content-box',
    borderRadius: frame.radius,
    borderWidth: 1,
    borderColor: frame.border,
    overflow: 'hidden',
  },
});

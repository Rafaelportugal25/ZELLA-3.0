import { createContext, useContext, type PropsWithChildren } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

const Context = createContext<SharedValue<number> | null>(null);

/** 0 = tab bar visible, 1 = hidden. Screens write it while scrolling; TabBar reads it. */
export function useTabBarHidden(): SharedValue<number> {
  const value = useContext(Context);
  if (!value) throw new Error('useTabBarHidden needs TabBarVisibilityProvider');
  return value;
}

export function TabBarVisibilityProvider({ children }: PropsWithChildren) {
  const hidden = useSharedValue(0);
  return <Context value={hidden}>{children}</Context>;
}

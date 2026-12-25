import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif/400Regular_Italic';
import { InterTight_500Medium } from '@expo-google-fonts/inter-tight/500Medium';
import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold';
import { InterTight_700Bold } from '@expo-google-fonts/inter-tight/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  PhoneFrame,
  SheetProvider,
  TabBarVisibilityProvider,
  ToastProvider,
} from '@/components/ui';
import { useSessionEnd } from '@/hooks/use-auth';
import { useHydrated } from '@/hooks/use-hydrated';
import { isServiceError } from '@/services';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Data is local: one retry is enough before showing the error state.
const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      // Erased, or closed to me: what was here before must not stay on screen.
      if (isServiceError(error, 'not_found') || isServiceError(error, 'not_allowed')) {
        query.setState({ data: undefined });
      }
    },
  }),
  defaultOptions: {
    // The demo data lives in the phone: being offline must not hold anything back.
    // A day in memory, so the copy kept for when there is no internet has more than the last screen.
    queries: { retry: 1, staleTime: 30_000, gcTime: 86_400_000, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    InterTight_500Medium,
    InterTight_600SemiBold,
    InterTight_700Bold,
  });
  const hydrated = useHydrated();
  // A font that fails to load must not lock the user out: fall back to the system font.
  const ready = hydrated && (fontsLoaded || fontError !== null);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <PhoneFrame>
              <ToastProvider>
                <SheetProvider>
                  <TabBarVisibilityProvider>
                    <Navigator />
                  </TabBarVisibilityProvider>
                </SheetProvider>
              </ToastProvider>
            </PhoneFrame>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Navigator() {
  const { colors, isDark } = useTheme();
  useSessionEnd();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined);
  }, [colors.bg]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ThemePreferenceProvider } from '@/hooks/useColors';
import { THEME_PREFERENCE_KEY, ThemePreference } from '@/lib/types';

// Keep native splash visible only until our first React frame paints
void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, gcTime: 5 * 60_000 },
  },
});

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: 'رجوع' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  // Load Inter asynchronously WITHOUT blocking initial app paint or data hydration
  useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [themePref, setThemePref] = useState<ThemePreference>('system');

  useEffect(() => {
    // Hand off from native AVD splash to our smooth in-app animated intro immediately
    const raf = requestAnimationFrame(() => {
      void SplashScreen.hideAsync();
    });
    void AsyncStorage.getItem(THEME_PREFERENCE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setThemePref(saved);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const updateThemePref = (pref: ThemePreference) => {
    setThemePref(pref);
    void AsyncStorage.setItem(THEME_PREFERENCE_KEY, pref);
  };

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ThemePreferenceProvider
            preference={themePref}
            setPreference={updateThemePref}
          >
            <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0B101D' }}>
              <KeyboardProvider>
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </ThemePreferenceProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

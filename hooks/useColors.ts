import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import colors from '@/constants/colors';
import { ThemePreference } from '@/lib/types';

type ThemeContextValue = {
  preference: ThemePreference;
  scheme: 'light' | 'dark';
  setPreference: (pref: ThemePreference) => void;
  cycleTheme: () => void;
};

const ThemePreferenceContext = createContext<ThemeContextValue | null>(null);

export function ThemePreferenceProvider({
  preference,
  setPreference,
  children,
}: {
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const scheme: 'light' | 'dark' =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      scheme,
      setPreference,
      cycleTheme: () => {
        const next: ThemePreference =
          scheme === 'dark' ? 'light' : 'dark';
        setPreference(next);
      },
    }),
    [preference, scheme, setPreference],
  );

  return React.createElement(
    ThemePreferenceContext.Provider,
    { value },
    children,
  );
}

export function useThemeMode() {
  const ctx = useContext(ThemePreferenceContext);
  const systemScheme = useColorScheme();
  if (ctx) return ctx;
  const scheme: 'light' | 'dark' = systemScheme === 'dark' ? 'dark' : 'light';
  return {
    preference: 'system' as ThemePreference,
    scheme,
    setPreference: () => {},
    cycleTheme: () => {},
  };
}

/**
 * Returns the design tokens for the active color scheme.
 */
export function useColors() {
  const { scheme } = useThemeMode();
  const palette = scheme === 'dark' ? colors.dark : colors.light;
  return { ...palette, radius: colors.radius, isDark: scheme === 'dark' };
}

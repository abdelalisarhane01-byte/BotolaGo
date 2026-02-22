import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Appearance, type ColorSchemeName } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Color tokens for light and dark ─────────────────────────────────────────

export interface ThemeColors {
  // Brand (same in both modes)
  primaryDark: string;
  primaryAccent: string;
  primaryGradient: readonly [string, string];
  accentPink: string;

  // Surfaces
  background: string;
  surface: string;
  card: string;

  // Text
  text: string;
  textSecondary: string;
  textWhite: string;

  // UI
  border: string;
  borderLight: string;
  scoreBadge: string;

  // Semantic
  success: string;
  error: string;
  warning: string;

  // Ratings
  ratingLow: string;
  ratingMedium: string;
  ratingGood: string;
  ratingExcellent: string;

  // Tab bar
  tabBar: string;
  tabInactive: string;
}

export const lightColors: ThemeColors = {
  primaryDark: '#003399',
  primaryAccent: '#0066FF',
  primaryGradient: ['#003399', '#0066FF'] as const,
  accentPink: '#FF2882',

  background: '#F5F5F5',
  surface: '#FFFFFF',
  card: '#FFFFFF',

  text: '#003399',
  textSecondary: '#666666',
  textWhite: '#FFFFFF',

  border: '#E0E0E0',
  borderLight: '#EEEEEE',
  scoreBadge: '#003399',

  success: '#00C853',
  error: '#D32F2F',
  warning: '#FF9800',

  ratingLow: '#D32F2F',
  ratingMedium: '#FF9800',
  ratingGood: '#43A047',
  ratingExcellent: '#1565C0',

  tabBar: '#FFFFFF',
  tabInactive: '#999999',
};

export const darkColors: ThemeColors = {
  primaryDark: '#4D8FFF',
  primaryAccent: '#4D8FFF',
  primaryGradient: ['#1A3A6B', '#2D5FAA'] as const,
  accentPink: '#FF4D94',

  background: '#0D1117',
  surface: '#161B22',
  card: '#21262D',

  text: '#F0F6FC',
  textSecondary: '#8B949E',
  textWhite: '#FFFFFF',

  border: '#30363D',
  borderLight: '#21262D',
  scoreBadge: '#4D8FFF',

  success: '#3FB950',
  error: '#F85149',
  warning: '#D29922',

  ratingLow: '#F85149',
  ratingMedium: '#D29922',
  ratingGood: '#3FB950',
  ratingExcellent: '#58A6FF',

  tabBar: '#161B22',
  tabInactive: '#8B949E',
};

// ─── Context ─────────────────────────────────────────────────────────────────

export type AppearanceMode = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  colors: ThemeColors;
  isDark: boolean;
  mode: AppearanceMode;
  setMode: (mode: AppearanceMode) => void;
}

const ThemeCtx = createContext<ThemeContextValue>({
  colors: lightColors,
  isDark: false,
  mode: 'system',
  setMode: () => {},
});

const APPEARANCE_KEY = '@botolago_appearance';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<AppearanceMode>('system');
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName>(Appearance.getColorScheme());

  // Listen to system theme changes
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  // Load saved preference
  useEffect(() => {
    AsyncStorage.getItem(APPEARANCE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setModeState(saved);
      }
    }).catch(() => {});
  }, []);

  const setMode = useCallback((m: AppearanceMode) => {
    setModeState(m);
    AsyncStorage.setItem(APPEARANCE_KEY, m).catch(() => {});
  }, []);

  const isDark =
    mode === 'dark' || (mode === 'system' && systemScheme === 'dark');

  const themeColors = isDark ? darkColors : lightColors;

  return (
    <ThemeCtx.Provider value={{ colors: themeColors, isDark, mode, setMode }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeCtx);
}

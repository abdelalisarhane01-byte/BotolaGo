import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Appearance, type ColorSchemeName } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Color tokens for light and dark ─────────────────────────────────────────

export interface ThemeColors {
  // Brand
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryAccent: string;
  primaryGradient: readonly [string, string];
  accent: string;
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
  primary: '#0055FF',
  primaryDark: '#0044CC',
  primaryLight: '#3B82F6',
  primaryAccent: '#0055FF',
  primaryGradient: ['#0044CC', '#0055FF'] as const,
  accent: '#FFD700',
  accentPink: '#FF2882',

  background: '#F8FAFC',
  surface: '#FFFFFF',
  card: '#FFFFFF',

  text: '#1A1A2E',
  textSecondary: '#6B7280',
  textWhite: '#FFFFFF',

  border: '#E5E7EB',
  borderLight: '#F1F5F9',
  scoreBadge: '#0055FF',

  success: '#10B981',
  error: '#EF4444',
  warning: '#F59E0B',

  ratingLow: '#EF4444',
  ratingMedium: '#F59E0B',
  ratingGood: '#10B981',
  ratingExcellent: '#0055FF',

  tabBar: '#FFFFFF',
  tabInactive: '#9CA3AF',
};

export const darkColors: ThemeColors = {
  primary: '#3B82F6',
  primaryDark: '#2563EB',
  primaryLight: '#60A5FA',
  primaryAccent: '#3B82F6',
  primaryGradient: ['#1E3A5F', '#2563EB'] as const,
  accent: '#FFD700',
  accentPink: '#FF4D94',

  background: '#111827',
  surface: '#1F2937',
  card: '#374151',

  text: '#F0F6FC',
  textSecondary: '#9CA3AF',
  textWhite: '#FFFFFF',

  border: '#1F2937',
  borderLight: '#374151',
  scoreBadge: '#3B82F6',

  success: '#10B981',
  error: '#EF4444',
  warning: '#F59E0B',

  ratingLow: '#EF4444',
  ratingMedium: '#F59E0B',
  ratingGood: '#10B981',
  ratingExcellent: '#3B82F6',

  tabBar: '#1F2937',
  tabInactive: '#9CA3AF',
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

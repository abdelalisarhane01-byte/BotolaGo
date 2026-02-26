/**
 * Botola Go Design System
 * Brand colors: #0055FF (primary), #0044CC (dark), #3B82F6 (light)
 */

export const colors = {
  // Brand
  primary: '#0055FF',
  primaryDark: '#0044CC',
  primaryLight: '#3B82F6',
  primaryAccent: '#0055FF',
  primaryGradient: ['#0044CC', '#0055FF'] as const,
  accent: '#FFD700',

  // Surfaces & text
  textPrimary: '#1A1A2E',
  textSecondary: '#6B7280',
  textWhite: '#FFFFFF',
  surfaceWhite: '#FFFFFF',
  surfaceLight: '#F8FAFC',

  // UI
  scoreBadge: '#0055FF',
  border: '#E5E7EB',
  borderLight: '#F1F5F9',

  // Onboarding / CTA (pink from reference)
  accentPink: '#FF2882',

  // Semantic
  success: '#10B981',
  error: '#EF4444',
  warning: '#F59E0B',

  // Player ratings
  ratingLow: '#EF4444',        // 0-40
  ratingMedium: '#F59E0B',     // 41-60
  ratingGood: '#10B981',       // 61-80
  ratingExcellent: '#0055FF',  // 81-100

  // Tab
  tabInactive: '#9CA3AF',
} as const;

export const typography = {
  // Headlines: Bold, 24-32pt
  headlineLarge: {
    fontSize: 28,
    fontWeight: '700' as const,
    lineHeight: 34,
  },
  headline: {
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 30,
  },
  headlineSmall: {
    fontSize: 20,
    fontWeight: '700' as const,
    lineHeight: 26,
  },

  // Body: Regular, 14-16pt
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },

  // Labels: Semi-bold, 12-14pt, uppercase for categories
  label: {
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 18,
  },
  labelSmall: {
    fontSize: 12,
    fontWeight: '600' as const,
    lineHeight: 16,
    textTransform: 'uppercase' as const,
  },

  // Scores: Bold, 18-20pt
  score: {
    fontSize: 18,
    fontWeight: '700' as const,
    lineHeight: 22,
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

export const theme = {
  colors,
  typography,
  spacing,
  borderRadius,
} as const;

export type Theme = typeof theme;

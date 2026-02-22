/**
 * Botola Go Design System
 * Brand colors: #003399 (primary dark), #0066FF (accent CTA)
 */

export const colors = {
  // Brand
  primaryDark: '#003399',
  primaryAccent: '#0066FF',
  primaryGradient: ['#003399', '#0066FF'] as const,

  // Surfaces & text
  textPrimary: '#003399',
  textWhite: '#FFFFFF',
  surfaceWhite: '#FFFFFF',
  surfaceLight: '#F5F5F5',

  // UI
  scoreBadge: '#003399',
  border: '#E0E0E0',
  borderLight: '#EEEEEE',

  // Onboarding / CTA (pink from reference)
  accentPink: '#FF2882',

  // Semantic
  success: '#00C853',
  error: '#D32F2F',
  warning: '#FF9800',

  // Player ratings
  ratingLow: '#D32F2F',        // 0-40
  ratingMedium: '#FF9800',     // 41-60
  ratingGood: '#43A047',       // 61-80
  ratingExcellent: '#1565C0',  // 81-100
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
  sm: 6,
  md: 10,
  lg: 14,
  full: 9999,
} as const;

export const theme = {
  colors,
  typography,
  spacing,
  borderRadius,
} as const;

export type Theme = typeof theme;

/**
 * Botola Go Design System
 * Brand colors: #0055FF (primary), #0044CC (dark), #3B82F6 (light)
 * Fonts: Tajawal (display/headlines), Rubik (body/UI)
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

// ─── Font Families ───────────────────────────────────────────────────────────
// Display: Tajawal — Arabic-first, bold geometric, used for headlines and scores
// Body: Rubik — friendly geometric sans, used for body text and UI elements
export const fontFamily = {
  // Tajawal (display/headlines)
  displayRegular: 'Tajawal_400Regular',
  displayMedium: 'Tajawal_500Medium',
  displayBold: 'Tajawal_700Bold',
  displayExtraBold: 'Tajawal_800ExtraBold',
  displayBlack: 'Tajawal_900Black',

  // Rubik (body/UI)
  bodyRegular: 'Rubik_400Regular',
  bodyMedium: 'Rubik_500Medium',
  bodySemiBold: 'Rubik_600SemiBold',
  bodyBold: 'Rubik_700Bold',
  bodyExtraBold: 'Rubik_800ExtraBold',
} as const;

export const typography = {
  // Headlines: Tajawal Bold/Black
  headlineLarge: {
    fontFamily: fontFamily.displayBlack,
    fontSize: 28,
    fontWeight: '900' as const,
    lineHeight: 34,
  },
  headline: {
    fontFamily: fontFamily.displayBold,
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 30,
  },
  headlineSmall: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    fontWeight: '700' as const,
    lineHeight: 26,
  },

  // Body: Rubik Regular/Medium
  body: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  bodySmall: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },

  // Labels: Rubik SemiBold
  label: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 18,
  },
  labelSmall: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 12,
    fontWeight: '600' as const,
    lineHeight: 16,
    textTransform: 'uppercase' as const,
  },

  // Scores: Tajawal ExtraBold (impact on scoreboards)
  score: {
    fontFamily: fontFamily.displayExtraBold,
    fontSize: 18,
    fontWeight: '800' as const,
    lineHeight: 22,
  },

  // Caption: Rubik Regular — small supporting text (NEW)
  caption: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    fontWeight: '400' as const,
    lineHeight: 16,
  },

  // Overline: Rubik Medium — tiny uppercase labels (NEW)
  overline: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 10,
    fontWeight: '500' as const,
    lineHeight: 14,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  smd: 12,  // NEW: small-medium (fills gap between sm and md)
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
  fontFamily,
  typography,
  spacing,
  borderRadius,
} as const;

export type Theme = typeof theme;

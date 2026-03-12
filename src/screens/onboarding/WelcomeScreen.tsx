import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing, fontFamily } from '../../core/theme';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Welcome'>;

const { width: SCREEN_W } = Dimensions.get('window');

/* ─── Data ─── */
const FEATURES = [
  { icon: 'football' as const, labelKey: 'welcome.liveScores', color: '#3B82F6' },
  { icon: 'trophy' as const, labelKey: 'welcome.fantasy', color: '#FFD700' },
  { icon: 'star' as const, labelKey: 'welcome.ratings', color: '#10B981' },
  { icon: 'newspaper' as const, labelKey: 'welcome.news', color: '#FF4D94' },
];

const LANGUAGES = [
  { label: 'EN', code: 'en' },
  { label: 'FR', code: 'fr' },
  { label: '\u0627\u0644\u0639\u0631\u0628\u064A\u0629', code: 'ar' },
];

/* ─── Gradient colors (intentional brand values, not mapped to theme tokens) ─── */
const GRADIENTS = {
  primaryBtn: ['#0055FF', '#2563EB'] as const,
};

export function WelcomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const currentLang = i18n.language?.substring(0, 2) || 'en';

  // Staggered entrance animations
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const featuresOpacity = useRef(new Animated.Value(0)).current;
  const featuresSlide = useRef(new Animated.Value(spacing.lg)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaSlide = useRef(new Animated.Value(spacing.md)).current;

  useEffect(() => {
    const sequence = Animated.stagger(120, [
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 600, useNativeDriver: false }),
        Animated.spring(logoScale, { toValue: 1, tension: 60, friction: 8, useNativeDriver: false }),
      ]),
      Animated.timing(taglineOpacity, { toValue: 1, duration: 400, useNativeDriver: false }),
      Animated.parallel([
        Animated.timing(featuresOpacity, { toValue: 1, duration: 400, useNativeDriver: false }),
        Animated.timing(featuresSlide, { toValue: 0, duration: 400, useNativeDriver: false }),
      ]),
      Animated.parallel([
        Animated.timing(ctaOpacity, { toValue: 1, duration: 400, useNativeDriver: false }),
        Animated.timing(ctaSlide, { toValue: 0, duration: 400, useNativeDriver: false }),
      ]),
    ]);
    sequence.start();
  }, []);

  /* ─── Theme-derived colors ─── */
  // Background, text, and surface colors come from the theme for dark mode support.
  // Gradient stops below are intentional brand values kept in GRADIENTS constant.
  const CARD_BG = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,85,255,0.06)';
  const CARD_BORDER = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,85,255,0.10)';
  const TEXT_SUBTLE = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)';
  const GRADIENT_TOP = isDark ? '#0A1628' : '#D6E4FF';
  const GRADIENT_MID = isDark ? '#070B14' : '#F0F4FF';
  const PILL_BG = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,85,255,0.08)';
  const PILL_ACTIVE_BG = colors.primaryAccent;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Background gradient for depth */}
      <LinearGradient
        colors={[GRADIENT_TOP, GRADIENT_MID, colors.background]}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Decorative glow behind logo */}
      <View style={[styles.glowOrb, { backgroundColor: colors.primaryAccent }]} />

      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* ── Hero Section ── */}
        <View style={styles.heroSection}>
          <Animated.View style={[styles.logoWrap, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
            <Image
              source={require('../../assets/images/icon_1024x1024.png')}
              style={styles.appIcon}
              resizeMode="cover"
            />
          </Animated.View>

          <Animated.View style={[styles.brandRow, { opacity: logoOpacity }]}>
            <Text style={[styles.brandText, { color: colors.primaryAccent }]}>BOTOLA</Text>
            <Text style={[styles.brandText, { color: colors.text }]}> GO</Text>
          </Animated.View>

          <Animated.Text style={[styles.tagline, { color: colors.textSecondary, opacity: taglineOpacity }]}>
            {t('welcome.subtitle')}
          </Animated.Text>
        </View>

        {/* ── Feature Cards ── */}
        <Animated.View style={[
          styles.featureGrid,
          { opacity: featuresOpacity, transform: [{ translateY: featuresSlide }] },
        ]}>
          {FEATURES.map((f) => (
            <View
              key={f.labelKey}
              style={[styles.featureCard, { backgroundColor: CARD_BG, borderColor: CARD_BORDER }]}
            >
              <View style={[styles.featureIconWrap, { backgroundColor: f.color + '18' }]}>
                <Ionicons name={f.icon} size={18} color={f.color} />
              </View>
              <Text style={[styles.featureLabel, { color: colors.text }]} numberOfLines={1}>
                {t(f.labelKey)}
              </Text>
            </View>
          ))}
        </Animated.View>

        {/* ── Language Selector ── */}
        <Animated.View style={[styles.langRow, { opacity: featuresOpacity }]}>
          {LANGUAGES.map((l) => {
            const active = currentLang === l.code;
            return (
              <Pressable
                key={l.code}
                style={[
                  styles.langPill,
                  { backgroundColor: active ? PILL_ACTIVE_BG : PILL_BG },
                ]}
                onPress={() => i18n.changeLanguage(l.code)}
              >
                <Text style={[
                  styles.langPillText,
                  { color: active ? colors.textWhite : colors.textSecondary },
                ]}>
                  {l.label}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>

        {/* ── CTA Block ── */}
        <Animated.View style={[
          styles.ctaBlock,
          { opacity: ctaOpacity, transform: [{ translateY: ctaSlide }] },
        ]}>
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryPressed]}
            onPress={() => navigation.navigate('FavouriteTeam')}
          >
            <LinearGradient
              colors={GRADIENTS.primaryBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtnGradient}
            >
              <Text style={styles.primaryBtnText}>{t('welcome.getStartedBtn')}</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.textWhite} style={{ marginLeft: spacing.sm }} />
            </LinearGradient>
          </Pressable>

          <Pressable
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.primaryAccent }]}>
              {t('welcome.alreadyHaveAccount')}
            </Text>
          </Pressable>

          <Text style={[styles.legal, { color: TEXT_SUBTLE }]}>
            {t('welcome.termsPrivacy')}
          </Text>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
    justifyContent: 'center',
  },

  /* Background glow */
  glowOrb: {
    position: 'absolute',
    top: -80,
    alignSelf: 'center',
    width: 260,
    height: 260,
    borderRadius: 130,
    opacity: 0.08,
  },

  /* Hero */
  heroSection: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.xl,
  },
  logoWrap: {
    width: 88,
    height: 88,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    // Shadow
    shadowColor: '#0055FF',
    shadowOffset: { width: 0, height: spacing.sm },
    shadowOpacity: 0.25,
    shadowRadius: spacing.lg,
    elevation: 12,
  },
  appIcon: {
    width: 88,
    height: 88,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  brandText: {
    fontFamily: fontFamily.displayBlack,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 3,
    fontStyle: 'italic',
  },
  tagline: {
    ...typography.body,
    letterSpacing: 0.3,
    textAlign: 'center',
  },

  /* Feature Cards */
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.smd,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.xl,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.sm,
  },
  featureIconWrap: {
    width: 32,
    height: 32,
    borderRadius: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: {
    ...typography.label,
    letterSpacing: 0.2,
  },

  /* Language */
  langRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.smd,
    marginBottom: spacing.xl,
  },
  langPill: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 20,
  },
  langPillText: {
    ...typography.label,
  },

  /* CTA */
  ctaBlock: {
    paddingHorizontal: spacing.xl,
  },
  primaryBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    // Shadow
    shadowColor: '#0055FF',
    shadowOffset: { width: 0, height: spacing.xs },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  primaryBtnGradient: {
    height: 54,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  primaryBtnText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    marginTop: spacing.md,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  secondaryBtnText: {
    ...typography.label,
  },
  legal: {
    marginTop: spacing.md,
    ...typography.caption,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
});

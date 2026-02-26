import React from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Welcome'>;

/* ─── Spacing constants ─── */
const H_PAD = 24;
const ICON_SIZE = 72;
const PRIMARY = '#0055FF';
const BG = '#070B14';
const TEXT_PRIMARY = '#FFFFFF';
const TEXT_MUTED = 'rgba(255,255,255,0.40)';
const TEXT_SUBTLE = 'rgba(255,255,255,0.22)';
const DIVIDER_COLOR = 'rgba(255,255,255,0.10)';

/* ─── Data ─── */
const FEATURES = [
  { icon: 'football-outline' as const, key: 'welcome.liveScores' },
  { icon: 'trophy-outline' as const, key: 'welcome.fantasy' },
  { icon: 'star-outline' as const, key: 'welcome.ratings' },
  { icon: 'document-text-outline' as const, key: 'welcome.news' },
];

const METRICS = [
  { value: '16', key: 'welcome.teams' },
  { value: '380+', key: 'welcome.players' },
  { value: '3', key: 'welcome.languages' },
];

const LANGUAGES = [
  { label: 'EN', code: 'en' },
  { label: 'FR', code: 'fr' },
  { label: '\u0627\u0644\u0639\u0631\u0628\u064A\u0629', code: 'ar' },
];

export function WelcomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language?.substring(0, 2) || 'en';

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* ── 1. Hero ── */}
          <View style={styles.hero}>
            <Image
              source={require('../../assets/images/icon_1024x1024.png')}
              style={styles.icon}
              resizeMode="cover"
            />
            <View style={styles.heroSpacer16} />
            <Text style={styles.title}>BOTOLAGO</Text>
            <View style={styles.heroSpacer8} />
            <Text style={styles.subtitle}>{t('welcome.subtitle')}</Text>
          </View>

          {/* ── 2. Feature Strip ── */}
          <View style={styles.featureSection}>
            <View style={styles.featureRow}>
              {FEATURES.slice(0, 3).map((f) => (
                <View key={f.key} style={styles.featureItem}>
                  <Ionicons name={f.icon} size={19} color={TEXT_MUTED} />
                  <Text style={styles.featureLabel}>{t(f.key)}</Text>
                </View>
              ))}
            </View>
            <View style={styles.featureCenter}>
              <Ionicons name={FEATURES[3].icon} size={19} color={TEXT_MUTED} />
              <Text style={styles.featureLabel}>{t(FEATURES[3].key)}</Text>
            </View>
          </View>

          {/* ── 3. Metrics ── */}
          <View style={styles.metricsRow}>
            {METRICS.map((m, i) => (
              <React.Fragment key={m.key}>
                {i > 0 && <View style={styles.metricDivider} />}
                <View style={styles.metricItem}>
                  <Text style={styles.metricValue}>{m.value}</Text>
                  <Text style={styles.metricLabel}>{t(m.key)}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          {/* ── 4. Language Selector ── */}
          <View style={styles.langRow}>
            {LANGUAGES.map((l) => {
              const active = currentLang === l.code;
              return (
                <Pressable
                  key={l.code}
                  style={styles.langItem}
                  onPress={() => i18n.changeLanguage(l.code)}
                >
                  <Text style={[styles.langLabel, active && styles.langActive]}>
                    {l.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {/* ── 5. CTA Block ── */}
        <View style={styles.ctaBlock}>
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryPressed]}
            onPress={() => navigation.navigate('FavouriteTeam')}
          >
            <Text style={styles.primaryBtnText}>{t('welcome.getStartedBtn')}</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.secondaryBtnText}>{t('welcome.alreadyHaveAccount')}</Text>
          </Pressable>
          <Text style={styles.legal}>{t('welcome.termsPrivacy')}</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  safe: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: H_PAD,
  },

  /* 1. Hero */
  hero: {
    alignItems: 'center',
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: 16,
  },
  heroSpacer16: {
    height: 16,
  },
  heroSpacer8: {
    height: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: TEXT_PRIMARY,
    letterSpacing: 4,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '400',
    color: TEXT_MUTED,
    textAlign: 'center',
  },

  /* 2. Feature Strip */
  featureSection: {
    marginTop: 40,
    alignItems: 'center',
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  featureItem: {
    alignItems: 'center',
    gap: 6,
  },
  featureCenter: {
    alignItems: 'center',
    marginTop: 16,
    gap: 6,
  },
  featureLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: TEXT_MUTED,
  },

  /* 3. Metrics */
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  metricItem: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: TEXT_PRIMARY,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: TEXT_MUTED,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 4,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: DIVIDER_COLOR,
  },

  /* 4. Language Selector */
  langRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 32,
    gap: 24,
  },
  langItem: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  langLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: TEXT_SUBTLE,
  },
  langActive: {
    color: TEXT_PRIMARY,
    opacity: 0.9,
  },

  /* 5. CTA Block */
  ctaBlock: {
    paddingHorizontal: H_PAD,
    paddingBottom: 24,
  },
  primaryBtn: {
    backgroundColor: PRIMARY,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPressed: {
    opacity: 0.85,
  },
  primaryBtnText: {
    color: TEXT_PRIMARY,
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  secondaryBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: TEXT_MUTED,
  },
  legal: {
    marginTop: 24,
    fontSize: 11,
    color: TEXT_SUBTLE,
    textAlign: 'center',
  },
});

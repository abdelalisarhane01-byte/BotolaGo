import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme, type AppearanceMode } from '../../context/ThemeContext';
import { LANGUAGES, setLanguage, type AppLanguage } from '../../i18n';
import { Header, ToggleRow } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { MoreStackParamList } from '../../core/MoreStack';

const SETTINGS_KEYS = {
  autoPlay: '@botolago_autoplay',
  wifiOnly: '@botolago_wifionly',
  liveScores: '@botolago_livescores',
  haptics: '@botolago_haptics',
} as const;

type Props = NativeStackScreenProps<MoreStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, mode, setMode } = useAppTheme();
  const [autoPlay, setAutoPlay] = useState(true);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [liveScores, setLiveScores] = useState(true);
  const [haptics, setHaptics] = useState(true);

  // Load persisted toggle values on mount
  useEffect(() => {
    AsyncStorage.multiGet([
      SETTINGS_KEYS.autoPlay,
      SETTINGS_KEYS.wifiOnly,
      SETTINGS_KEYS.liveScores,
      SETTINGS_KEYS.haptics,
    ]).then((entries) => {
      for (const [key, value] of entries) {
        if (value === null) continue;
        const bool = value === 'true';
        if (key === SETTINGS_KEYS.autoPlay) setAutoPlay(bool);
        else if (key === SETTINGS_KEYS.wifiOnly) setWifiOnly(bool);
        else if (key === SETTINGS_KEYS.liveScores) setLiveScores(bool);
        else if (key === SETTINGS_KEYS.haptics) setHaptics(bool);
      }
    }).catch(() => {});
  }, []);

  const persistToggle = useCallback((key: string, value: boolean) => {
    AsyncStorage.setItem(key, String(value)).catch(() => {});
  }, []);

  const handleAutoPlay = useCallback((v: boolean) => { setAutoPlay(v); persistToggle(SETTINGS_KEYS.autoPlay, v); }, [persistToggle]);
  const handleWifiOnly = useCallback((v: boolean) => { setWifiOnly(v); persistToggle(SETTINGS_KEYS.wifiOnly, v); }, [persistToggle]);
  const handleLiveScores = useCallback((v: boolean) => { setLiveScores(v); persistToggle(SETTINGS_KEYS.liveScores, v); }, [persistToggle]);
  const handleHaptics = useCallback((v: boolean) => { setHaptics(v); persistToggle(SETTINGS_KEYS.haptics, v); }, [persistToggle]);

  const currentLang = (i18n.language || 'en') as AppLanguage;

  const handleLanguageChange = async (lang: AppLanguage) => {
    await setLanguage(lang);
  };

  const appearanceOptions: { key: AppearanceMode; label: string }[] = [
    { key: 'system', label: t('settings.system') },
    { key: 'light', label: t('settings.light') },
    { key: 'dark', label: t('settings.dark') },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('settings.title')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Appearance */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {t('settings.appearance').toUpperCase()}
        </Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {appearanceOptions.map((option) => (
            <TouchableOpacity
              key={option.key}
              style={[styles.radioRow, { borderBottomColor: colors.borderLight }]}
              onPress={() => setMode(option.key)}
              activeOpacity={0.7}
              accessibilityLabel={`${option.label} theme`}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === option.key }}
            >
              <Text style={[styles.radioLabel, { color: colors.text }]}>{option.label}</Text>
              <Ionicons
                name={mode === option.key ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={mode === option.key ? colors.primaryAccent : colors.border}
              />
            </TouchableOpacity>
          ))}
        </View>

        {/* Language */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {t('settings.language').toUpperCase()}
        </Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang.code}
              style={[styles.radioRow, { borderBottomColor: colors.borderLight }]}
              onPress={() => handleLanguageChange(lang.code)}
              activeOpacity={0.7}
              accessibilityLabel={`${lang.nativeLabel} language`}
              accessibilityRole="button"
              accessibilityState={{ selected: currentLang === lang.code }}
            >
              <Text style={[styles.radioLabel, { color: colors.text }]}>{lang.nativeLabel}</Text>
              <Ionicons
                name={currentLang === lang.code ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={currentLang === lang.code ? colors.primaryAccent : colors.border}
              />
            </TouchableOpacity>
          ))}
        </View>

        {/* Media */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {t('settings.media').toUpperCase()}
        </Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <ToggleRow label={t('settings.autoPlayVideos')} value={autoPlay} onValueChange={handleAutoPlay} />
          <ToggleRow label={t('settings.wifiOnly')} value={wifiOnly} onValueChange={handleWifiOnly} />
        </View>

        {/* Notifications */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {t('settings.notifications').toUpperCase()}
        </Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <ToggleRow label={t('settings.liveScoreUpdates')} value={liveScores} onValueChange={handleLiveScores} />
          <ToggleRow label={t('settings.hapticFeedback')} value={haptics} onValueChange={handleHaptics} />
        </View>

        {/* About */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {t('settings.about').toUpperCase()}
        </Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.infoLabel, { color: colors.text }]}>{t('settings.version')}</Text>
            <Text style={[styles.infoValue, { color: colors.textSecondary }]}>
              {Constants.expoConfig?.version ?? '1.0.0'}
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.infoLabel, { color: colors.text }]}>{t('settings.build')}</Text>
            <Text style={[styles.infoValue, { color: colors.textSecondary }]}>
              {Constants.expoConfig?.ios?.buildNumber ?? Constants.expoConfig?.android?.versionCode?.toString() ?? Constants.expoConfig?.version ?? '1.0.0'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    letterSpacing: 0.5,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  section: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  radioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    minHeight: 48,
  },
  radioLabel: {
    ...typography.body,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    minHeight: 48,
  },
  infoLabel: {
    ...typography.body,
  },
  infoValue: {
    ...typography.bodySmall,
  },
});

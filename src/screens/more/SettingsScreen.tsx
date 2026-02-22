import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme, type AppearanceMode } from '../../context/ThemeContext';
import { LANGUAGES, setLanguage, type AppLanguage } from '../../i18n';
import { Header, ToggleRow } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { MoreStackParamList } from '../../core/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, mode, setMode } = useAppTheme();
  const [autoPlay, setAutoPlay] = useState(true);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [liveScores, setLiveScores] = useState(true);
  const [haptics, setHaptics] = useState(true);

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
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('settings.appearance')}</Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {appearanceOptions.map((option) => (
            <TouchableOpacity
              key={option.key}
              style={[styles.radioRow, { borderBottomColor: colors.borderLight }]}
              onPress={() => setMode(option.key)}
              activeOpacity={0.7}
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
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('settings.language')}</Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang.code}
              style={[styles.radioRow, { borderBottomColor: colors.borderLight }]}
              onPress={() => handleLanguageChange(lang.code)}
              activeOpacity={0.7}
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
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('settings.media')}</Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <ToggleRow label={t('settings.autoPlayVideos')} value={autoPlay} onValueChange={setAutoPlay} />
          <ToggleRow label={t('settings.wifiOnly')} value={wifiOnly} onValueChange={setWifiOnly} />
        </View>

        {/* Notifications */}
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('settings.notifications')}</Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <ToggleRow label={t('settings.liveScoreUpdates')} value={liveScores} onValueChange={setLiveScores} />
          <ToggleRow label={t('settings.hapticFeedback')} value={haptics} onValueChange={setHaptics} />
        </View>

        {/* About */}
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('settings.about')}</Text>
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.infoLabel, { color: colors.text }]}>{t('settings.version')}</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>1.0.0</Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.infoLabel, { color: colors.text }]}>{t('settings.build')}</Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>2024.02.20</Text>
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
    ...typography.labelSmall,
    opacity: 0.5,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
    textTransform: 'none',
    fontSize: 13,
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
  },
  infoLabel: {
    ...typography.body,
  },
  infoValue: {
    ...typography.bodySmall,
    opacity: 0.5,
  },
});

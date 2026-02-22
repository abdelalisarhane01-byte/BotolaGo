import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, Button, ToggleRow } from '../../components/common';
import { typography, spacing } from '../../core/theme';
import { getOnboardingPrefs, setEmailPrefs } from '../../store/onboardingStorage';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'EmailPrefs'>;

const SPONSORS = [
  'Inwi',
  'Maroc Telecom',
  'Bank of Africa',
  'Botola Pro',
  'FRMF',
];

export function EmailPrefsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [toggles, setToggles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getOnboardingPrefs().then((p) => {
      if (p.emailPrefs) setToggles(p.emailPrefs);
    });
  }, []);

  const setSponsor = (name: string, value: boolean) => {
    setToggles((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Header
        title={t('onboarding.emailsTitle')}
        showBack
        onBack={() => navigation.goBack()}
      />

      {/* Header illustration */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primaryAccent]}
        style={styles.headerIllustration}
      >
        <Ionicons name="mail" size={44} color="rgba(255,255,255,0.4)" />
        <Ionicons name="football-outline" size={20} color="rgba(255,255,255,0.3)" style={{ position: 'absolute', right: '32%', top: 10 }} />
      </LinearGradient>

      <Text style={[styles.subtitle, { color: colors.text }]}>{t('onboarding.emailsSubtitle')}</Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {SPONSORS.map((name) => (
          <ToggleRow
            key={name}
            label={name}
            value={toggles[name] ?? false}
            onValueChange={(v) => setSponsor(name, v)}
          />
        ))}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.borderLight, backgroundColor: colors.surface }]}>
        <Button
          title={t('onboarding.continue')}
          onPress={async () => {
            await setEmailPrefs(toggles);
            navigation.navigate('CreatePassword');
          }}
          style={[styles.continueBtn, { backgroundColor: colors.accentPink }]}
          textStyle={[styles.continueBtnText, { color: colors.textWhite }]}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerIllustration: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  subtitle: {
    ...typography.body,
    paddingHorizontal: spacing.md,
    marginVertical: spacing.sm,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  continueBtn: {},
  continueBtnText: {},
});

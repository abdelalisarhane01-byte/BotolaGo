import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Button } from '../../components/common';
import { typography, spacing } from '../../core/theme';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <>
      <StatusBar style="light" />
    <LinearGradient
      colors={[colors.primaryAccent, colors.primaryDark]}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.logoWrap}>
          <Image
            source={require('../../assets/images/botolago-01.jpg')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <Text style={[styles.title, { color: colors.textWhite }]}>{t('onboarding.welcomeTitle')}</Text>
        <Text style={[styles.subtitle, { color: colors.textWhite }]}>
          {t('onboarding.welcomeSubtitle')}
        </Text>

        <View style={styles.buttons}>
          <Button
            title={t('onboarding.getStarted')}
            onPress={() => navigation.navigate('FavouriteTeam')}
            variant="white"
            style={styles.primaryButton}
          />
          <Text style={[styles.alreadyText, { color: colors.textWhite }]}>{t('onboarding.alreadyHaveAccount')}</Text>
          <Button
            title={t('onboarding.loginBtn')}
            onPress={() => navigation.navigate('Login')}
            variant="secondary"
            style={[styles.secondaryButton, { backgroundColor: colors.primaryDark, borderColor: colors.textWhite }]}
          />
        </View>
      </SafeAreaView>
    </LinearGradient>
    </>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoWrap: {
    marginBottom: spacing.xxl,
    width: 240,
    height: 100,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  title: {
    ...typography.headlineLarge,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
    opacity: 0.95,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xxl,
  },
  buttons: {
    width: '100%',
    maxWidth: 340,
  },
  primaryButton: {
    marginBottom: spacing.lg,
  },
  alreadyText: {
    ...typography.bodySmall,
    textAlign: 'center',
    marginBottom: spacing.sm,
    opacity: 0.9,
  },
  secondaryButton: {
    borderWidth: 2,
  },
});

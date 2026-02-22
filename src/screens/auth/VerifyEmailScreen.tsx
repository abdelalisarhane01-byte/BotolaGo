import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Button } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { typography, spacing } from '../../core/theme';
import { setOnboardingComplete } from '../../store/onboardingStorage';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'VerifyEmail'>;

export function VerifyEmailScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const email = route.params?.email ?? 'you@example.com';
  const { updateProfile } = useAuth();

  const goToMain = async () => {
    await setOnboardingComplete();
    await updateProfile({ onboarding_complete: true }).catch(() => {});
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs' }],
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Ionicons name="mail-outline" size={80} color={colors.primaryAccent} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{t('auth.verifyEmailTitle')}</Text>
        <Text style={[styles.message, { color: colors.text }]}>
          {t('auth.verifyEmailSent')}{'\n'}
          <Text style={styles.email}>{email}</Text>
        </Text>
        <Text style={[styles.hint, { color: colors.text }]}>{t('auth.verifyEmailHint')}</Text>

        <Button
          title={t('auth.doLater')}
          onPress={goToMain}
          variant="white"
          style={styles.btnLater}
        />
        <Button
          title={t('auth.loginArrow')}
          onPress={goToMain}
          style={[styles.btnLogin, { backgroundColor: colors.accentPink }]}
          textStyle={[styles.btnLoginText, { color: colors.textWhite }]}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconWrap: { marginBottom: spacing.xl },
  title: {
    ...typography.headline,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  message: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  email: { fontWeight: '600' },
  hint: {
    ...typography.bodySmall,
    opacity: 0.8,
    textAlign: 'center',
    marginBottom: spacing.xxl,
  },
  btnLater: { marginBottom: spacing.sm, width: '100%' },
  btnLogin: { width: '100%' },
  btnLoginText: {},
});

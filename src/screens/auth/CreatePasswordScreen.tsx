import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, Button } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'CreatePassword'>;

function RequirementRow({ met, label, colors }: { met: boolean; label: string; colors: any }) {
  return (
    <View style={styles.reqRow}>
      <Ionicons
        name={met ? 'checkmark-circle' : 'ellipse-outline'}
        size={20}
        color={met ? colors.success : colors.border}
      />
      <Text style={[styles.reqText, { color: colors.text }, met && styles.reqMet]}>{label}</Text>
    </View>
  );
}

export function CreatePasswordScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { signUp, signInWithGoogle, signInWithApple } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);

  async function handleGoogleSignUp() {
    try {
      setSocialLoading('google');
      setError('');
      await signInWithGoogle();
      // After OAuth, auth state change handles navigation
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setSocialLoading(null);
    }
  }

  async function handleAppleSignUp() {
    try {
      setSocialLoading('apple');
      setError('');
      await signInWithApple();
    } catch (err: any) {
      setError(err.message || 'Apple sign-in failed');
    } finally {
      setSocialLoading(null);
    }
  }

  const lenOk = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const allValid = lenOk && hasUpper && hasLower && hasNumber && hasSpecial;

  async function handleSignUp() {
    try {
      setLoading(true);
      setError('');
      await signUp(email, password);
      navigation.navigate('VerifyEmail', { email });
    } catch (err: any) {
      setError(err.message || 'Sign up failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      <Header title={t('auth.createAccount')} showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.socialRow}>
            <TouchableOpacity
              style={[styles.socialBtn, { borderColor: colors.border }]}
              onPress={handleGoogleSignUp}
              disabled={!!socialLoading}
            >
              {socialLoading === 'google' ? (
                <ActivityIndicator size="small" color={colors.primaryAccent} />
              ) : (
                <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.google')}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.socialBtn, { borderColor: colors.border }]}
              onPress={handleAppleSignUp}
              disabled={!!socialLoading}
            >
              {socialLoading === 'apple' ? (
                <ActivityIndicator size="small" color={colors.primaryAccent} />
              ) : (
                <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.apple')}</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.socialRow}>
            <TouchableOpacity style={[styles.socialBtn, { borderColor: colors.border }]} onPress={() => Alert.alert(t('common.comingSoon'), t('auth.signUpComingSoon', { provider: t('auth.facebook') }))}>
              <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.facebook')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.socialBtn, { borderColor: colors.border }]} onPress={() => Alert.alert(t('common.comingSoon'), t('auth.signUpComingSoon', { provider: t('auth.x') }))}>
              <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.x')}</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.or, { color: colors.text }]}>{t('common.or')}</Text>

          <Text style={[styles.label, { color: colors.text }]}>{t('auth.email')}</Text>
          <TextInput
            style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.emailPlaceholder')}
            placeholderTextColor={colors.border}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={[styles.label, { color: colors.text }]}>{t('auth.createPassword')}</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              style={[styles.input, styles.passwordInput, { borderColor: colors.border, color: colors.text }]}
              value={password}
              onChangeText={setPassword}
              placeholder={t('auth.password')}
              placeholderTextColor={colors.border}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={22}
                color={colors.text}
              />
            </TouchableOpacity>
          </View>

          <RequirementRow met={lenOk} label={t('auth.passwordRequirements.length')} colors={colors} />
          <RequirementRow met={hasUpper && hasLower} label={t('auth.passwordRequirements.case')} colors={colors} />
          <RequirementRow met={hasNumber} label={t('auth.passwordRequirements.number')} colors={colors} />
          <RequirementRow met={hasSpecial} label={t('auth.passwordRequirements.special')} colors={colors} />

          {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}

          <Button
            title={loading ? '' : t('auth.confirmPassword')}
            onPress={handleSignUp}
            disabled={!allValid || !email.trim() || loading}
            style={[styles.continueBtn, { backgroundColor: colors.accentPink }, (!allValid || !email.trim() || loading) ? styles.continueBtnDisabled : undefined]}
            textStyle={[styles.continueBtnText, { color: colors.textWhite }]}
          />
          {loading && (
            <ActivityIndicator
              size="small"
              color={colors.textWhite}
              style={styles.spinner}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  keyboard: { flex: 1 },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  socialRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  socialBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  socialText: { ...typography.label },
  or: {
    ...typography.bodySmall,
    textAlign: 'center',
    marginVertical: spacing.md,
  },
  label: {
    ...typography.label,
    marginBottom: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.body,
    marginBottom: spacing.md,
  },
  passwordWrap: { position: 'relative', marginBottom: spacing.xs },
  passwordInput: { paddingRight: 48 },
  eyeBtn: {
    position: 'absolute',
    right: spacing.sm,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  reqRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  reqText: { ...typography.bodySmall, marginLeft: spacing.sm, opacity: 0.8 },
  reqMet: { opacity: 1 },
  error: {
    ...typography.bodySmall,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  continueBtn: { marginTop: spacing.lg },
  continueBtnDisabled: { opacity: 0.5 },
  continueBtnText: {},
  spinner: { position: 'absolute', bottom: 60, alignSelf: 'center' },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, Button } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Login'>;

const LOGIN_TIMEOUT_MS = 10000;

/** Map common Supabase error messages to user-friendly strings */
function friendlyError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid password')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before logging in.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Too many login attempts. Please wait a moment and try again.';
  }
  if (lower.includes('network') || lower.includes('fetch') || lower.includes('timeout')) {
    return 'Network error. Please check your connection and try again.';
  }
  if (lower.includes('user not found')) {
    return 'No account found with this email. Please sign up first.';
  }
  return message;
}

export function LoginScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { signIn, signInWithGoogle, signInWithApple } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);

  async function handleGoogleLogin() {
    try {
      setSocialLoading('google');
      setError('');
      await signInWithGoogle();
    } catch (err: any) {
      setError(friendlyError(err.message || 'Google sign-in failed'));
    } finally {
      setSocialLoading(null);
    }
  }

  async function handleAppleLogin() {
    try {
      setSocialLoading('apple');
      setError('');
      await signInWithApple();
    } catch (err: any) {
      setError(friendlyError(err.message || 'Apple sign-in failed'));
    } finally {
      setSocialLoading(null);
    }
  }

  async function handleLogin() {
    try {
      setLoading(true);
      setError('');

      // Wrap signIn in a timeout promise
      const loginPromise = signIn(email.trim(), password);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Login timed out. Please check your connection and try again.')), LOGIN_TIMEOUT_MS)
      );

      await Promise.race([loginPromise, timeoutPromise]);
      // Navigation happens automatically via auth state change in App.tsx
    } catch (err: any) {
      const rawMessage = err.message || 'Login failed. Please try again.';
      setError(friendlyError(rawMessage));
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      <Header title={t('auth.login')} showBack onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Social buttons at top — visible without scrolling */}
          <View style={styles.socialRow}>
            <Pressable
              style={[styles.socialBtn, { borderColor: colors.border }]}
              onPress={handleGoogleLogin}
              disabled={!!socialLoading}
            >
              {socialLoading === 'google' ? (
                <ActivityIndicator size="small" color={colors.primaryAccent} />
              ) : (
                <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.google')}</Text>
              )}
            </Pressable>
            <Pressable
              style={[styles.socialBtn, { borderColor: colors.border }]}
              onPress={handleAppleLogin}
              disabled={!!socialLoading}
            >
              {socialLoading === 'apple' ? (
                <ActivityIndicator size="small" color={colors.primaryAccent} />
              ) : (
                <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.apple')}</Text>
              )}
            </Pressable>
          </View>
          <View style={styles.socialRow}>
            <Pressable style={[styles.socialBtn, { borderColor: colors.border }]} onPress={() => crossPlatformAlert(t('common.comingSoon'), t('auth.loginComingSoon', { provider: t('auth.facebook') }))}>
              <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.facebook')}</Text>
            </Pressable>
            <Pressable style={[styles.socialBtn, { borderColor: colors.border }]} onPress={() => crossPlatformAlert(t('common.comingSoon'), t('auth.loginComingSoon', { provider: t('auth.x') }))}>
              <Text style={[styles.socialText, { color: colors.text }]}>{t('auth.x')}</Text>
            </Pressable>
          </View>
          <Text style={[styles.or, { color: colors.text }]}>{t('common.or')}</Text>

          <Text style={[styles.label, { color: colors.text }]}>{t('auth.email')}</Text>
          <TextInput
            style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            value={email}
            onChangeText={(text) => { setEmail(text); setError(''); }}
            placeholder={t('auth.emailPlaceholder')}
            placeholderTextColor={colors.border}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={[styles.label, { color: colors.text }]}>{t('auth.password')}</Text>
          <TextInput
            style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            value={password}
            onChangeText={(text) => { setPassword(text); setError(''); }}
            placeholder={t('auth.password')}
            placeholderTextColor={colors.border}
            secureTextEntry
            autoCapitalize="none"
          />
          <Pressable
            onPress={() => {
              if (!email.trim()) {
                crossPlatformAlert(t('auth.resetPassword'), t('auth.enterEmailFirst'));
                return;
              }
              crossPlatformAlert(
                t('auth.resetPassword'),
                t('auth.resetPasswordMessage', { email: email.trim() }),
                [
                  { text: t('common.cancel'), style: 'cancel' },
                  {
                    text: t('auth.sendLink'),
                    onPress: async () => {
                      try {
                        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());
                        if (resetError) throw resetError;
                        crossPlatformAlert(t('auth.emailSent'), t('auth.checkInbox'));
                      } catch (e: any) {
                        crossPlatformAlert(t('common.error'), e?.message || 'Failed to send reset email. Please try again.');
                      }
                    },
                  },
                ],
              );
            }}
            style={styles.forgotWrap}
          >
            <Text style={[styles.forgot, { color: colors.primaryAccent }]}>{t('auth.forgotPassword')}</Text>
          </Pressable>

          {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}

          <Button
            title={loading ? '' : t('auth.login')}
            onPress={handleLogin}
            disabled={loading || !email.trim() || !password}
            style={[styles.loginBtn, { backgroundColor: colors.accentPink }, (loading || !email.trim() || !password) ? styles.loginBtnDisabled : undefined]}
            textStyle={[styles.loginBtnText, { color: colors.textWhite }]}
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
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  socialRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  socialBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  socialText: { ...typography.label },
  or: { ...typography.bodySmall, textAlign: 'center', marginVertical: spacing.md },
  label: { ...typography.label, marginBottom: spacing.xs },
  input: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.body,
    marginBottom: spacing.md,
  },
  forgotWrap: { alignSelf: 'flex-end', marginBottom: spacing.lg },
  forgot: { ...typography.bodySmall },
  error: {
    ...typography.bodySmall,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  loginBtn: {},
  loginBtnDisabled: { opacity: 0.5 },
  loginBtnText: {},
  spinner: { position: 'absolute', bottom: 60, alignSelf: 'center' },
});

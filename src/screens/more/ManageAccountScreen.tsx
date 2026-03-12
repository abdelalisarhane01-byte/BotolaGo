import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { updateProfile } from '../../services/authService';
import { supabase } from '../../services/supabase';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { MoreStackParamList } from '../../core/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'ManageAccount'>;

interface AccountSectionProps {
  title: string;
  description: string;
  buttonLabel: string;
  icon: string;
  onPress: () => void;
  danger?: boolean;
  colors: any;
  children?: React.ReactNode;
  expanded?: boolean;
}

function AccountSection({
  title,
  description,
  buttonLabel,
  icon,
  onPress,
  danger,
  colors,
  children,
  expanded,
}: AccountSectionProps) {
  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
      <View style={styles.sectionHeader}>
        <Ionicons name={icon as any} size={20} color={danger ? colors.error : colors.primaryAccent} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      </View>
      <Text style={[styles.sectionDesc, { color: colors.text }]}>{description}</Text>
      <Pressable
        style={[styles.sectionButton, { borderColor: danger ? colors.error : colors.primaryAccent }]}
        onPress={onPress}
      >
        <Text style={[styles.sectionButtonText, { color: danger ? colors.error : colors.primaryAccent }]}>
          {buttonLabel}
        </Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-forward'}
          size={16}
          color={danger ? colors.error : colors.primaryAccent}
        />
      </Pressable>
      {expanded && children && (
        <View style={[styles.expandedContent, { borderTopColor: colors.border }]}>{children}</View>
      )}
    </View>
  );
}

export function ManageAccountScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user, profile } = useAuth();

  // Expanded state for each editable section
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  // Personal Details state
  const [displayName, setDisplayName] = useState(profile?.username ?? '');
  const [savingName, setSavingName] = useState(false);

  // Email state
  const [newEmail, setNewEmail] = useState(user?.email ?? '');
  const [savingEmail, setSavingEmail] = useState(false);

  // Password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  function toggleSection(section: string) {
    if (expandedSection === section) {
      setExpandedSection(null);
    } else {
      setExpandedSection(section);
      // Reset fields when opening a section
      if (section === 'personal') {
        setDisplayName(profile?.username ?? '');
      } else if (section === 'email') {
        setNewEmail(user?.email ?? '');
      } else if (section === 'security') {
        setNewPassword('');
        setConfirmPassword('');
      }
    }
  }

  async function handleSaveName() {
    if (!user) return;
    const trimmed = displayName.trim();
    if (!trimmed) return;

    setSavingName(true);
    try {
      await updateProfile(user.id, { username: trimmed });
      crossPlatformAlert(t('account.success'), t('account.profileUpdated'));
      setExpandedSection(null);
    } catch (err: any) {
      crossPlatformAlert(t('common.error'), err?.message ?? t('account.updateFailed'));
    } finally {
      setSavingName(false);
    }
  }

  async function handleSaveEmail() {
    const trimmed = newEmail.trim();
    if (!trimmed) return;

    setSavingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: trimmed });
      if (error) throw error;
      crossPlatformAlert(t('account.success'), t('account.emailUpdateSent'));
      setExpandedSection(null);
    } catch (err: any) {
      crossPlatformAlert(t('common.error'), err?.message ?? t('account.updateFailed'));
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleSavePassword() {
    if (newPassword.length < 8) {
      crossPlatformAlert(t('common.error'), t('account.passwordMinLength'));
      return;
    }
    if (newPassword !== confirmPassword) {
      crossPlatformAlert(t('common.error'), t('auth.passwordRequirements.length'));
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      crossPlatformAlert(t('account.success'), t('account.passwordUpdated'));
      setNewPassword('');
      setConfirmPassword('');
      setExpandedSection(null);
    } catch (err: any) {
      crossPlatformAlert(t('common.error'), err?.message ?? t('account.updateFailed'));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('account.manageAccount')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Personal Details */}
        <AccountSection
          icon="person-outline"
          title={t('account.personalDetails')}
          description={t('account.personalDetailsDesc')}
          buttonLabel={t('account.updatePersonalDetails')}
          onPress={() => toggleSection('personal')}
          expanded={expandedSection === 'personal'}
          colors={colors}
        >
          <Text style={[styles.inputLabel, { color: colors.text }]}>
            {t('account.displayName')}
          </Text>
          <TextInput
            style={[
              styles.textInput,
              {
                color: colors.text,
                borderColor: colors.borderLight,
                backgroundColor: colors.background,
              },
            ]}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={profile?.username ?? t('account.displayName')}
            placeholderTextColor={colors.text + '66'}
            autoCapitalize="words"
            autoCorrect={false}
          />
          <Pressable
            style={[styles.saveButton, { backgroundColor: colors.primaryAccent }]}
            onPress={handleSaveName}
            disabled={savingName}
          >
            {savingName ? (
              <ActivityIndicator size="small" color={colors.textWhite} />
            ) : (
              <Text style={[styles.saveButtonText, { color: colors.textWhite }]}>{t('common.save')}</Text>
            )}
          </Pressable>
        </AccountSection>

        {/* Update Email */}
        <AccountSection
          icon="mail-outline"
          title={t('account.updateEmail')}
          description={t('account.updateEmailDesc')}
          buttonLabel={t('account.updateEmailBtn')}
          onPress={() => toggleSection('email')}
          expanded={expandedSection === 'email'}
          colors={colors}
        >
          <Text style={[styles.inputLabel, { color: colors.text }]}>
            {t('account.newEmail')}
          </Text>
          <TextInput
            style={[
              styles.textInput,
              {
                color: colors.text,
                borderColor: colors.borderLight,
                backgroundColor: colors.background,
              },
            ]}
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder={user?.email ?? t('auth.emailPlaceholder')}
            placeholderTextColor={colors.text + '66'}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            style={[styles.saveButton, { backgroundColor: colors.primaryAccent }]}
            onPress={handleSaveEmail}
            disabled={savingEmail}
          >
            {savingEmail ? (
              <ActivityIndicator size="small" color={colors.textWhite} />
            ) : (
              <Text style={[styles.saveButtonText, { color: colors.textWhite }]}>{t('common.save')}</Text>
            )}
          </Pressable>
        </AccountSection>

        {/* Preferences (unchanged) */}
        <AccountSection
          icon="options-outline"
          title={t('account.preferences')}
          description={t('account.preferencesDesc')}
          buttonLabel={t('account.updatePreferences')}
          onPress={() => navigation.navigate('Settings')}
          colors={colors}
        />

        {/* Account Security */}
        <AccountSection
          icon="lock-closed-outline"
          title={t('account.accountSecurity')}
          description={t('account.accountSecurityDesc')}
          buttonLabel={t('account.accountSecurity')}
          onPress={() => toggleSection('security')}
          expanded={expandedSection === 'security'}
          colors={colors}
        >
          <Text style={[styles.inputLabel, { color: colors.text }]}>
            {t('account.newPassword')}
          </Text>
          <TextInput
            style={[
              styles.textInput,
              {
                color: colors.text,
                borderColor: colors.borderLight,
                backgroundColor: colors.background,
              },
            ]}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder={t('account.newPassword')}
            placeholderTextColor={colors.text + '66'}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={[styles.inputLabel, { color: colors.text, marginTop: spacing.sm }]}>
            {t('auth.confirmPassword')}
          </Text>
          <TextInput
            style={[
              styles.textInput,
              {
                color: colors.text,
                borderColor: colors.borderLight,
                backgroundColor: colors.background,
              },
            ]}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder={t('auth.confirmPassword')}
            placeholderTextColor={colors.text + '66'}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          {newPassword.length > 0 && newPassword.length < 8 && (
            <Text style={[styles.validationHint, { color: colors.error }]}>
              {t('account.passwordMinLength')}
            </Text>
          )}
          <Pressable
            style={[styles.saveButton, { backgroundColor: colors.primaryAccent }]}
            onPress={handleSavePassword}
            disabled={savingPassword}
          >
            {savingPassword ? (
              <ActivityIndicator size="small" color={colors.textWhite} />
            ) : (
              <Text style={[styles.saveButtonText, { color: colors.textWhite }]}>{t('common.save')}</Text>
            )}
          </Pressable>
        </AccountSection>

        {/* Delete Account (unchanged) */}
        <AccountSection
          icon="trash-outline"
          title={t('account.deleteAccount')}
          description={t('account.deleteAccountDesc')}
          buttonLabel={t('account.deleteMyAccount')}
          onPress={() => navigation.navigate('AccountDeletion')}
          danger
          colors={colors}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  section: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.headline,
    fontSize: 17,
  },
  sectionDesc: {
    ...typography.bodySmall,
    opacity: 0.6,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  sectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.xs,
  },
  sectionButtonText: {
    ...typography.label,
    fontSize: 14,
  },
  expandedContent: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputLabel: {
    ...typography.label,
    fontSize: 13,
    marginBottom: spacing.xs,
  },
  textInput: {
    ...typography.body,
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
  },
  saveButton: {
    marginTop: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 4,
    borderRadius: borderRadius.md,
    minHeight: 44,
  },
  saveButtonText: {
    ...typography.label,
    fontSize: 15,
  },
  validationHint: {
    ...typography.bodySmall,
    fontSize: 12,
    marginTop: spacing.xs,
  },
});

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'TeamName'>;

const MAX_NAME_LENGTH = 30;

export function TeamNameScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user, profile } = useAuth();
  const [teamName, setTeamName] = useState('');
  const [saving, setSaving] = useState(false);

  const isValid = teamName.trim().length >= 3 && teamName.trim().length <= MAX_NAME_LENGTH;

  const handleSave = useCallback(async () => {
    if (!isValid) return;

    setSaving(true);
    try {
      if (user) {
        const trimmedName = teamName.trim();
        const managerName = profile?.username || user.email?.split('@')[0] || 'Manager';

        // Upsert: insert if new user, update if existing (user_id has UNIQUE constraint)
        const { error } = await supabase.from('fantasy_teams').upsert(
          {
            user_id: user.id,
            team_name: trimmedName,
            manager_name: managerName,
            player_ids: [],
            total_points: 0,
            gameweek_points: 0,
            free_transfers: 1,
            current_gameweek: 1,
            bank: 100.0,
          },
          { onConflict: 'user_id' },
        );
        if (error) throw error;
      }

      navigation.replace('CreateTeam');
    } catch (e: any) {
      crossPlatformAlert(t('common.error'), e?.message || t('fantasy.saveFailed', { defaultValue: 'Failed to save team name' }));
      setSaving(false);
    }
  }, [teamName, isValid, user, profile, navigation, t]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header with close button */}
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.content}>
          {/* Icon */}
          <LinearGradient colors={[colors.primaryDark, colors.primaryAccent]} style={styles.iconCircle}>
            <Ionicons name="shield-checkmark" size={48} color={colors.textWhite} />
          </LinearGradient>

          {/* Title */}
          <Text style={[styles.title, { color: colors.primaryDark }]}>{t('fantasy.teamName', { defaultValue: 'Name Your Team' })}</Text>
          <Text style={[styles.subtitle, { color: colors.text }]}>
            {t('fantasy.teamNameDesc', { defaultValue: 'Choose a name for your Fantasy Botola team. You can change it later.' })}
          </Text>

          {/* Input */}
          <View style={[styles.inputWrapper, { borderColor: colors.primaryAccent, backgroundColor: colors.background }]}>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder={t('fantasy.enterTeamName', { defaultValue: 'e.g. Atlas Lions FC' })}
              placeholderTextColor={colors.text + '40'}
              value={teamName}
              onChangeText={(text) => setTeamName(text.slice(0, MAX_NAME_LENGTH))}
              maxLength={MAX_NAME_LENGTH}
              autoFocus
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
            <Text style={[styles.charCount, { color: !isValid && teamName.length > 0 ? colors.error : colors.text }]}>
              {teamName.length}/{MAX_NAME_LENGTH}
            </Text>
          </View>

          {/* Validation hint */}
          {teamName.length > 0 && teamName.trim().length < 3 && (
            <Text style={[styles.hint, { color: colors.error }]}>{t('fantasy.teamNameHint', { defaultValue: 'Team name must be at least 3 characters' })}</Text>
          )}

          {/* Manager name preview */}
          <View style={[styles.previewCard, { backgroundColor: colors.background }]}>
            <Text style={[styles.previewLabel, { color: colors.text }]}>{t('fantasy.managerName', { defaultValue: 'Manager' })}</Text>
            <Text style={[styles.previewValue, { color: colors.text }]}>
              {profile?.username || user?.email?.split('@')[0] || 'You'}
            </Text>
          </View>
        </View>

        {/* Save Button */}
        <View style={styles.footer}>
          <Pressable
            style={[styles.saveButton, { backgroundColor: colors.primaryAccent }, !isValid && { backgroundColor: colors.border }]}
            onPress={handleSave}
            disabled={!isValid || saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.textWhite} />
            ) : (
              <>
                <Text style={[styles.saveButtonText, { color: colors.textWhite }]}>{t('fantasy.continueBtn')}</Text>
                <Ionicons name="arrow-forward" size={20} color={colors.textWhite} />
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  keyboardView: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.headlineLarge,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    opacity: 0.6,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  inputWrapper: {
    width: '100%',
    marginTop: spacing.xl,
    borderWidth: 2,
    borderRadius: borderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.md,
  },
  input: {
    flex: 1,
    ...typography.body,
    padding: spacing.md,
    fontSize: 18,
  },
  charCount: {
    ...typography.labelSmall,
    opacity: 0.4,
    textTransform: 'none',
    fontSize: 12,
  },
  hint: {
    ...typography.bodySmall,
    marginTop: spacing.xs,
    fontSize: 12,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  previewLabel: {
    ...typography.labelSmall,
    opacity: 0.5,
    textTransform: 'none',
    fontSize: 13,
  },
  previewValue: {
    ...typography.label,
    fontSize: 14,
  },
  footer: {
    padding: spacing.lg,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  saveButtonText: {
    ...typography.label,
    fontSize: 16,
  },
});

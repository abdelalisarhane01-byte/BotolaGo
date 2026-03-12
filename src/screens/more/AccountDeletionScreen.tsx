import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { Header, Button } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { MoreStackParamList } from '../../core/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'AccountDeletion'>;

export function AccountDeletionScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user, signOut } = useAuth();
  const [confirmed, setConfirmed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDeleteAccount() {
    if (!user) return;
    setDeleting(true);
    try {
      const { error } = await supabase.rpc('delete_user');
      if (error) throw error;
      await signOut();
      setConfirmed(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete account';
      crossPlatformAlert(t('common.error') || 'Error', msg);
    } finally {
      setDeleting(false);
    }
  }

  if (confirmed) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('account.accountRemoval')} showBack onBack={() => navigation.popToTop()} />
        <View style={styles.confirmationWrap}>
          <View style={styles.confirmIcon}>
            <Ionicons name="checkmark-circle" size={64} color={colors.success} />
          </View>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>{t('account.accountRemovalConfirm')}</Text>
          <Text style={[styles.confirmBody, { color: colors.text }]}>
            {t('account.accountRemovalBody1')}
          </Text>
          <Text style={[styles.confirmBody, { color: colors.text }]}>
            {t('account.accountRemovalBody2')}
          </Text>
          <View style={styles.confirmAction}>
            <Button
              title={t('account.goToHomepage')}
              variant="primary"
              fullWidth
              onPress={() => navigation.popToTop()}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('account.deleteAccount')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Warning Card */}
        <View style={[styles.warningCard, { backgroundColor: colors.error + '0A', borderColor: colors.error + '30' }]}>
          <Ionicons name="warning" size={32} color={colors.error} />
          <Text style={[styles.warningTitle, { color: colors.error }]}>{t('account.deleteConfirm')}</Text>
          <Text style={[styles.warningText, { color: colors.text }]}>
            {t('account.deleteWarning')}
          </Text>
        </View>

        {/* What gets deleted */}
        <View style={[styles.deletionList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <DeletionItem icon="football-outline" label={t('account.deletionFantasy')} colors={colors} />
          <DeletionItem icon="heart-outline" label={t('account.deletionFavourites')} colors={colors} />
          <DeletionItem icon="notifications-outline" label={t('account.deletionNotifications')} colors={colors} />
          <DeletionItem icon="person-outline" label={t('account.deletionPersonal')} colors={colors} />
          <DeletionItem icon="star-outline" label={t('account.deletionRatings')} colors={colors} />
        </View>

        {/* Grace period notice */}
        <View style={[styles.graceCard, { backgroundColor: colors.primaryAccent + '0A', borderColor: colors.primaryAccent + '25' }]}>
          <Ionicons name="time-outline" size={22} color={colors.primaryAccent} />
          <View style={styles.graceContent}>
            <Text style={[styles.graceTitle, { color: colors.primaryAccent }]}>{t('account.gracePeriod')}</Text>
            <Text style={[styles.graceText, { color: colors.text }]}>
              {t('account.gracePeriodDesc')}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            title={t('account.deleteMyAccount')}
            variant="primary"
            fullWidth
            onPress={handleDeleteAccount}
            disabled={deleting}
            style={{ backgroundColor: colors.error, opacity: deleting ? 0.6 : 1 }}
          />
          <Button
            title={t('common.cancel')}
            variant="outline"
            fullWidth
            onPress={() => navigation.goBack()}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DeletionItem({ icon, label, colors }: { icon: string; label: string; colors: any }) {
  return (
    <View style={[styles.deletionItem, { borderBottomColor: colors.borderLight }]}>
      <Ionicons name={icon as any} size={20} color={colors.error} />
      <Text style={[styles.deletionLabel, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  warningCard: {
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    borderWidth: 1,
  },
  warningTitle: {
    ...typography.headline,
    marginTop: spacing.sm,
  },
  warningText: {
    ...typography.bodySmall,
    opacity: 0.7,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  deletionList: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  deletionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  deletionLabel: {
    ...typography.body,
    flex: 1,
    fontSize: 15,
  },
  graceCard: {
    flexDirection: 'row',
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  graceContent: { flex: 1 },
  graceTitle: {
    ...typography.label,
    marginBottom: spacing.xs,
  },
  graceText: {
    ...typography.bodySmall,
    opacity: 0.7,
    lineHeight: 20,
  },
  actions: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  confirmationWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  confirmIcon: {
    marginBottom: spacing.md,
  },
  confirmTitle: {
    ...typography.headline,
    textAlign: 'center',
  },
  confirmBody: {
    ...typography.body,
    opacity: 0.7,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  confirmAction: {
    width: '100%',
    marginTop: spacing.xl,
  },
});

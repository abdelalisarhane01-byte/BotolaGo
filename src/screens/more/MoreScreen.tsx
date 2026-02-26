import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import { supabase } from '../../services/supabase';
import type { MoreStackParamList } from '../../core/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'MoreMenu'>;

const DEV_MODE_KEY = '@botolago_dev_mode';
const TAP_THRESHOLD = 7;
const TAP_TIMEOUT_MS = 3000;

interface MenuItemProps {
  icon: string;
  label: string;
  onPress: () => void;
  color?: string;
  colors: any;
}

function MenuItem({ icon, label, onPress, color, colors }: MenuItemProps) {
  return (
    <TouchableOpacity
      style={[styles.menuItem, { borderBottomColor: colors.borderLight }]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityLabel={label}
      accessibilityRole="button"
    >
      <Ionicons name={icon as any} size={22} color={color || colors.primaryAccent} />
      <Text style={[styles.menuLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.border} />
    </TouchableOpacity>
  );
}

export function MoreScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user, profile, signOut } = useAuth();
  const [ratingLoading, setRatingLoading] = useState(false);
  const [gwProcessing, setGwProcessing] = useState(false);
  const [articlesLoading, setArticlesLoading] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load dev mode from AsyncStorage on mount
  useEffect(() => {
    AsyncStorage.getItem(DEV_MODE_KEY).then((value) => {
      if (value === 'true') setDevMode(true);
    }).catch(() => {});
  }, []);

  const handleVersionTap = () => {
    tapCountRef.current += 1;

    // Reset timer on each tap
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
    }

    if (tapCountRef.current >= TAP_THRESHOLD) {
      tapCountRef.current = 0;
      const newMode = !devMode;
      setDevMode(newMode);
      AsyncStorage.setItem(DEV_MODE_KEY, newMode ? 'true' : 'false').catch(() => {});
      Alert.alert(
        newMode ? 'Developer Mode Enabled' : 'Developer Mode Disabled',
        newMode ? 'You now have access to developer tools.' : 'Developer tools have been hidden.',
      );
      return;
    }

    // Reset counter after timeout
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, TAP_TIMEOUT_MS);
  };

  const handleRunRatings = async () => {
    setRatingLoading(true);
    try {
      // Lazy-load dev-only services to keep them out of the production bundle
      const { processMatchRatings } = require('../../services/ratingPipeline');
      const { fetchFixturesBetween } = require('../../services/footballService');

      // Fetch recent finished matches (last 14 days)
      const today = new Date();
      const twoWeeksAgo = new Date(today);
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
      const start = twoWeeksAgo.toISOString().split('T')[0];
      const end = today.toISOString().split('T')[0];

      const fixtures = await fetchFixturesBetween(start, end);
      const finished = (fixtures || []).filter(
        (f: any) => f.state?.developer_name === 'FT' || f.state?.state === 'FT'
      );

      if (finished.length === 0) {
        Alert.alert('Rating Pipeline', 'No recently finished matches found.');
        setRatingLoading(false);
        return;
      }

      let totalRated = 0;
      for (const fixture of finished) {
        try {
          const gw = fixture.round_id ?? fixture.round?.id ?? undefined;
          const count = await processMatchRatings(fixture.id, gw);
          totalRated += count;
        } catch (e: any) {
          console.warn(`Rating failed for fixture ${fixture.id}:`, e.message);
        }
      }

      Alert.alert(
        'Rating Pipeline Complete',
        `Processed ${finished.length} matches, rated ${totalRated} players.`
      );
    } catch (e: any) {
      Alert.alert('Rating Pipeline Error', e.message || 'Unknown error');
    } finally {
      setRatingLoading(false);
    }
  };

  const handleProcessGameweek = async () => {
    setGwProcessing(true);
    try {
      // Lazy-load dev-only services
      const { getCurrentGameweek } = require('../../services/gameweekManager');
      const { isGameweekComplete, processGameweek } = require('../../services/scoringEngine');

      const gwInfo = await getCurrentGameweek();
      const currentGW = gwInfo.current;
      const complete = await isGameweekComplete(currentGW);

      if (!complete) {
        Alert.alert(
          t('more.processGameweek', { defaultValue: 'Process Gameweek' }),
          `Gameweek ${currentGW} is not yet complete. All matches must be finished.`
        );
        setGwProcessing(false);
        return;
      }

      const result = await processGameweek(currentGW);
      Alert.alert(
        t('more.processGameweek', { defaultValue: 'Process Gameweek' }),
        `GW${result.gameweek} processed!\n\nMatches scored: ${result.matchesProcessed}\nTeams updated: ${result.teamsScored}\nTop score: ${result.topScore} pts`
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      Alert.alert('Gameweek Processing Error', msg);
    } finally {
      setGwProcessing(false);
    }
  };

  const handleRefreshArticles = async () => {
    setArticlesLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('scrape-articles');
      if (error) throw error;
      const result = data as { inserted?: number; skipped?: number };
      Alert.alert(
        t('more.refreshArticles', { defaultValue: 'Refresh Articles' }),
        `Articles inserted: ${result?.inserted ?? 0}\nDuplicates skipped: ${result?.skipped ?? 0}`
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      Alert.alert('Article Scraper Error', msg);
    } finally {
      setArticlesLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(t('more.signOut'), t('more.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('more.signOut'),
        style: 'destructive',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  };

  const displayName = profile?.username || user?.email?.split('@')[0] || 'Botola Go Fan';
  const displayEmail = user?.email || 'fan@botolago.com';
  const avatarLetter = displayName.charAt(0).toUpperCase();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View
        style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
        accessibilityRole="header"
      >
        <Text style={[styles.logoText, { color: colors.primaryDark }]}>{t('more.title')}</Text>
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* User Info */}
        <View
          style={[styles.userCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          accessibilityLabel={`Profile: ${displayName}, ${displayEmail}`}
        >
          <View style={[styles.avatar, { backgroundColor: colors.primaryAccent }]}>
            <Text style={[styles.avatarLetter, { color: colors.textWhite }]}>{avatarLetter}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={[styles.userName, { color: colors.text }]}>{displayName}</Text>
            <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{displayEmail}</Text>
          </View>
        </View>

        {/* Primary Navigation */}
        <View style={[styles.menuSection, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <MenuItem
            icon="time-outline"
            label={t('more.history')}
            onPress={() => navigation.navigate('History')}
            colors={colors}
          />
          <MenuItem
            icon="swap-horizontal-outline"
            label={t('more.transfers')}
            onPress={() => navigation.navigate('Transfers')}
            colors={colors}
          />
          <MenuItem
            icon="help-circle-outline"
            label={t('more.helpRules')}
            onPress={() => navigation.navigate('HelpRules')}
            colors={colors}
          />
        </View>

        {/* Account Section */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {t('more.account').toUpperCase()}
        </Text>
        <View style={[styles.menuSection, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <MenuItem
            icon="person-outline"
            label={t('more.manageAccount')}
            onPress={() => navigation.navigate('ManageAccount')}
            colors={colors}
          />
          <MenuItem
            icon="settings-outline"
            label={t('more.settings')}
            onPress={() => navigation.navigate('Settings')}
            colors={colors}
          />
          <MenuItem
            icon="log-out-outline"
            label={t('more.signOut')}
            onPress={handleSignOut}
            color={colors.error}
            colors={colors}
          />
        </View>

        {/* Dev Tools -- hidden behind 7-tap secret */}
        {devMode && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              {t('more.developer').toUpperCase()}
            </Text>
            <View style={[styles.menuSection, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <TouchableOpacity
                style={[styles.menuItem, { borderBottomColor: colors.borderLight }]}
                onPress={handleRunRatings}
                activeOpacity={0.7}
                disabled={ratingLoading}
                accessibilityLabel={t('more.runRatingPipeline')}
                accessibilityRole="button"
                accessibilityState={{ disabled: ratingLoading }}
              >
                <Ionicons name="analytics-outline" size={22} color={colors.warning} />
                {ratingLoading ? (
                  <ActivityIndicator size="small" color={colors.warning} style={{ flex: 1 }} />
                ) : (
                  <Text style={[styles.menuLabel, { color: colors.text }]}>{t('more.runRatingPipeline')}</Text>
                )}
                <Ionicons name="chevron-forward" size={20} color={colors.border} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.menuItem, { borderBottomColor: colors.borderLight }]}
                onPress={handleProcessGameweek}
                activeOpacity={0.7}
                disabled={gwProcessing}
                accessibilityLabel={t('more.processGameweek', { defaultValue: 'Process Gameweek' })}
                accessibilityRole="button"
                accessibilityState={{ disabled: gwProcessing }}
              >
                <Ionicons name="football-outline" size={22} color={colors.success} />
                {gwProcessing ? (
                  <ActivityIndicator size="small" color={colors.success} style={{ flex: 1 }} />
                ) : (
                  <Text style={[styles.menuLabel, { color: colors.text }]}>
                    {t('more.processGameweek', { defaultValue: 'Process Gameweek' })}
                  </Text>
                )}
                <Ionicons name="chevron-forward" size={20} color={colors.border} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.menuItem, { borderBottomColor: colors.borderLight }]}
                onPress={handleRefreshArticles}
                activeOpacity={0.7}
                disabled={articlesLoading}
                accessibilityLabel={t('more.refreshArticles', { defaultValue: 'Refresh Articles' })}
                accessibilityRole="button"
                accessibilityState={{ disabled: articlesLoading }}
              >
                <Ionicons name="newspaper-outline" size={22} color={colors.primaryAccent} />
                {articlesLoading ? (
                  <ActivityIndicator size="small" color={colors.primaryAccent} style={{ flex: 1 }} />
                ) : (
                  <Text style={[styles.menuLabel, { color: colors.text }]}>
                    {t('more.refreshArticles', { defaultValue: 'Refresh Articles' })}
                  </Text>
                )}
                <Ionicons name="chevron-forward" size={20} color={colors.border} />
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* App Info -- tap 7 times to toggle dev mode */}
        <View style={styles.appInfo}>
          <TouchableOpacity
            onPress={handleVersionTap}
            activeOpacity={0.7}
            accessibilityLabel="App version"
            accessibilityRole="button"
          >
            <Text style={[styles.appInfoText, { color: colors.textSecondary }]}>{t('more.appVersion')}</Text>
          </TouchableOpacity>
          <Text style={[styles.appInfoSubtext, { color: colors.textSecondary }]}>{t('more.madeInMorocco')}</Text>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  logoText: { ...typography.headline },
  scroll: { flex: 1 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: {
    fontSize: 20,
    fontWeight: '700',
  },
  userInfo: { flex: 1 },
  userName: { ...typography.headlineSmall, fontSize: 18 },
  userEmail: { ...typography.bodySmall, marginTop: 2 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    letterSpacing: 0.5,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  menuSection: {
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
    minHeight: 48,
  },
  menuLabel: { ...typography.body, flex: 1 },
  appInfo: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.xs,
  },
  appInfoText: {
    ...typography.bodySmall,
  },
  appInfoSubtext: {
    ...typography.bodySmall,
  },
  bottomSpacer: { height: spacing.xxl },
});

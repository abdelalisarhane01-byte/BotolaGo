import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { typography, spacing, borderRadius } from '../../core/theme';
import { StatLeaderRow } from '../../components/stats/StatLeaderRow';
import { useTopScorers, useTopAssists, useStandings } from '../../hooks/useFootballData';
import type { StatLeader } from '../../data/mockStatsData';
import { BOTOLA_SEASON_LABEL } from '../../config/env';
import type { StatsStackParamList } from '../../core/StatsStack';

type Props = NativeStackScreenProps<StatsStackParamList, 'StatsHub'>;

function SectionLink({
  icon,
  label,
  onPress,
  colors,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  colors: any;
}) {
  return (
    <TouchableOpacity
      style={[styles.sectionLink, { borderBottomColor: colors.borderLight }]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityLabel={label}
      accessibilityRole="button"
    >
      <Ionicons name={icon as any} size={22} color={colors.primaryAccent} />
      <Text style={[styles.sectionLinkLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.border} />
    </TouchableOpacity>
  );
}

function StatSection({
  title,
  subtitle,
  data,
  loading,
  error,
  colors,
  noDataText,
  onRetry,
}: {
  title: string;
  subtitle?: string;
  data: StatLeader[];
  loading: boolean;
  error: string | null;
  colors: any;
  noDataText: string;
  onRetry?: () => void;
}) {
  return (
    <>
      <View style={styles.sectionTitleRow}>
        <Text
          style={[styles.sectionTitleInRow, { color: colors.text }]}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.sectionSubtitle, { color: colors.primaryAccent }]}>{subtitle}</Text>
        ) : null}
      </View>
      <View
        style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        accessibilityLabel={title}
      >
        {loading ? (
          <View accessibilityLabel={`Loading ${title}`}>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : error ? (
          <View style={styles.errorContainer} accessibilityLabel={`Error loading ${title}`}>
            <Ionicons name="alert-circle-outline" size={28} color={colors.error} />
            <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            {onRetry ? (
              <TouchableOpacity
                style={[styles.retryButton, { borderColor: colors.error }]}
                onPress={onRetry}
                activeOpacity={0.7}
                accessibilityLabel={`Retry loading ${title}`}
                accessibilityRole="button"
              >
                <Ionicons name="refresh-outline" size={16} color={colors.error} />
                <Text style={[styles.retryText, { color: colors.error }]}>Retry</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : data.length > 0 ? (
          data.slice(0, 10).map((leader, i) => (
            <StatLeaderRow key={leader.playerId} rank={i + 1} leader={leader} />
          ))
        ) : (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{noDataText}</Text>
        )}
      </View>
    </>
  );
}

export function StatsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { scorers, loading: scorersLoading, error: scorersError, refresh: refreshScorers } = useTopScorers();
  const { assists, loading: assistsLoading, error: assistsError, refresh: refreshAssists } = useTopAssists();
  const { standings, refresh: refreshStandings } = useStandings();
  const [refreshing, setRefreshing] = useState(false);

  // Derive the current matchweek from standings data
  const currentMatchweek = useMemo(() => {
    if (standings.length === 0) return null;
    const maxPlayed = Math.max(...standings.map((s) => s.played || 0));
    return maxPlayed > 0 ? maxPlayed : null;
  }, [standings]);

  const matchweekLabel = currentMatchweek ? t('stats.matchweek', { week: currentMatchweek }) : '';

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshScorers(), refreshAssists(), refreshStandings()]);
    setRefreshing(false);
  }, [refreshScorers, refreshAssists, refreshStandings]);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <View
        style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
        accessibilityRole="header"
      >
        <Text style={[styles.logoText, { color: colors.primaryDark }]}>{t('stats.title')}</Text>
        {matchweekLabel ? (
          <View style={[styles.matchweekBadge, { backgroundColor: colors.background }]}>
            <Ionicons name="football-outline" size={12} color={colors.primaryAccent} />
            <Text style={[styles.matchweekText, { color: colors.primaryAccent }]}>{matchweekLabel}</Text>
          </View>
        ) : null}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryAccent}
            colors={[colors.primaryAccent]}
          />
        }
      >
        {/* Quick Links */}
        <View
          style={[styles.linksCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          accessibilityLabel="Quick links"
        >
          <SectionLink
            icon="star-outline"
            label={t('stats.manOfTheMatch')}
            onPress={() => navigation.navigate('MOTM')}
            colors={colors}
          />
          <SectionLink
            icon="swap-horizontal-outline"
            label={t('stats.transfers')}
            onPress={() => navigation.navigate('Transfers')}
            colors={colors}
          />
          <SectionLink
            icon="star-outline"
            label={t('stats.ratings')}
            onPress={() => navigation.navigate('Ratings')}
            colors={colors}
          />
          <SectionLink
            icon="people-outline"
            label={t('stats.teamOfTheWeek')}
            onPress={() => navigation.navigate('TeamOfTheWeek')}
            colors={colors}
          />
        </View>

        {/* Top Scorers */}
        <StatSection
          title={t('stats.topScorers')}
          subtitle={t('stats.season', { season: BOTOLA_SEASON_LABEL })}
          data={scorers}
          loading={scorersLoading}
          error={scorersError}
          colors={colors}
          noDataText={t('stats.noDataYet')}
          onRetry={refreshScorers}
        />

        {/* Top Assists */}
        <StatSection
          title={t('stats.topAssists')}
          subtitle={t('stats.season', { season: BOTOLA_SEASON_LABEL })}
          data={assists}
          loading={assistsLoading}
          error={assistsError}
          colors={colors}
          noDataText={t('stats.noDataYet')}
          onRetry={refreshAssists}
        />

        {/* Clean Sheets */}
        <Text
          style={[styles.sectionTitle, { color: colors.text }]}
          accessibilityRole="header"
        >
          {t('stats.cleanSheets')}
        </Text>
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.comingSoon} accessibilityLabel="Clean sheets coming soon">
            <Ionicons name="shield-checkmark-outline" size={28} color={colors.primaryAccent} />
            <Text style={[styles.comingSoonText, { color: colors.primaryAccent }]}>{t('common.comingSoon')}</Text>
            <Text style={[styles.comingSoonSubtext, { color: colors.textSecondary }]}>
              {t('stats.cleanSheetsComingSoon')}
            </Text>
          </View>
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
  matchweekBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  matchweekText: {
    ...typography.labelSmall,
    textTransform: 'none',
  },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.sm },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
    marginTop: spacing.lg,
  },
  sectionTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
    marginTop: spacing.lg,
  },
  sectionTitleInRow: {
    ...typography.headlineSmall,
  },
  sectionSubtitle: {
    ...typography.labelSmall,
    textTransform: 'none',
  },
  sectionCard: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  linksCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
    minHeight: 48,
  },
  sectionLinkLabel: { ...typography.body, flex: 1 },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  errorText: { ...typography.bodySmall, textAlign: 'center' },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    minHeight: 48,
  },
  retryText: { ...typography.label },
  emptyText: { ...typography.body, padding: spacing.md },
  comingSoon: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  comingSoonText: {
    ...typography.label,
    marginTop: spacing.sm,
  },
  comingSoonSubtext: {
    ...typography.bodySmall,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  bottomSpacer: { height: spacing.xxl },
});

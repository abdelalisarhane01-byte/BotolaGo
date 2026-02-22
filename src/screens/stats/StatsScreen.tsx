import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import { StatLeaderRow } from '../../components/stats/StatLeaderRow';
import { useTopScorers, useTopAssists, useStandings } from '../../hooks/useFootballData';
import type { StatLeader } from '../../data/mockStatsData';
import { BOTOLA_SEASON_LABEL } from '../../config/env';
import type { StatsStackParamList } from '../../core/StatsStack';

type Props = NativeStackScreenProps<StatsStackParamList, 'StatsHub'>;

function SectionLink({ icon, label, onPress, colors }: { icon: string; label: string; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity style={[styles.sectionLink, { borderBottomColor: colors.borderLight }]} onPress={onPress} activeOpacity={0.7}>
      <Ionicons name={icon as any} size={22} color={colors.primaryAccent} />
      <Text style={[styles.sectionLinkLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.border} />
    </TouchableOpacity>
  );
}

function StatSection({ title, subtitle, data, loading, error, colors, noDataText }: { title: string; subtitle?: string; data: StatLeader[]; loading: boolean; error: string | null; colors: any; noDataText: string }) {
  return (
    <>
      <View style={styles.sectionTitleRow}>
        <Text style={[styles.sectionTitleInRow, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sectionSubtitle, { color: colors.primaryAccent }]}>{subtitle}</Text> : null}
      </View>
      <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
        {loading ? (
          <ActivityIndicator style={{ padding: spacing.md }} color={colors.primaryAccent} />
        ) : error ? (
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        ) : data.length > 0 ? (
          data.slice(0, 10).map((leader, i) => (
            <StatLeaderRow key={leader.playerId} rank={i + 1} leader={leader} />
          ))
        ) : (
          <Text style={[styles.emptyText, { color: colors.text }]}>{noDataText}</Text>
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
  // Standings typically report games played; the max played value indicates the current matchweek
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
      >
        {/* Quick Links */}
        <View style={[styles.linksCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <SectionLink icon="star-outline" label={t('stats.manOfTheMatch')} onPress={() => navigation.navigate('MOTM')} colors={colors} />
          <SectionLink icon="swap-horizontal-outline" label={t('stats.transfers')} onPress={() => navigation.navigate('Transfers')} colors={colors} />
          <SectionLink icon="help-circle-outline" label={t('stats.quizzes')} onPress={() => navigation.navigate('Quiz')} colors={colors} />
          <SectionLink icon="football-outline" label={t('stats.setPieceTakers')} onPress={() => navigation.navigate('SetPieceTakers')} colors={colors} />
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
        />

        {/* Clean Sheets */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('stats.cleanSheets')}</Text>
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.comingSoon}>
            <Ionicons name="shield-checkmark-outline" size={28} color={colors.primaryAccent} />
            <Text style={[styles.comingSoonText, { color: colors.primaryAccent }]}>{t('common.comingSoon')}</Text>
            <Text style={[styles.comingSoonSubtext, { color: colors.text }]}>{t('stats.cleanSheetsComingSoon')}</Text>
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
    fontSize: 11,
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
    fontSize: 11,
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
  },
  sectionLinkLabel: { ...typography.body, flex: 1 },
  errorText: { ...typography.body, padding: spacing.md },
  emptyText: { ...typography.body, opacity: 0.5, padding: spacing.md },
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
    opacity: 0.5,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  bottomSpacer: { height: spacing.xxl },
});

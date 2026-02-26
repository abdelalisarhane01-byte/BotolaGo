import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import { FixtureCard } from '../../components/league/FixtureCard';
import { TeamLogo } from '../../components/league/TeamLogo';
import { SkeletonFixtureRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { AnimatedListItem } from '../../components/common/AnimatedListItem';
import { useFixtures, useStandings, useResults } from '../../hooks/useFootballData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'BotolaHub'>;

function SectionLink({ icon, label, onPress, colors }: { icon: string; label: string; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity
      style={[styles.sectionLink, { borderBottomColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon as any} size={22} color={colors.primaryAccent} />
      <Text style={[styles.sectionLinkLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}

export function BotolaScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const { fixtures, loading: fixturesLoading, refresh: refreshFixtures } = useFixtures();
  const { standings, loading: standingsLoading, refresh: refreshStandings } = useStandings();
  const { results, loading: resultsLoading, refresh: refreshResults } = useResults();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshFixtures(), refreshStandings(), refreshResults()]);
    setRefreshing(false);
  }, [refreshFixtures, refreshStandings, refreshResults]);

  const topStandings = standings.slice(0, 5);
  const recentResults = results.slice(0, 3);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.logoText, { color: colors.primaryDark }]}>{t('latest.title')}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
      >
        {/* Team Matches — horizontal fixture scroll */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('botola.nextMatch')}</Text>
        {fixturesLoading ? (
          <View style={{ paddingHorizontal: spacing.md, gap: 8 }}>
            <SkeletonFixtureRow />
            <SkeletonFixtureRow />
            <SkeletonFixtureRow />
          </View>
        ) : fixtures.length > 0 ? (
          <FlatList
            data={fixtures}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.fixtureScroll}
            renderItem={({ item }) => (
              <FixtureCard
                fixture={item}
                onPress={() => navigation.navigate('MatchDetail', { matchId: item.id })}
              />
            )}
          />
        ) : (
          <EmptyState
            icon="calendar-outline"
            title={t('latest.noFixturesMessage')}
          />
        )}

        {/* Quick Stats */}
        {topStandings.length > 0 && (
          <View style={styles.quickStats}>
            <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{topStandings[0].team.shortName}</Text>
              <Text style={[styles.quickStatLabel, { color: colors.textSecondary }]}>Leader</Text>
            </View>
            <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{topStandings[0].points}</Text>
              <Text style={[styles.quickStatLabel, { color: colors.textSecondary }]}>Top Pts</Text>
            </View>
            <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{topStandings[0].played}</Text>
              <Text style={[styles.quickStatLabel, { color: colors.textSecondary }]}>{t('botola.matchweek')}</Text>
            </View>
          </View>
        )}

        {/* Section Links */}
        <View style={[styles.linksCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <SectionLink icon="calendar-outline" label={t('botola.fixtures')} onPress={() => navigation.navigate('Fixtures')} colors={colors} />
          <SectionLink icon="trophy-outline" label={t('botola.results')} onPress={() => navigation.navigate('Results')} colors={colors} />
          <SectionLink icon="list-outline" label={t('botola.tables')} onPress={() => navigation.navigate('Tables')} colors={colors} />
          <SectionLink icon="people-outline" label={t('botola.players')} onPress={() => navigation.navigate('PlayerSearch')} colors={colors} />
          <SectionLink icon="newspaper-outline" label={t('botola.news')} onPress={() => {
            try {
              const rootNav = navigation.getParent();
              if (rootNav) rootNav.navigate('Latest');
            } catch {}
          }} colors={colors} />
        </View>

        {/* Recent Results Preview */}
        {recentResults.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('botola.recentResult')}</Text>
            {recentResults.map((r, i) => (
              <AnimatedListItem key={r.id} index={i}>
                <TouchableOpacity
                  style={[styles.resultPreview, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
                  onPress={() => navigation.navigate('MatchDetail', { matchId: r.id })}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.homeTeam.shortName} ${r.homeScore} - ${r.awayScore} ${r.awayTeam.shortName}`}
                >
                  <View style={styles.resultTeam}>
                    <TeamLogo team={r.homeTeam} size={24} />
                    <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>{r.homeTeam.shortName}</Text>
                  </View>
                  <View style={[styles.resultScore, { backgroundColor: colors.scoreBadge }]}>
                    <Text style={styles.resultScoreText}>{r.homeScore} - {r.awayScore}</Text>
                  </View>
                  <View style={[styles.resultTeam, styles.resultTeamAway]}>
                    <TeamLogo team={r.awayTeam} size={24} />
                    <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>{r.awayTeam.shortName}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              </AnimatedListItem>
            ))}
          </>
        )}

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
  logoText: {
    fontSize: 24,
    fontWeight: '700',
  },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.md },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  fixtureScroll: { paddingHorizontal: spacing.md },
  quickStats: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
  },
  quickStatCard: {
    flex: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  quickStatValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  quickStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  linksCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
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
  sectionLinkLabel: {
    fontSize: 16,
    fontWeight: '400',
    flex: 1,
  },
  resultPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    minHeight: 48,
  },
  resultTeam: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resultTeamAway: { justifyContent: 'flex-start' },
  resultName: {
    fontSize: 13,
    fontWeight: '600',
  },
  resultScore: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    marginHorizontal: spacing.sm,
  },
  resultScoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bottomSpacer: { height: spacing.xxl },
});

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { colors as staticColors, typography, spacing, borderRadius } from '../../core/theme';
import { FixtureCard } from '../../components/league/FixtureCard';
import { TeamLogo } from '../../components/league/TeamLogo';
import { useFixtures, useStandings, useResults } from '../../hooks/useFootballData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'BotolaHub'>;

function SectionLink({ icon, label, onPress, colors }: { icon: string; label: string; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity style={[styles.sectionLink, { borderBottomColor: colors.borderLight }]} onPress={onPress} activeOpacity={0.7}>
      <Ionicons name={icon as any} size={22} color={colors.primaryAccent} />
      <Text style={[styles.sectionLinkLabel, { color: colors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.border} />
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
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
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
          <ActivityIndicator style={{ padding: spacing.lg }} color={colors.primaryAccent} />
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
          <Text style={[styles.emptyText, { color: colors.text }]}>{t('latest.noFixturesMessage')}</Text>
        )}

        {/* Quick Stats */}
        {topStandings.length > 0 && (
          <View style={styles.quickStats}>
            <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{topStandings[0].team.shortName}</Text>
              <Text style={[styles.quickStatLabel, { color: colors.text }]}>Leader</Text>
            </View>
            <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{topStandings[0].points}</Text>
              <Text style={[styles.quickStatLabel, { color: colors.text }]}>Top Pts</Text>
            </View>
            <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{topStandings[0].played}</Text>
              <Text style={[styles.quickStatLabel, { color: colors.text }]}>{t('botola.matchweek')}</Text>
            </View>
          </View>
        )}

        {/* Section Links */}
        <View style={[styles.linksCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <SectionLink icon="calendar-outline" label={t('botola.fixtures')} onPress={() => navigation.navigate('Fixtures')} colors={colors} />
          <SectionLink icon="trophy-outline" label={t('botola.results')} onPress={() => navigation.navigate('Results')} colors={colors} />
          <SectionLink icon="list-outline" label={t('botola.tables')} onPress={() => navigation.navigate('Tables')} colors={colors} />
          <SectionLink icon="people-outline" label={t('botola.players')} onPress={() => navigation.navigate('PlayerSearch')} colors={colors} />
          <SectionLink icon="newspaper-outline" label={t('botola.news')} onPress={() => {
            // Navigate to the Latest tab (parent tab navigator)
            const rootNav = navigation.getParent();
            if (rootNav) rootNav.navigate('Latest');
          }} colors={colors} />
        </View>

        {/* Recent Results Preview */}
        {recentResults.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('botola.recentResult')}</Text>
            {recentResults.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={[styles.resultPreview, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
                onPress={() => navigation.navigate('MatchDetail', { matchId: r.id })}
                activeOpacity={0.7}
              >
                <View style={styles.resultTeam}>
                  <TeamLogo team={r.homeTeam} size={24} />
                  <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>{r.homeTeam.shortName}</Text>
                </View>
                <View style={[styles.resultScore, { backgroundColor: colors.scoreBadge }]}>
                  <Text style={[styles.resultScoreText, { color: colors.textWhite }]}>{r.homeScore} - {r.awayScore}</Text>
                </View>
                <View style={[styles.resultTeam, styles.resultTeamAway]}>
                  <TeamLogo team={r.awayTeam} size={24} />
                  <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>{r.awayTeam.shortName}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.border} />
              </TouchableOpacity>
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
  logoText: { ...typography.headline },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.md },
  sectionTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  emptyText: {
    ...typography.body,
    opacity: 0.5,
    paddingHorizontal: spacing.md,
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
  quickStatValue: { ...typography.headline, fontSize: 18 },
  quickStatLabel: { ...typography.labelSmall, opacity: 0.5, marginTop: spacing.xs, textTransform: 'none', fontSize: 11 },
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
  },
  sectionLinkLabel: { ...typography.body, flex: 1 },
  resultPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  resultTeam: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resultTeamAway: { justifyContent: 'flex-start' },
  resultName: { ...typography.label, fontSize: 13 },
  resultScore: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    marginHorizontal: spacing.sm,
  },
  resultScoreText: { ...typography.score, fontSize: 12 },
  bottomSpacer: { height: spacing.xxl },
});

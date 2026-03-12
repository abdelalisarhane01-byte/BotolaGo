import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { TeamLogo } from '../../components/league/TeamLogo';
import { DifficultyCell } from '../../components/fantasy/DifficultyCell';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useStandings, useFixtures } from '../../hooks/useFootballData';
import { BOTOLA_TEAMS } from '../../data/teams';
import type { Team } from '../../data/teams';
import type { Fixture } from '../../data/mockData';
import type { FDREntry, Difficulty, FDRRow } from '../../data/mockFantasyData';
import type { FullStanding } from '../../data/mockTableData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'FixtureDifficulty'>;

// Number of future gameweeks to show
const GW_COUNT = 6;

/**
 * Calculate fixture difficulty based on opponent's league standing position.
 * Top 4 = very hard (5), 5-8 = hard (4), 9-12 = medium (3), 13-14 = easy (2), 15-16 = very easy (1)
 */
function getDifficulty(opponentPosition: number): Difficulty {
  if (opponentPosition <= 4) return 5;
  if (opponentPosition <= 8) return 4;
  if (opponentPosition <= 12) return 3;
  if (opponentPosition <= 14) return 2;
  return 1;
}

/**
 * Group upcoming fixtures into gameweeks (rounds).
 * Each round is a set of fixtures happening on the same matchday.
 */
function groupFixturesIntoGameweeks(fixtures: Fixture[]): Fixture[][] {
  // Sort by date
  const sorted = [...fixtures]
    .filter((f) => f.status === 'scheduled')
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) return [];

  // Group by approximate date (same day = same GW)
  const groups: Fixture[][] = [];
  let currentGroup: Fixture[] = [sorted[0]];
  let currentDate = sorted[0].date.substring(0, 10);

  for (let i = 1; i < sorted.length; i++) {
    const fixtureDate = sorted[i].date.substring(0, 10);
    // If more than 2 days apart, start new GW group
    const diff = Math.abs(new Date(fixtureDate).getTime() - new Date(currentDate).getTime());
    const daysDiff = diff / (1000 * 60 * 60 * 24);

    if (daysDiff > 3 || currentGroup.length >= 8) {
      groups.push(currentGroup);
      currentGroup = [sorted[i]];
      currentDate = fixtureDate;
    } else {
      currentGroup.push(sorted[i]);
    }
  }
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups.slice(0, GW_COUNT);
}

function buildFDRData(
  standings: FullStanding[],
  fixtures: Fixture[],
  teams: Team[],
): { fdrRows: FDRRow[]; gwLabels: string[] } {
  // Build position map from standings
  const positionMap: Record<string, number> = {};
  standings.forEach((s) => {
    positionMap[s.team.id] = s.position;
  });

  // Group fixtures into gameweeks
  const gameweeks = groupFixturesIntoGameweeks(fixtures);
  const gwLabels = gameweeks.map((_, i) => `GW${i + 1}`);

  // Build FDR for each team
  const fdrRows: FDRRow[] = teams.map((team) => {
    const teamFixtures: FDREntry[] = gameweeks.map((gwFixtures) => {
      // Find this team's fixture in this gameweek
      const fixture = gwFixtures.find(
        (f) => f.homeTeam.id === team.id || f.awayTeam.id === team.id,
      );

      if (!fixture) {
        return { opponent: '-', home: true, difficulty: 3 as Difficulty };
      }

      const isHome = fixture.homeTeam.id === team.id;
      const opponent = isHome ? fixture.awayTeam : fixture.homeTeam;
      const opponentPos = positionMap[opponent.id] || 8; // default to mid-table
      let difficulty = getDifficulty(opponentPos);

      // Home advantage: reduce difficulty by 1 (min 1)
      if (isHome && difficulty > 1) {
        difficulty = (difficulty - 1) as Difficulty;
      }

      return {
        opponent: opponent.shortName,
        home: isHome,
        difficulty,
      };
    });

    return { team, fixtures: teamFixtures };
  });

  // Sort by standings position
  fdrRows.sort((a, b) => {
    const posA = positionMap[a.team.id] || 99;
    const posB = positionMap[b.team.id] || 99;
    return posA - posB;
  });

  return { fdrRows, gwLabels };
}

export function FixtureDifficultyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { standings, loading: standingsLoading } = useStandings();
  const { fixtures, loading: fixturesLoading } = useFixtures();

  const loading = standingsLoading || fixturesLoading;

  const { fdrRows, gwLabels } = useMemo(() => {
    if (standings.length === 0 || fixtures.length === 0) {
      return { fdrRows: [], gwLabels: [] };
    }
    return buildFDRData(standings, fixtures, BOTOLA_TEAMS);
  }, [standings, fixtures]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('fdr.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('common.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (fdrRows.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('fdr.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingWrap}>
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('fdr.noData')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={t('fdr.title')} showBack onBack={() => navigation.goBack()} />

      {/* Legend */}
      <View style={[styles.legend, { borderBottomColor: colors.borderLight }]}>
        <LegendItem color="#10B981" label={t('fdr.veryEasy', { defaultValue: 'Very Easy' })} colors={colors} />
        <LegendItem color="#66BB6A" label={t('fdr.easy')} colors={colors} />
        <LegendItem color="#9E9E9E" label={t('fdr.medium')} colors={colors} />
        <LegendItem color="#EF5350" label={t('fdr.hard')} colors={colors} />
        <LegendItem color="#B71C1C" label={t('fdr.veryHard', { defaultValue: 'Very Hard' })} colors={colors} />
      </View>

      {/* Info */}
      <View style={[styles.infoRow, { backgroundColor: colors.background, borderBottomColor: colors.borderLight }]}>
        <Text style={[styles.infoText, { color: colors.text }]}>
          {t('fdr.infoText', { defaultValue: `Difficulty based on league position. ${BOTOLA_TEAMS.length} teams shown.` })}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          {/* Header Row */}
          <View style={[styles.headerRow, { backgroundColor: colors.primaryDark }]}>
            <View style={[styles.teamCell, { borderRightColor: colors.borderLight }]}>
              <Text style={[styles.headerLabel, { color: colors.textWhite }]}>{t('standings.team')}</Text>
            </View>
            {gwLabels.map((gw) => (
              <View key={gw} style={styles.gwHeaderCell}>
                <Text style={[styles.gwHeaderText, { color: colors.textWhite }]}>{gw}</Text>
              </View>
            ))}
          </View>

          {/* Data Rows */}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rowsContent}>
            {fdrRows.map((row) => (
              <View key={row.team.id} style={[styles.dataRow, { borderBottomColor: colors.borderLight }]}>
                <View style={[styles.teamCell, { borderRightColor: colors.borderLight }]}>
                  <TeamLogo team={row.team} size={22} />
                  <Text style={[styles.teamShort, { color: colors.text }]} numberOfLines={1}>{row.team.shortName}</Text>
                </View>
                {row.fixtures.map((entry, i) => (
                  <DifficultyCell key={i} entry={entry} />
                ))}
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LegendItem({ color, label, colors: themeColors }: { color: string; label: string; colors: any }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendLabel, { color: themeColors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    opacity: 0.6,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: 1,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: borderRadius.full,
  },
  legendLabel: {
    ...typography.labelSmall,
    fontSize: 10,
    textTransform: 'none',
  },
  infoRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
  },
  infoText: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 11,
  },
  headerRow: {
    flexDirection: 'row',
  },
  teamCell: {
    width: 90,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    borderRightWidth: 1,
  },
  headerLabel: {
    ...typography.labelSmall,
    fontSize: 11,
    textTransform: 'none',
  },
  gwHeaderCell: {
    width: 52,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.2)',
  },
  gwHeaderText: {
    ...typography.labelSmall,
    fontSize: 10,
    textTransform: 'none',
  },
  teamShort: {
    ...typography.label,
    fontSize: 12,
  },
  dataRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  rowsContent: {
    paddingBottom: spacing.xxl,
  },
});

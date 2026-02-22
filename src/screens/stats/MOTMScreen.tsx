import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, AnimatedListItem, RatingBadge } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { StatsStackParamList } from '../../core/StatsStack';

// ─── Types ──────────────────────────────────────────────────────────────────

type Props = NativeStackScreenProps<StatsStackParamList, 'MOTM'>;

interface PlayerRatingRow {
  id: string;
  player_id: number;
  fixture_id: number;
  player_name: string | null;
  team_id: number | null;
  team_name: string | null;
  position: string | null;
  rating: number;
  season_id: number;
  created_at: string;
}

interface FixtureInfo {
  fixture_id: number;
  home_team: string;
  away_team: string;
  home_score: number;
  away_score: number;
  round: number;
}

interface MOTMAward {
  id: string;
  playerName: string;
  teamName: string;
  rating: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  fixtureId: number;
}

interface GameweekGroup {
  gameweek: number;
  awards: MOTMAward[];
}

// ─── Data Fetching ──────────────────────────────────────────────────────────

/**
 * Fetch all player ratings from Supabase, grouped by fixture.
 * For each fixture, find the highest-rated player (MOTM).
 * Then enrich with fixture data to get match context.
 */
async function fetchMOTMData(): Promise<GameweekGroup[]> {
  // Step 1: Get all ratings for the current season, ordered by fixture and rating
  const { data: ratings, error: ratingsError } = await supabase
    .from('player_ratings')
    .select('*')
    .eq('season_id', BOTOLA_SEASON_ID)
    .order('rating', { ascending: false });

  if (ratingsError || !ratings || ratings.length === 0) {
    return [];
  }

  // Step 2: Find the highest-rated player per fixture (MOTM)
  const motmByFixture = new Map<number, PlayerRatingRow>();
  for (const row of ratings as PlayerRatingRow[]) {
    if (!motmByFixture.has(row.fixture_id)) {
      motmByFixture.set(row.fixture_id, row);
    }
    // Already ordered desc by rating, so first occurrence per fixture is the highest
  }

  const fixtureIds = Array.from(motmByFixture.keys());
  if (fixtureIds.length === 0) return [];

  // Step 3: Fetch fixture data for match context (home/away teams, scores, round)
  // We query our cached fixtures from Supabase if available, otherwise use the ratings' own data
  const { data: fixtures, error: fixturesError } = await supabase
    .from('cached_fixtures')
    .select('fixture_id, home_team, away_team, home_score, away_score, round')
    .in('fixture_id', fixtureIds);

  // Build a fixture lookup map
  const fixtureMap = new Map<number, FixtureInfo>();
  if (!fixturesError && fixtures) {
    for (const f of fixtures as FixtureInfo[]) {
      fixtureMap.set(f.fixture_id, f);
    }
  }

  // Step 4: Build MOTM awards with match context
  const awards: MOTMAward[] = [];
  for (const [fixtureId, player] of motmByFixture) {
    const fixture = fixtureMap.get(fixtureId);
    awards.push({
      id: player.id,
      playerName: player.player_name || 'Unknown Player',
      teamName: player.team_name || 'Unknown Team',
      rating: player.rating,
      homeTeam: fixture?.home_team || player.team_name || '?',
      awayTeam: fixture?.away_team || '?',
      homeScore: fixture?.home_score ?? 0,
      awayScore: fixture?.away_score ?? 0,
      fixtureId,
    });
  }

  // Step 5: Group by gameweek (round)
  // If we have fixture round data, group by it. Otherwise, group by created_at date.
  const roundMap = new Map<number, MOTMAward[]>();
  for (const award of awards) {
    const fixture = fixtureMap.get(award.fixtureId);
    const round = fixture?.round || 0;
    const existing = roundMap.get(round) || [];
    existing.push(award);
    roundMap.set(round, existing);
  }

  // Convert to sorted array of groups (most recent first)
  const groups: GameweekGroup[] = Array.from(roundMap.entries())
    .map(([gameweek, gwAwards]) => ({ gameweek, awards: gwAwards }))
    .sort((a, b) => b.gameweek - a.gameweek);

  return groups;
}

// ─── Component ──────────────────────────────────────────────────────────────

export function MOTMScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gameweekGroups, setGameweekGroups] = useState<GameweekGroup[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchMOTMData();
      setGameweekGroups(data);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load data';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  // ─── Loading State ──────────────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header
          title={t('stats.manOfTheMatch')}
          subtitle={t('stats.motmSubtitle')}
          showBack
          onBack={() => navigation.goBack()}
        />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>
            {t('stats.loadingMotm')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ─── Error State ────────────────────────────────────────────────────────

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header
          title={t('stats.manOfTheMatch')}
          subtitle={t('stats.motmSubtitle')}
          showBack
          onBack={() => navigation.goBack()}
        />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ─── Empty State ────────────────────────────────────────────────────────

  if (gameweekGroups.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header
          title={t('stats.manOfTheMatch')}
          subtitle={t('stats.motmSubtitle')}
          showBack
          onBack={() => navigation.goBack()}
        />
        <ScrollView
          contentContainerStyle={styles.emptyScrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primaryAccent} />
          }
        >
          <View style={styles.emptyContainer}>
            <View style={[styles.iconWrap, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Ionicons name="star-outline" size={48} color={colors.primaryAccent} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.primaryDark }]}>
              {t('stats.manOfTheMatch')}
            </Text>
            <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>
              {t('stats.noMotmData')}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── Main Content ───────────────────────────────────────────────────────

  const latestGroup = gameweekGroups[0];
  const pastGroups = gameweekGroups.slice(1);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        title={t('stats.manOfTheMatch')}
        subtitle={t('stats.motmSubtitle')}
        showBack
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primaryAccent} />
        }
      >
        {/* Latest Gameweek Section */}
        <View style={styles.sectionHeader}>
          <Ionicons name="trophy" size={18} color={colors.warning} />
          <Text style={[styles.sectionTitle, { color: colors.primaryDark }]}>
            {t('stats.latestGameweek')}
          </Text>
          {latestGroup.gameweek > 0 && (
            <View style={[styles.gameweekPill, { backgroundColor: colors.primaryAccent }]}>
              <Text style={[styles.gameweekPillText, { color: colors.textWhite }]}>
                {t('stats.matchweek', { week: latestGroup.gameweek })}
              </Text>
            </View>
          )}
        </View>

        {latestGroup.awards.map((award, index) => (
          <AnimatedListItem key={award.id} index={index}>
            <MOTMCard award={award} colors={colors} t={t} isLatest />
          </AnimatedListItem>
        ))}

        {/* Past Gameweeks Section */}
        {pastGroups.length > 0 && (
          <>
            <View style={[styles.sectionHeader, styles.pastSectionHeader]}>
              <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
              <Text style={[styles.sectionTitle, { color: colors.primaryDark }]}>
                {t('stats.pastGameweeks')}
              </Text>
            </View>

            {pastGroups.map((group) => (
              <View key={`gw-${group.gameweek}`} style={styles.pastGameweekBlock}>
                {group.gameweek > 0 && (
                  <View style={styles.gameweekLabelRow}>
                    <View style={[styles.gameweekDot, { backgroundColor: colors.primaryAccent }]} />
                    <Text style={[styles.gameweekLabel, { color: colors.textSecondary }]}>
                      {t('stats.matchweek', { week: group.gameweek })}
                    </Text>
                  </View>
                )}
                {group.awards.map((award, index) => (
                  <AnimatedListItem key={award.id} index={index + latestGroup.awards.length}>
                    <MOTMCard award={award} colors={colors} t={t} isLatest={false} />
                  </AnimatedListItem>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── MOTM Card Sub-Component ────────────────────────────────────────────────

interface MOTMCardProps {
  award: MOTMAward;
  colors: ReturnType<typeof useAppTheme>['colors'];
  t: ReturnType<typeof useTranslation>['t'];
  isLatest: boolean;
}

function MOTMCard({ award, colors, t, isLatest }: MOTMCardProps) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isLatest ? colors.warning : colors.borderLight,
          borderWidth: isLatest ? 1.5 : 1,
        },
      ]}
    >
      {/* Top: Star icon + Player name + Rating badge */}
      <View style={styles.cardTopRow}>
        <View style={styles.playerInfo}>
          <View style={[styles.starBadge, { backgroundColor: colors.warning + '20' }]}>
            <Ionicons name="star" size={16} color={colors.warning} />
          </View>
          <View style={styles.playerText}>
            <Text style={[styles.playerName, { color: colors.text }]} numberOfLines={1}>
              {award.playerName}
            </Text>
            <Text style={[styles.teamName, { color: colors.textSecondary }]} numberOfLines={1}>
              {award.teamName}
            </Text>
          </View>
        </View>
        <RatingBadge rating={award.rating} size="lg" />
      </View>

      {/* Bottom: Match context */}
      <View style={[styles.matchContext, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
        <Text style={[styles.matchTeam, { color: colors.text }]} numberOfLines={1}>
          {award.homeTeam}
        </Text>
        <View style={[styles.scorePill, { backgroundColor: colors.scoreBadge }]}>
          <Text style={[styles.scoreText, { color: colors.textWhite }]}>
            {award.homeScore} - {award.awayScore}
          </Text>
        </View>
        <Text style={[styles.matchTeam, { color: colors.text }]} numberOfLines={1}>
          {award.awayTeam}
        </Text>
      </View>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: spacing.md,
  },
  errorText: {
    ...typography.body,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  emptyScrollContent: {
    flexGrow: 1,
  },

  // ─── Empty State ────────────────────────────────────────────────────
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 2,
  },
  emptyTitle: {
    ...typography.headlineSmall,
    marginBottom: spacing.sm,
  },
  emptyMessage: {
    ...typography.bodySmall,
    opacity: 0.6,
    textAlign: 'center',
    lineHeight: 20,
  },

  // ─── Section Headers ────────────────────────────────────────────────
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  pastSectionHeader: {
    paddingTop: spacing.xl,
    marginTop: spacing.sm,
  },
  sectionTitle: {
    ...typography.label,
    fontSize: 15,
    flex: 1,
  },
  gameweekPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  gameweekPillText: {
    ...typography.labelSmall,
    fontSize: 10,
  },

  // ─── Past Gameweek Blocks ───────────────────────────────────────────
  pastGameweekBlock: {
    marginBottom: spacing.sm,
  },
  gameweekLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  gameweekDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  gameweekLabel: {
    ...typography.labelSmall,
    fontSize: 11,
  },

  // ─── MOTM Card ──────────────────────────────────────────────────────
  card: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  playerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
    gap: spacing.sm,
  },
  starBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerText: {
    flex: 1,
  },
  playerName: {
    ...typography.label,
    fontSize: 15,
  },
  teamName: {
    ...typography.bodySmall,
    fontSize: 12,
    marginTop: 1,
  },

  // ─── Match Context Bar ──────────────────────────────────────────────
  matchContext: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  matchTeam: {
    ...typography.bodySmall,
    fontSize: 12,
    fontWeight: '600' as const,
    flex: 1,
    textAlign: 'center',
  },
  scorePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    minWidth: 48,
    alignItems: 'center',
  },
  scoreText: {
    ...typography.score,
    fontSize: 13,
  },
});

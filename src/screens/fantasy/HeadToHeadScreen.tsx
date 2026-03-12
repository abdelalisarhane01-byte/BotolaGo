import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { BarChart } from '../../components/fantasy/BarChart';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import {
  getUserFantasyProfile,
  getAllGameweekHistory,
  type UserFantasyProfile,
  type GameweekHistoryRow,
} from '../../services/fantasyService';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'HeadToHead'>;

/* ── Helpers ── */

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

const POSITION_ORDER = ['GKP', 'DEF', 'MID', 'FWD'] as const;

function positionLabel(pos: string): string {
  switch (pos) {
    case 'GKP': return 'Goalkeepers';
    case 'DEF': return 'Defenders';
    case 'MID': return 'Midfielders';
    case 'FWD': return 'Forwards';
    default: return pos;
  }
}

/* ── ComparisonRow ── */

function ComparisonRow({
  label,
  leftValue,
  rightValue,
  colors,
}: {
  label: string;
  leftValue: string | number;
  rightValue: string | number;
  colors: any;
}) {
  const leftNum = typeof leftValue === 'number' ? leftValue : parseFloat(leftValue as string) || 0;
  const rightNum = typeof rightValue === 'number' ? rightValue : parseFloat(rightValue as string) || 0;
  const leftWins = leftNum > rightNum;
  const rightWins = rightNum > leftNum;

  return (
    <View style={[compStyles.row, { borderBottomColor: colors.border }]}>
      <Text
        style={[
          compStyles.value,
          { color: leftWins ? colors.primary : colors.text },
          leftWins && compStyles.valueBold,
        ]}
      >
        {leftValue}
      </Text>
      <Text style={[compStyles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text
        style={[
          compStyles.value,
          { color: rightWins ? colors.primary : colors.text },
          rightWins && compStyles.valueBold,
        ]}
      >
        {rightValue}
      </Text>
    </View>
  );
}

const compStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.smd,
    borderBottomWidth: 1,
  },
  label: {
    ...typography.labelSmall,
    textTransform: 'none',
    flex: 1,
    textAlign: 'center',
  },
  value: {
    ...typography.score,
    width: 80,
    textAlign: 'center',
  },
  valueBold: {
    fontFamily: fontFamily.displayExtraBold,
  },
});

/* ── Screen ── */

export function HeadToHeadScreen({ navigation, route }: Props) {
  const { opponentId } = route.params;
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { players: allPlayers, loading: playersLoading, refresh: refreshPlayers } = useFantasyPlayers();

  const [myProfile, setMyProfile] = useState<UserFantasyProfile | null>(null);
  const [opponentProfile, setOpponentProfile] = useState<UserFantasyProfile | null>(null);
  const [myHistory, setMyHistory] = useState<GameweekHistoryRow[]>([]);
  const [opponentHistory, setOpponentHistory] = useState<GameweekHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  /* ── Data Loading ── */

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setError(false);
      const [myP, oppP, myH, oppH] = await Promise.all([
        getUserFantasyProfile(user.id),
        getUserFantasyProfile(opponentId),
        getAllGameweekHistory(user.id),
        getAllGameweekHistory(opponentId),
      ]);
      setMyProfile(myP);
      setOpponentProfile(oppP);
      setMyHistory(myH);
      setOpponentHistory(oppH);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user, opponentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadData(), refreshPlayers()]);
    setRefreshing(false);
  }, [loadData, refreshPlayers]);

  /* ── Player map ── */

  const playerMap = useMemo(() => {
    const map = new Map<number, { name: string; position: string; gwPoints: number }>();
    allPlayers.forEach((p) => {
      map.set(Number(p.id), {
        name: p.lastName || p.firstName || `Player ${p.id}`,
        position: p.position,
        gwPoints: p.gwPoints || 0,
      });
    });
    return map;
  }, [allPlayers]);

  /* ── Position-by-position breakdown ── */

  const positionBreakdown = useMemo(() => {
    if (!myProfile || !opponentProfile) return [];

    return POSITION_ORDER.map((pos) => {
      const myPlayers = (myProfile.playerIds || [])
        .map((id) => playerMap.get(id))
        .filter((p) => p && p.position === pos) as { name: string; position: string; gwPoints: number }[];

      const oppPlayers = (opponentProfile.playerIds || [])
        .map((id) => playerMap.get(id))
        .filter((p) => p && p.position === pos) as { name: string; position: string; gwPoints: number }[];

      const maxLen = Math.max(myPlayers.length, oppPlayers.length);
      const pairs = [];
      for (let i = 0; i < maxLen; i++) {
        pairs.push({
          left: myPlayers[i] || null,
          right: oppPlayers[i] || null,
        });
      }

      return { position: pos, label: positionLabel(pos), pairs };
    });
  }, [myProfile, opponentProfile, playerMap]);

  /* ── GW chart data ── */

  const chartData = useMemo(() => {
    const gwMap = new Map<number, { my: number; opp: number }>();
    myHistory.forEach((h) => {
      const entry = gwMap.get(h.gameweek) || { my: 0, opp: 0 };
      entry.my = h.points;
      gwMap.set(h.gameweek, entry);
    });
    opponentHistory.forEach((h) => {
      const entry = gwMap.get(h.gameweek) || { my: 0, opp: 0 };
      entry.opp = h.points;
      gwMap.set(h.gameweek, entry);
    });
    const sorted = Array.from(gwMap.entries()).sort((a, b) => a[0] - b[0]);
    const bars: { label: string; value: number; color?: string }[] = [];
    sorted.forEach(([gw, vals]) => {
      bars.push({ label: `GW${gw}`, value: vals.my, color: colors.primary });
      bars.push({ label: '', value: vals.opp, color: colors.error });
    });
    return bars;
  }, [myHistory, opponentHistory, colors.primary, colors.error]);

  /* ── Winner logic ── */

  const myWins = (myProfile?.totalPoints || 0) > (opponentProfile?.totalPoints || 0);
  const oppWins = (opponentProfile?.totalPoints || 0) > (myProfile?.totalPoints || 0);

  /* ── Header ── */

  const renderHeader = () => (
    <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <Pressable
        onPress={() => navigation.goBack()}
        style={styles.headerSide}
        accessibilityLabel={t('common.back')}
      >
        <Ionicons name="chevron-back" size={24} color={colors.text} />
      </Pressable>
      <Text style={[styles.headerTitle, { color: colors.text }]}>Head to Head</Text>
      <View style={styles.headerSide} />
    </View>
  );

  /* ── Loading ── */

  if (loading || playersLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {renderHeader()}
        <View style={styles.skeletonBody}>
          <View style={styles.userCardsRow}>
            <SkeletonLoader width="45%" height={120} radius={borderRadius.lg} />
            <SkeletonLoader width="45%" height={120} radius={borderRadius.lg} />
          </View>
          <SkeletonLoader width="100%" height={200} radius={borderRadius.lg} style={{ marginTop: spacing.lg }} />
          <SkeletonLoader width="100%" height={160} radius={borderRadius.lg} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  /* ── Error ── */

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {renderHeader()}
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>{t('common.error')}</Text>
          <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
            Failed to load head-to-head data.
          </Text>
          <Pressable
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              setLoading(true);
              loadData();
            }}
            accessibilityLabel={t('common.retry')}
          >
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  /* ── Empty ── */

  if (!myProfile || !opponentProfile) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {renderHeader()}
        <View style={styles.errorContainer}>
          <Ionicons name="people-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>No Data</Text>
          <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
            One or both profiles could not be found.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  /* ── Main ── */

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {renderHeader()}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* ── User Cards ── */}
        <View style={styles.userCardsRow}>
          {/* Left — Current User */}
          <View
            style={[
              styles.userCard,
              { backgroundColor: colors.card, borderColor: myWins ? colors.primary : colors.border },
              myWins && styles.winnerCard,
            ]}
          >
            <View style={[styles.avatarCircle, { backgroundColor: colors.primary + '20' }]}>
              <Text style={[styles.avatarInitials, { color: colors.primary }]}>
                {getInitials(myProfile.username)}
              </Text>
            </View>
            <Text style={[styles.userTeamName, { color: colors.text }]} numberOfLines={1}>
              {myProfile.teamName}
            </Text>
            <Text style={[styles.userPoints, { color: colors.primary }]}>
              {myProfile.totalPoints} pts
            </Text>
          </View>

          {/* VS */}
          <View style={styles.vsContainer}>
            <Text style={[styles.vsText, { color: colors.textSecondary }]}>VS</Text>
          </View>

          {/* Right — Opponent */}
          <View
            style={[
              styles.userCard,
              { backgroundColor: colors.card, borderColor: oppWins ? colors.primary : colors.border },
              oppWins && styles.winnerCard,
            ]}
          >
            <View style={[styles.avatarCircle, { backgroundColor: colors.error + '20' }]}>
              <Text style={[styles.avatarInitials, { color: colors.error }]}>
                {getInitials(opponentProfile.username)}
              </Text>
            </View>
            <Text style={[styles.userTeamName, { color: colors.text }]} numberOfLines={1}>
              {opponentProfile.teamName}
            </Text>
            <Text style={[styles.userPoints, { color: colors.error }]}>
              {opponentProfile.totalPoints} pts
            </Text>
          </View>
        </View>

        {/* ── Overall Comparison ── */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Overall Comparison</Text>
          <ComparisonRow
            label="Total Points"
            leftValue={myProfile.totalPoints}
            rightValue={opponentProfile.totalPoints}
            colors={colors}
          />
          <ComparisonRow
            label="GW Points"
            leftValue={myProfile.gwPoints}
            rightValue={opponentProfile.gwPoints}
            colors={colors}
          />
          <ComparisonRow
            label="Team Value"
            leftValue={`${(100 - myProfile.bank).toFixed(1)}M`}
            rightValue={`${(100 - opponentProfile.bank).toFixed(1)}M`}
            colors={colors}
          />
          <ComparisonRow
            label="Overall Rank"
            leftValue={myProfile.overallRank ?? '-'}
            rightValue={opponentProfile.overallRank ?? '-'}
            colors={colors}
          />
        </View>

        {/* ── Position-by-Position Breakdown ── */}
        {positionBreakdown.map((section) => (
          <View
            key={section.position}
            style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.label}</Text>
            {section.pairs.length === 0 ? (
              <Text style={[styles.emptyPosText, { color: colors.textSecondary }]}>
                No players in this position
              </Text>
            ) : (
              section.pairs.map((pair, idx) => (
                <View
                  key={idx}
                  style={[styles.playerPairRow, { borderBottomColor: colors.border }]}
                >
                  {/* Left player */}
                  <View style={styles.playerPairSide}>
                    {pair.left ? (
                      <>
                        <Text style={[styles.playerName, { color: colors.text }]} numberOfLines={1}>
                          {pair.left.name}
                        </Text>
                        <Text style={[styles.playerPts, { color: colors.primary }]}>
                          {pair.left.gwPoints}
                        </Text>
                      </>
                    ) : (
                      <Text style={[styles.playerName, { color: colors.textSecondary }]}>-</Text>
                    )}
                  </View>

                  {/* Divider */}
                  <View style={[styles.pairDivider, { backgroundColor: colors.border }]} />

                  {/* Right player */}
                  <View style={[styles.playerPairSide, styles.playerPairRight]}>
                    {pair.right ? (
                      <>
                        <Text style={[styles.playerPts, { color: colors.error }]}>
                          {pair.right.gwPoints}
                        </Text>
                        <Text style={[styles.playerName, { color: colors.text }]} numberOfLines={1}>
                          {pair.right.name}
                        </Text>
                      </>
                    ) : (
                      <Text style={[styles.playerName, { color: colors.textSecondary }]}>-</Text>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        ))}

        {/* ── GW Points Chart ── */}
        {chartData.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Gameweek Points</Text>
            <View style={styles.chartLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.legendText, { color: colors.textSecondary }]}>You</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.error }]} />
                <Text style={[styles.legendText, { color: colors.textSecondary }]}>Opponent</Text>
              </View>
            </View>
            <BarChart data={chartData} height={180} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ── Styles ── */

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  headerSide: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.body,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },

  /* Skeleton */
  skeletonBody: {
    padding: spacing.md,
  },

  /* Error / Empty */
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  errorTitle: {
    ...typography.score,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  errorMessage: {
    ...typography.bodySmall,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  retryBtnText: {
    ...typography.label,
    color: '#fff',
  },

  /* Scroll */
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },

  /* User Cards */
  userCardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  userCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  winnerCard: {
    borderWidth: 2,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...typography.score,
    fontWeight: '800',
  },
  userTeamName: {
    ...typography.label,
    textAlign: 'center',
  },
  userPoints: {
    ...typography.headlineSmall,
  },
  vsContainer: {
    position: 'absolute',
    left: '50%',
    marginLeft: -16,
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  vsText: {
    ...typography.labelSmall,
    fontWeight: '800',
  },

  /* Section card */
  section: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
  },
  sectionTitle: {
    ...typography.score,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },

  /* Player pairs */
  playerPairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  playerPairSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  playerPairRight: {
    justifyContent: 'flex-end',
  },
  playerName: {
    ...typography.bodySmall,
    flex: 1,
  },
  playerPts: {
    ...typography.label,
    fontWeight: '700',
    minWidth: 28,
    textAlign: 'center',
  },
  pairDivider: {
    width: 1,
    height: 24,
    marginHorizontal: spacing.sm,
  },
  emptyPosText: {
    ...typography.bodySmall,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },

  /* Chart */
  chartLegend: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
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
  legendText: {
    ...typography.caption,
  },
});

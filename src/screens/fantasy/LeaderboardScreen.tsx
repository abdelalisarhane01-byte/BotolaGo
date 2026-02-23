import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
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
import { Header } from '../../components/common';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Leaderboard'>;
type TabType = 'overall' | 'gameweek';

interface LeaderboardEntry {
  id: string;
  rank: number;
  team_name: string;
  manager_name: string;
  total_points: number;
  gw_points: number;
  user_id: string;
  overall_rank: number | null;
  previous_rank: number | null;
}

export function LeaderboardScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('overall');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [userEntry, setUserEntry] = useState<LeaderboardEntry | null>(null);

  const loadLeaderboard = useCallback(async () => {
    try {
      const orderCol = activeTab === 'overall' ? 'total_points' : 'gw_points';

      const { data, error } = await supabase
        .from('fantasy_teams')
        .select('id, user_id, team_name, manager_name, total_points, gw_points, overall_rank, previous_rank')
        .eq('season_id', BOTOLA_SEASON_ID)
        .order(orderCol, { ascending: false })
        .limit(50);

      if (error) throw error;

      const ranked: LeaderboardEntry[] = (data || []).map((entry, i) => ({
        id: entry.id,
        rank: i + 1,
        team_name: entry.team_name || t('leagues.unnamed'),
        manager_name: entry.manager_name || t('leagues.anonymous'),
        total_points: entry.total_points || 0,
        gw_points: entry.gw_points || 0,
        user_id: entry.user_id,
        overall_rank: entry.overall_rank,
        previous_rank: (entry as any).previous_rank ?? null,
      }));

      setEntries(ranked);

      // Find current user
      const me = ranked.find((e) => e.user_id === user?.id);
      if (me) {
        setUserEntry(me);
      } else if (user) {
        // User not in top 50, fetch separately
        const { data: myData } = await supabase
          .from('fantasy_teams')
          .select('id, user_id, team_name, manager_name, total_points, gw_points, overall_rank, previous_rank')
          .eq('user_id', user.id)
          .eq('season_id', BOTOLA_SEASON_ID)
          .single();
        if (myData) {
          setUserEntry({
            id: myData.id,
            rank: myData.overall_rank || 999,
            team_name: myData.team_name || t('leagues.unnamed'),
            manager_name: myData.manager_name || t('leagues.anonymous'),
            total_points: myData.total_points || 0,
            gw_points: myData.gw_points || 0,
            user_id: myData.user_id,
            overall_rank: myData.overall_rank,
            previous_rank: (myData as any).previous_rank ?? null,
          });
        } else {
          setUserEntry(null);
        }
      }
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, activeTab, t]);

  useEffect(() => {
    setLoading(true);
    loadLeaderboard();
  }, [loadLeaderboard]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadLeaderboard();
  }, [loadLeaderboard]);

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  // Check if user is in top 50
  const userInList = entries.some((e) => e.user_id === user?.id);

  function getMovementArrow(entry: LeaderboardEntry) {
    const prev = entry.previous_rank ?? entry.overall_rank;
    if (!prev) return { icon: 'remove' as const, color: '#9E9E9E' };
    const current = entry.rank;
    if (current < prev) return { icon: 'arrow-up' as const, color: '#4CAF50' };
    if (current > prev) return { icon: 'arrow-down' as const, color: '#F44336' };
    return { icon: 'remove' as const, color: '#9E9E9E' };
  }

  function renderRow(entry: LeaderboardEntry) {
    const isUser = entry.user_id === user?.id;
    const movement = getMovementArrow(entry);
    const pts = activeTab === 'overall' ? entry.total_points : entry.gw_points;

    return (
      <View
        key={entry.id}
        style={[
          styles.row,
          { borderBottomColor: colors.borderLight },
          isUser && { backgroundColor: colors.primaryAccent + '15' },
        ]}
      >
        <Text style={[styles.rankNum, { color: colors.text }]}>{entry.rank}</Text>
        <Ionicons name={movement.icon} size={14} color={movement.color} />
        <View style={styles.rowInfo}>
          <Text style={[styles.rowTeam, { color: colors.text }]} numberOfLines={1}>
            {entry.team_name}
          </Text>
          <Text style={[styles.rowManager, { color: colors.textSecondary || colors.text }]} numberOfLines={1}>
            {entry.manager_name}
          </Text>
        </View>
        <Text style={[styles.rowGwPts, { color: colors.text }]}>{entry.gw_points}</Text>
        <Text style={[styles.rowTotalPts, { color: colors.text }]}>{entry.total_points}</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('fantasy.standings')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="80%" height={100} radius={borderRadius.md} />
          <SkeletonLoader width="90%" height={40} radius={borderRadius.sm} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="90%" height={40} radius={borderRadius.sm} style={{ marginTop: spacing.xs }} />
          <SkeletonLoader width="90%" height={40} radius={borderRadius.sm} style={{ marginTop: spacing.xs }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('fantasy.standings')} showBack onBack={() => navigation.goBack()} />

      {/* Tabs: Overall | Gameweek */}
      <View style={[styles.tabBar, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overall' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 }]}
          onPress={() => setActiveTab('overall')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'overall' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leaderboard.overall')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'gameweek' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 }]}
          onPress={() => setActiveTab('gameweek')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'gameweek' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leaderboard.gameweek')}
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={rest}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
        ListHeaderComponent={
          <>
            {/* Podium (top 3) */}
            {top3.length >= 3 && (
              <View style={styles.podium}>
                {/* 2nd place (left) */}
                <View style={[styles.podiumSlot, styles.podiumSecond]}>
                  <View style={[styles.podiumMedal, { backgroundColor: '#C0C0C0' }]}>
                    <Text style={styles.podiumMedalText}>2</Text>
                  </View>
                  <Text style={[styles.podiumName, { color: colors.text }]} numberOfLines={1}>
                    {top3[1].team_name}
                  </Text>
                  <Text style={[styles.podiumPts, { color: colors.textSecondary || colors.text }]}>
                    {activeTab === 'overall' ? top3[1].total_points : top3[1].gw_points} {t('common.pts')}
                  </Text>
                </View>

                {/* 1st place (center, tallest) */}
                <View style={[styles.podiumSlot, styles.podiumFirst]}>
                  <Ionicons name="trophy" size={24} color="#FFD700" />
                  <View style={[styles.podiumMedal, { backgroundColor: '#FFD700' }]}>
                    <Text style={styles.podiumMedalText}>1</Text>
                  </View>
                  <Text style={[styles.podiumName, { color: colors.text }]} numberOfLines={1}>
                    {top3[0].team_name}
                  </Text>
                  <Text style={[styles.podiumPts, { color: colors.textSecondary || colors.text }]}>
                    {activeTab === 'overall' ? top3[0].total_points : top3[0].gw_points} {t('common.pts')}
                  </Text>
                </View>

                {/* 3rd place (right) */}
                <View style={[styles.podiumSlot, styles.podiumThird]}>
                  <View style={[styles.podiumMedal, { backgroundColor: '#CD7F32' }]}>
                    <Text style={styles.podiumMedalText}>3</Text>
                  </View>
                  <Text style={[styles.podiumName, { color: colors.text }]} numberOfLines={1}>
                    {top3[2].team_name}
                  </Text>
                  <Text style={[styles.podiumPts, { color: colors.textSecondary || colors.text }]}>
                    {activeTab === 'overall' ? top3[2].total_points : top3[2].gw_points} {t('common.pts')}
                  </Text>
                </View>
              </View>
            )}

            {/* Table header */}
            <View style={[styles.tableHeader, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.thText, { width: 32, color: colors.text }]}>#</Text>
              <Text style={[styles.thText, { width: 20, color: colors.text }]}></Text>
              <Text style={[styles.thText, { flex: 1, textAlign: 'left', color: colors.text }]}>
                {t('standings.team')}
              </Text>
              <Text style={[styles.thText, { width: 44, color: colors.text }]}>GW</Text>
              <Text style={[styles.thText, { width: 50, color: colors.text }]}>
                {t('standings.points')}
              </Text>
            </View>
          </>
        }
        renderItem={({ item }) => renderRow(item)}
        ListFooterComponent={
          <>
            {/* Current user row if not in top 50 */}
            {!userInList && userEntry && (
              <>
                <View style={styles.separator}>
                  <Text style={[styles.separatorText, { color: colors.text }]}>...</Text>
                </View>
                {renderRow(userEntry)}
              </>
            )}
          </>
        }
        ListEmptyComponent={
          top3.length === 0 ? (
            <EmptyState
              icon="podium-outline"
              title={t('leagues.noTeams')}
              message={t('leagues.beFirst')}
            />
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: {
    padding: spacing.lg,
    alignItems: 'center',
  },

  /* Tabs */
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: { ...typography.label, fontSize: 14, opacity: 0.5 },

  /* Podium */
  podium: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  podiumSlot: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  podiumFirst: {
    paddingBottom: spacing.md,
  },
  podiumSecond: {
    paddingBottom: 0,
  },
  podiumThird: {
    paddingBottom: 0,
  },
  podiumMedal: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumMedalText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  podiumName: {
    ...typography.label,
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 100,
  },
  podiumPts: {
    ...typography.bodySmall,
    fontSize: 11,
    opacity: 0.6,
  },

  /* Table */
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  thText: {
    ...typography.labelSmall,
    fontSize: 11,
    opacity: 0.5,
    textTransform: 'none',
    textAlign: 'center',
  },

  /* Rows */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.xs,
  },
  rankNum: {
    ...typography.label,
    fontSize: 14,
    width: 28,
    textAlign: 'center',
  },
  rowInfo: {
    flex: 1,
    gap: 1,
  },
  rowTeam: {
    ...typography.label,
    fontSize: 14,
  },
  rowManager: {
    ...typography.bodySmall,
    fontSize: 11,
    opacity: 0.5,
  },
  rowGwPts: {
    ...typography.body,
    fontSize: 14,
    width: 44,
    textAlign: 'center',
  },
  rowTotalPts: {
    ...typography.label,
    fontSize: 15,
    width: 50,
    textAlign: 'center',
  },

  /* Separator */
  separator: {
    paddingVertical: spacing.xs,
    alignItems: 'center',
  },
  separatorText: {
    ...typography.body,
    fontSize: 16,
    opacity: 0.4,
  },
});

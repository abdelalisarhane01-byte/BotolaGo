import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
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
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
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

/* ─── Trophy icon colors for top 3 (identity/data-driven, allowed hardcoded) ─── */
const TROPHY_GOLD = '#EAB308';
const TROPHY_SILVER = '#9CA3AF';
const TROPHY_BRONZE = '#B45309';

export function LeaderboardScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('overall');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [userEntry, setUserEntry] = useState<LeaderboardEntry | null>(null);

  const loadLeaderboard = useCallback(async () => {
    try {
      setError(false);
      const orderCol = activeTab === 'overall' ? 'total_points' : 'gw_points';

      const { data, error: queryErr } = await supabase
        .from('fantasy_teams')
        .select('id, user_id, team_name, manager_name, total_points, gw_points, overall_rank, previous_rank')
        .eq('season_id', BOTOLA_SEASON_ID)
        .order(orderCol, { ascending: false })
        .limit(50);

      if (queryErr) throw queryErr;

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

      const me = ranked.find((e) => e.user_id === user?.id);
      if (me) {
        setUserEntry(me);
      } else if (user) {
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
      setError(true);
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

  const userInList = entries.some((e) => e.user_id === user?.id);

  function getMovement(entry: LeaderboardEntry): { icon: 'arrow-up' | 'arrow-down' | 'remove'; color: string; delta: number } {
    const prev = entry.previous_rank ?? entry.overall_rank;
    if (!prev) return { icon: 'remove', color: colors.textSecondary, delta: 0 };
    const current = entry.rank;
    if (current < prev) return { icon: 'arrow-up', color: colors.success, delta: prev - current };
    if (current > prev) return { icon: 'arrow-down', color: colors.error, delta: current - prev };
    return { icon: 'remove', color: colors.textSecondary, delta: 0 };
  }

  function getRankDisplay(rank: number) {
    if (rank === 1) return { isTrophy: true, color: TROPHY_GOLD };
    if (rank === 2) return { isTrophy: true, color: TROPHY_SILVER };
    if (rank === 3) return { isTrophy: true, color: TROPHY_BRONZE };
    return { isTrophy: false, color: colors.textSecondary };
  }

  const ROW_HEIGHT = 52;

  const renderRow = useCallback(
    ({ item }: { item: LeaderboardEntry }) => {
      const isUser = item.user_id === user?.id;
      const movement = getMovement(item);
      const rankInfo = getRankDisplay(item.rank);

      return (
        <View
          style={[
            styles.row,
            { borderBottomColor: colors.borderLight, backgroundColor: colors.surface },
            isUser && { backgroundColor: colors.primary + '12', borderColor: colors.primary + '30' },
          ]}
        >
          {/* Left primary bar for current user */}
          {isUser && <View style={[styles.userBar, { backgroundColor: colors.primary }]} />}

          {/* Rank */}
          <View style={styles.rankCol}>
            {rankInfo.isTrophy ? (
              <Ionicons name="trophy" size={18} color={rankInfo.color} />
            ) : (
              <Text style={[styles.rankNum, { color: isUser ? colors.primary : colors.textSecondary }]}>
                {item.rank.toLocaleString()}
              </Text>
            )}
          </View>

          {/* Team & Manager */}
          <View style={styles.rowInfo}>
            <Text
              style={[styles.rowTeam, { color: colors.text }, isUser && { fontWeight: '700' }]}
              numberOfLines={1}
            >
              {item.team_name}
            </Text>
            <Text style={[styles.rowManager, { color: colors.textSecondary }]} numberOfLines={1}>
              {isUser ? t('leaderboard.you') : item.manager_name}
            </Text>
          </View>

          {/* GW */}
          <Text style={[styles.rowGwPts, { color: isUser ? colors.text : colors.text }, isUser && { fontWeight: '700' }]}>
            {item.gw_points}
          </Text>

          {/* Total */}
          <Text style={[styles.rowTotalPts, { color: isUser ? colors.primary : colors.text }]}>
            {item.total_points.toLocaleString()}
          </Text>
        </View>
      );
    },
    [colors, user?.id],
  );

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: ROW_HEIGHT,
      offset: ROW_HEIGHT * index,
      index,
    }),
    [],
  );

  /* ─── Loading ─── */
  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('leaderboard.globalLeague')}</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={120} radius={borderRadius.md} />
          <SkeletonLoader width="100%" height={32} radius={4} style={{ marginTop: spacing.md }} />
          {[1, 2, 3, 4, 5].map((i) => (
            <SkeletonLoader key={i} width="100%" height={ROW_HEIGHT} radius={4} style={{ marginTop: spacing.xs }} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  /* ─── Error ─── */
  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('leaderboard.globalLeague')}</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>{t('common.error')}</Text>
          <Pressable
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={onRefresh}
            accessibilityLabel={t('common.retry')}
            accessibilityRole="button"
          >
            <Text style={[styles.retryButtonText, { color: colors.textWhite }]}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const userMovement = userEntry ? getMovement(userEntry) : null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityLabel={t('common.back')}
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('leaderboard.globalLeague')}</Text>
        <View style={styles.backBtn} />
      </View>

      {/* User Status Card */}
      {userEntry && (
        <View style={styles.statusCardWrap}>
          <View style={[styles.statusCard, { backgroundColor: colors.primary + '08', borderColor: colors.primary + '30' }]}>
            <View style={styles.statusTop}>
              <View>
                <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>{t('leagues.yourRank')}</Text>
                <View style={styles.statusRankRow}>
                  <Text style={[styles.statusRankValue, { color: colors.primary }]}>
                    {(userEntry.overall_rank || userEntry.rank).toLocaleString()}
                  </Text>
                  {userMovement && userMovement.delta > 0 && (
                    <View style={[
                      styles.movementPill,
                      { backgroundColor: userMovement.icon === 'arrow-up' ? colors.success + '20' : colors.error + '20' },
                    ]}>
                      <Ionicons name={userMovement.icon} size={12} color={userMovement.color} />
                      <Text style={[styles.movementPillText, { color: userMovement.color }]}>{userMovement.delta}</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={[styles.statusAvatar, { backgroundColor: colors.primary }]}>
                <Text style={styles.statusAvatarText}>
                  {(userEntry.team_name || 'T').substring(0, 2).toUpperCase()}
                </Text>
              </View>
            </View>
            <View style={[styles.statusDivider, { borderTopColor: colors.primary + '15' }]} />
            <View style={styles.statusBottom}>
              <View>
                <Text style={[styles.statusMetaLabel, { color: colors.textSecondary }]}>{t('fantasy.totalPts')}</Text>
                <Text style={[styles.statusMetaValue, { color: colors.text }]}>
                  {userEntry.total_points.toLocaleString()}
                </Text>
              </View>
              <View style={styles.statusMetaRight}>
                <Text style={[styles.statusMetaLabel, { color: colors.textSecondary }]}>{t('fantasy.gwPts')}</Text>
                <Text style={[styles.statusMetaValue, { color: colors.text }]}>{userEntry.gw_points}</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Leaderboard section header */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('fantasy.standings')}</Text>
        <Pressable
          style={styles.searchBtn}
          accessibilityLabel={t('common.search')}
          accessibilityRole="button"
        >
          <Ionicons name="search" size={20} color={colors.primary} />
        </Pressable>
      </View>

      {/* Table Header */}
      <View style={[styles.tableHeader, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <Text style={[styles.thText, styles.thRank, { color: colors.textSecondary }]}>{t('leaderboard.pos')}</Text>
        <Text style={[styles.thText, styles.thTeam, { color: colors.textSecondary }]}>{t('standings.team')}</Text>
        <Text style={[styles.thText, styles.thGW, { color: colors.textSecondary }]}>{t('leaderboard.gw')}</Text>
        <Text style={[styles.thText, styles.thTot, { color: colors.textSecondary }]}>{t('leaderboard.total')}</Text>
      </View>

      {/* Table */}
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={renderRow}
        getItemLayout={getItemLayout}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListFooterComponent={
          <>
            {!userInList && userEntry && (
              <>
                <View style={styles.separator}>
                  <View style={[styles.dot, { backgroundColor: colors.textSecondary }]} />
                  <View style={[styles.dot, { backgroundColor: colors.textSecondary }]} />
                  <View style={[styles.dot, { backgroundColor: colors.textSecondary }]} />
                </View>
                {renderRow({ item: userEntry } as any)}
              </>
            )}
          </>
        }
        ListEmptyComponent={
          <EmptyState
            icon="podium-outline"
            title={t('leagues.noTeams')}
            message={t('leagues.beFirst')}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    textAlign: 'center',
  },

  /* Loading */
  loadingContainer: { padding: spacing.md },

  /* Error */
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorText: { ...typography.body, fontWeight: '600', fontFamily: fontFamily.bodySemiBold },
  retryButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  retryButtonText: { ...typography.label },

  /* User Status Card */
  statusCardWrap: { padding: spacing.md },
  statusCard: {
    borderRadius: borderRadius.md,
    padding: spacing.md + 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  statusTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    ...typography.labelSmall,
    fontWeight: '500',
    fontFamily: fontFamily.bodyMedium,
    letterSpacing: 0.5,
  },
  statusRankRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  statusRankValue: {
    ...typography.headlineLarge,
  },
  movementPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: spacing.xs,
    gap: 2,
  },
  movementPillText: {
    ...typography.labelSmall,
    textTransform: 'none',
  },
  statusAvatar: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusAvatarText: {
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    color: '#FFFFFF',
  },
  statusDivider: {
    borderTopWidth: 1,
    marginVertical: spacing.md,
  },
  statusBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statusMetaRight: {
    alignItems: 'flex-end',
  },
  statusMetaLabel: {
    ...typography.caption,
    marginBottom: 2,
  },
  statusMetaValue: {
    ...typography.score,
    fontFamily: fontFamily.displayBold,
    fontWeight: '700',
  },

  /* Section Header */
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md + 4,
    paddingBottom: spacing.sm + 4,
  },
  sectionTitle: {
    ...typography.score,
    fontFamily: fontFamily.displayBold,
    fontWeight: '700',
  },
  searchBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Table header */
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md + 4,
    borderBottomWidth: 1,
  },
  thText: {
    ...typography.labelSmall,
  },
  thRank: { width: 40, textAlign: 'center' },
  thTeam: { flex: 1, textAlign: 'left' },
  thGW: { width: 40, textAlign: 'center' },
  thTot: { width: 52, textAlign: 'right' },

  /* Rows — 52px */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: spacing.md + 4,
    borderBottomWidth: 1,
    position: 'relative',
  },
  userBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
  },
  rankCol: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: {
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
  },
  rowInfo: {
    flex: 1,
    justifyContent: 'center',
    gap: 1,
  },
  rowTeam: {
    ...typography.label,
  },
  rowManager: {
    ...typography.caption,
    fontSize: 11,
  },
  rowGwPts: {
    width: 40,
    textAlign: 'center',
    ...typography.bodySmall,
    fontWeight: '500',
    fontFamily: fontFamily.bodyMedium,
  },
  rowTotalPts: {
    width: 52,
    textAlign: 'right',
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
  },

  /* Separator */
  separator: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  dot: {
    width: spacing.xs,
    height: spacing.xs,
    borderRadius: 2,
  },
});

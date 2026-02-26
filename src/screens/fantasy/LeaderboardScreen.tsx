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
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Leaderboard'>;
type TabType = 'overall' | 'gameweek';

const PRIMARY = '#0055FF';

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

  const userInList = entries.some((e) => e.user_id === user?.id);

  function getMovement(entry: LeaderboardEntry): { symbol: string; color: string } {
    const prev = entry.previous_rank ?? entry.overall_rank;
    if (!prev) return { symbol: '\u2014', color: '#9E9E9E' };
    const current = entry.rank;
    if (current < prev) return { symbol: '\u25B2', color: '#10B981' };
    if (current > prev) return { symbol: '\u25BC', color: '#EF4444' };
    return { symbol: '\u2014', color: '#9E9E9E' };
  }

  const ROW_HEIGHT = 44;

  const renderRow = useCallback(
    ({ item }: { item: LeaderboardEntry }) => {
      const isUser = item.user_id === user?.id;
      const movement = getMovement(item);

      return (
        <View
          style={[
            styles.row,
            { borderBottomColor: colors.borderLight },
            isUser && { backgroundColor: PRIMARY + '0D' },
          ]}
        >
          <Text style={[styles.rankNum, { color: colors.text }]}>{item.rank}</Text>
          <Text style={[styles.movementText, { color: movement.color }]}>{movement.symbol}</Text>
          <View style={styles.rowInfo}>
            <Text style={[styles.rowTeam, { color: colors.text }]} numberOfLines={1}>
              {item.team_name}
            </Text>
            <Text style={[styles.rowManager, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.manager_name}
            </Text>
          </View>
          <Text style={[styles.rowGwPts, { color: colors.text }]}>{item.gw_points}</Text>
          <Text style={[styles.rowTotalPts, { color: colors.text }]}>{item.total_points}</Text>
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

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { borderBottomColor: colors.borderLight }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('fantasy.standings')}</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={32} radius={4} />
          {[1, 2, 3, 4, 5].map((i) => (
            <SkeletonLoader key={i} width="100%" height={44} radius={4} style={{ marginTop: 4 }} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.headerBar, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('fantasy.standings')}</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Tabs: Overall | Gameweek — 32px */}
      <View style={[styles.tabBar, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overall' && styles.tabActive]}
          onPress={() => setActiveTab('overall')}
        >
          <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'overall' && { color: PRIMARY }]}>
            {t('leaderboard.overall')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'gameweek' && styles.tabActive]}
          onPress={() => setActiveTab('gameweek')}
        >
          <Text style={[styles.tabText, { color: colors.textSecondary }, activeTab === 'gameweek' && { color: PRIMARY }]}>
            {t('leaderboard.gameweek')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Table header — sticky */}
      <View style={[styles.tableHeader, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <Text style={[styles.thText, styles.thRank]}>#</Text>
        <Text style={[styles.thText, styles.thMovement]}></Text>
        <Text style={[styles.thText, styles.thTeam]}>{t('standings.team')}</Text>
        <Text style={[styles.thText, styles.thGW]}>GW</Text>
        <Text style={[styles.thText, styles.thTot]}>{t('standings.points')}</Text>
      </View>

      {/* Dense table */}
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={renderRow}
        getItemLayout={getItemLayout}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} colors={[PRIMARY]} />
        }
        ListFooterComponent={
          <>
            {!userInList && userEntry && (
              <>
                <View style={styles.separator}>
                  <Text style={[styles.separatorText, { color: colors.textSecondary }]}>...</Text>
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
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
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
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  loadingContainer: {
    padding: 12,
  },

  /* Tabs — 32px */
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: PRIMARY,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },

  /* Table header */
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  thText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    color: '#9E9E9E',
  },
  thRank: { width: 28, textAlign: 'center' },
  thMovement: { width: 18 },
  thTeam: { flex: 1, textAlign: 'left' },
  thGW: { width: 40, textAlign: 'center' },
  thTot: { width: 44, textAlign: 'center' },

  /* Rows — 44px */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  rankNum: {
    width: 28,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },
  movementText: {
    width: 18,
    textAlign: 'center',
    fontSize: 8,
  },
  rowInfo: {
    flex: 1,
    gap: 1,
  },
  rowTeam: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowManager: {
    fontSize: 10,
  },
  rowGwPts: {
    width: 40,
    textAlign: 'center',
    fontSize: 12,
  },
  rowTotalPts: {
    width: 44,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Separator */
  separator: {
    paddingVertical: 4,
    alignItems: 'center',
  },
  separatorText: {
    fontSize: 14,
  },
});

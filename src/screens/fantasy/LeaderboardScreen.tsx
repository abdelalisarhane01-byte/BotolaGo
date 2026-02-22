import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Leaderboard'>;

type TabType = 'overall' | 'mini_leagues';

interface LeaderboardEntry {
  id: string;
  rank: number;
  team_name: string;
  manager_name: string;
  total_points: number;
  gw_points: number;
  user_id: string;
}

export function LeaderboardScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('overall');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [selectedGameweek, setSelectedGameweek] = useState<number | null>(null);
  const [maxGameweek, setMaxGameweek] = useState(1);
  const [userRank, setUserRank] = useState<LeaderboardEntry | null>(null);

  const loadLeaderboard = useCallback(async () => {
    try {
      // Query fantasy_teams table, ordered by total_points
      let query = supabase
        .from('fantasy_teams')
        .select('id, user_id, team_name, manager_name, total_points, gw_points, current_gameweek')
        .order('total_points', { ascending: false })
        .limit(100);

      const { data, error } = await query;

      if (error) throw error;

      if (data) {
        // Determine max gameweek
        const maxGw = data.reduce((max, row) => Math.max(max, row.current_gameweek || 1), 1);
        setMaxGameweek(maxGw);

        // Filter by selected gameweek if applicable
        let filtered = data;
        if (selectedGameweek) {
          filtered = data.filter((row) => (row.current_gameweek || 1) >= selectedGameweek);
        }

        const ranked: LeaderboardEntry[] = filtered.map((entry, i) => ({
          id: entry.id,
          rank: i + 1,
          team_name: entry.team_name || t('leagues.unnamed', { defaultValue: 'Unnamed Team' }),
          manager_name: entry.manager_name || t('leagues.anonymous', { defaultValue: 'Anonymous' }),
          total_points: entry.total_points || 0,
          gw_points: entry.gw_points || 0,
          user_id: entry.user_id,
        }));

        setEntries(ranked);

        // Find user's rank
        const userEntry = ranked.find((e) => e.user_id === user?.id);
        setUserRank(userEntry || null);
      }
    } catch (e: any) {
      console.warn('Failed to load leaderboard:', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, selectedGameweek]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadLeaderboard();
  }, [loadLeaderboard]);

  const renderRankIcon = (rank: number) => {
    if (rank === 1) return <Ionicons name="trophy" size={18} color="#FFD700" />;
    if (rank === 2) return <Ionicons name="trophy" size={18} color="#C0C0C0" />;
    if (rank === 3) return <Ionicons name="trophy" size={18} color="#CD7F32" />;
    return <Text style={[styles.rankNumber, { color: colors.text }]}>{rank}</Text>;
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('fantasy.standings')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('common.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('fantasy.standings')} showBack onBack={() => navigation.goBack()} />

      {/* Tabs */}
      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overall' && { borderBottomColor: colors.primaryAccent }]}
          onPress={() => setActiveTab('overall')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'overall' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leagues.overallLeague', { defaultValue: 'Overall' })}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'mini_leagues' && { borderBottomColor: colors.primaryAccent }]}
          onPress={() => setActiveTab('mini_leagues')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'mini_leagues' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leagues.miniLeagues', { defaultValue: 'Mini-Leagues' })}
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'overall' ? (
        <>
          {/* Gameweek Selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.gwSelector, { backgroundColor: colors.surface }]}>
            <TouchableOpacity
              style={[styles.gwChip, { backgroundColor: colors.background, borderColor: colors.borderLight }, !selectedGameweek && { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark }]}
              onPress={() => setSelectedGameweek(null)}
            >
              <Text style={[styles.gwChipText, { color: colors.text }, !selectedGameweek && { color: colors.textWhite }]}>
                {t('players.all', { defaultValue: 'All' })}
              </Text>
            </TouchableOpacity>
            {Array.from({ length: maxGameweek }, (_, i) => i + 1).map((gw) => (
              <TouchableOpacity
                key={gw}
                style={[styles.gwChip, { backgroundColor: colors.background, borderColor: colors.borderLight }, selectedGameweek === gw && { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark }]}
                onPress={() => setSelectedGameweek(gw)}
              >
                <Text style={[styles.gwChipText, { color: colors.text }, selectedGameweek === gw && { color: colors.textWhite }]}>
                  GW{gw}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* User's Rank Card */}
          {userRank && (
            <LinearGradient colors={[colors.primaryDark, colors.primaryAccent]} style={styles.userRankCard}>
              <Text style={styles.userRankLabel}>{t('leagues.yourRank', { defaultValue: 'Your Position' })}</Text>
              <View style={styles.userRankRow}>
                <Text style={[styles.userRankNumber, { color: colors.textWhite }]}>#{userRank.rank}</Text>
                <View style={styles.userRankInfo}>
                  <Text style={[styles.userRankTeam, { color: colors.textWhite }]}>{userRank.team_name}</Text>
                  <Text style={styles.userRankPoints}>{userRank.total_points} {t('common.pts')}</Text>
                </View>
                <View style={styles.userRankGw}>
                  <Text style={styles.userRankGwLabel}>GW</Text>
                  <Text style={[styles.userRankGwValue, { color: colors.textWhite }]}>{userRank.gw_points}</Text>
                </View>
              </View>
            </LinearGradient>
          )}

          {/* Leaderboard Table */}
          <View style={[styles.tableHeader, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.tableHeaderText, { width: 40, color: colors.text }]}>#</Text>
            <Text style={[styles.tableHeaderText, { flex: 1, color: colors.text }]}>{t('standings.team')}</Text>
            <Text style={[styles.tableHeaderText, { width: 50, color: colors.text }]}>GW</Text>
            <Text style={[styles.tableHeaderText, { width: 60, color: colors.text }]}>{t('standings.points', { defaultValue: 'Total' })}</Text>
          </View>

          <FlatList
            data={entries}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
            }
            renderItem={({ item }) => {
              const isUser = item.user_id === user?.id;
              return (
                <View style={[styles.tableRow, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }, isUser && { backgroundColor: colors.primaryAccent + '10' }]}>
                  <View style={styles.rankCell}>
                    {renderRankIcon(item.rank)}
                  </View>
                  <View style={styles.teamInfoCell}>
                    <Text style={[styles.teamName, { color: colors.text }, isUser && { color: colors.primaryAccent }]} numberOfLines={1}>
                      {item.team_name}
                    </Text>
                    <Text style={[styles.managerName, { color: colors.text }]} numberOfLines={1}>
                      {item.manager_name}
                    </Text>
                  </View>
                  <Text style={[styles.gwPointsCell, { color: colors.text }]}>{item.gw_points}</Text>
                  <Text style={[styles.totalPointsCell, { color: colors.text }, isUser && { color: colors.primaryAccent }]}>
                    {item.total_points}
                  </Text>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="podium-outline" size={64} color={colors.border} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('leagues.noTeams', { defaultValue: 'No Teams Yet' })}</Text>
                <Text style={[styles.emptySubtitle, { color: colors.text }]}>
                  {t('leagues.beFirst', { defaultValue: 'Be the first to create a fantasy team and compete!' })}
                </Text>
              </View>
            }
          />
        </>
      ) : (
        /* Mini-Leagues Coming Soon */
        <View style={styles.centerContent}>
          <View style={[styles.comingSoonCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons name="people-circle-outline" size={72} color={colors.primaryAccent} style={{ opacity: 0.6 }} />
            <Text style={[styles.comingSoonTitle, { color: colors.text }]}>{t('leagues.miniLeagues', { defaultValue: 'Mini-Leagues' })}</Text>
            <Text style={[styles.comingSoonText, { color: colors.primaryAccent }]}>{t('common.comingSoon')}</Text>
            <Text style={[styles.comingSoonDescription, { color: colors.text }]}>
              {t('leagues.miniLeaguesDesc', { defaultValue: 'Create private leagues and compete with your friends, family, and colleagues. Invite via code or link.' })}
            </Text>
            <View style={styles.comingSoonFeatures}>
              <FeatureItem icon="link-outline" label={t('leagues.inviteViaCode', { defaultValue: 'Invite via code or link' })} colors={colors} />
              <FeatureItem icon="podium-outline" label={t('leagues.privateStandings', { defaultValue: 'Private league standings' })} colors={colors} />
              <FeatureItem icon="chatbubbles-outline" label={t('leagues.leagueChat', { defaultValue: 'League chat' })} colors={colors} />
              <FeatureItem icon="trophy-outline" label={t('leagues.seasonalPrizes', { defaultValue: 'Seasonal prizes' })} colors={colors} />
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function FeatureItem({ icon, label, colors: themeColors }: { icon: string; label: string; colors: any }) {
  return (
    <View style={styles.featureItem}>
      <Ionicons name={icon as any} size={18} color={themeColors.primaryAccent} />
      <Text style={[styles.featureLabel, { color: themeColors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  loadingText: {
    ...typography.body,
    opacity: 0.6,
    marginTop: spacing.sm,
  },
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
  tabText: {
    ...typography.label,
    opacity: 0.5,
    fontSize: 14,
  },
  gwSelector: {
    flexGrow: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  gwChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
    borderWidth: 1,
  },
  gwChipText: {
    ...typography.label,
    fontSize: 12,
  },
  userRankCard: {
    margin: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  userRankLabel: {
    ...typography.labelSmall,
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'none',
    fontSize: 11,
    marginBottom: spacing.xs,
  },
  userRankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  userRankNumber: {
    ...typography.headlineLarge,
    fontSize: 32,
  },
  userRankInfo: {
    flex: 1,
    gap: 2,
  },
  userRankTeam: {
    ...typography.label,
    fontSize: 16,
  },
  userRankPoints: {
    ...typography.bodySmall,
    color: 'rgba(255,255,255,0.8)',
  },
  userRankGw: {
    alignItems: 'center',
  },
  userRankGwLabel: {
    ...typography.labelSmall,
    color: 'rgba(255,255,255,0.6)',
    textTransform: 'none',
    fontSize: 10,
  },
  userRankGwValue: {
    ...typography.headline,
    fontSize: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  tableHeaderText: {
    ...typography.labelSmall,
    opacity: 0.5,
    textTransform: 'none',
    fontSize: 11,
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  rankCell: {
    width: 40,
    alignItems: 'center',
  },
  rankNumber: {
    ...typography.label,
    fontSize: 14,
  },
  teamInfoCell: {
    flex: 1,
    gap: 1,
    paddingHorizontal: spacing.xs,
  },
  teamName: {
    ...typography.label,
    fontSize: 14,
  },
  managerName: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 11,
  },
  gwPointsCell: {
    ...typography.body,
    width: 50,
    textAlign: 'center',
    fontSize: 14,
  },
  totalPointsCell: {
    ...typography.label,
    width: 60,
    textAlign: 'center',
    fontSize: 15,
  },
  emptyState: {
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.headline,
  },
  emptySubtitle: {
    ...typography.body,
    opacity: 0.5,
    textAlign: 'center',
  },

  // Coming Soon
  comingSoonCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    width: '100%',
    maxWidth: 360,
  },
  comingSoonTitle: {
    ...typography.headline,
    marginTop: spacing.md,
  },
  comingSoonText: {
    ...typography.label,
    fontSize: 14,
    marginTop: spacing.xs,
  },
  comingSoonDescription: {
    ...typography.bodySmall,
    opacity: 0.6,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  comingSoonFeatures: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featureLabel: {
    ...typography.bodySmall,
    fontSize: 14,
  },
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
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

type Props = NativeStackScreenProps<FantasyStackParamList, 'Leagues'>;

type TabType = 'leagues' | 'cups';

interface LeagueEntry {
  id: string;
  name: string;
  code: string | null;
  league_type: string;
  member_count?: number;
}

interface LeaderboardEntry {
  rank: number;
  team_name: string;
  manager_name: string;
  total_points: number;
  user_id: string;
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function LeaguesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('leagues');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Overall leaderboard
  const [overallEntries, setOverallEntries] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<LeaderboardEntry | null>(null);

  // Private leagues
  const [myLeagues, setMyLeagues] = useState<LeagueEntry[]>([]);

  // Create / Join state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [newLeagueName, setNewLeagueName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      // Load overall leaderboard
      const { data: teams } = await supabase
        .from('fantasy_teams')
        .select('user_id, team_name, manager_name, total_points')
        .order('total_points', { ascending: false })
        .limit(100);

      if (teams) {
        const ranked: LeaderboardEntry[] = teams.map((tm, i) => ({
          rank: i + 1,
          team_name: tm.team_name || t('leagues.unnamed', { defaultValue: 'Unnamed Team' }),
          manager_name: tm.manager_name || t('leagues.anonymous', { defaultValue: 'Anonymous' }),
          total_points: tm.total_points || 0,
          user_id: tm.user_id,
        }));
        setOverallEntries(ranked);
        const myEntry = ranked.find((e) => e.user_id === user?.id);
        setUserRank(myEntry || null);
      }

      // Load user's private leagues
      if (user) {
        const { data: memberships } = await supabase
          .from('fantasy_league_members')
          .select('league_id')
          .eq('user_id', user.id);

        if (memberships && memberships.length > 0) {
          const leagueIds = memberships.map((m) => m.league_id);
          const { data: leagues } = await supabase
            .from('fantasy_leagues')
            .select('*')
            .in('id', leagueIds);

          if (leagues) {
            setMyLeagues(
              leagues.map((l) => ({
                id: l.id,
                name: l.name,
                code: l.code,
                league_type: l.league_type,
              })),
            );
          }
        } else {
          setMyLeagues([]);
        }
      }
    } catch (e: any) {
      console.warn('Failed to load leagues data:', e?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const handleCreateLeague = useCallback(async () => {
    if (!user) {
      Alert.alert(t('leagues.signInRequired', { defaultValue: 'Sign In Required' }), t('leagues.signInToCreate', { defaultValue: 'You need to be signed in to create a league.' }));
      return;
    }
    if (!newLeagueName.trim()) {
      Alert.alert(t('leagues.invalidName', { defaultValue: 'Invalid Name' }), t('leagues.enterLeagueName'));
      return;
    }

    setActionLoading(true);
    try {
      const code = generateCode();

      // Get current season (use default from schema)
      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('season_id')
        .eq('user_id', user.id)
        .single();

      const seasonId = teamData?.season_id || 26027;

      const { data: league, error } = await supabase
        .from('fantasy_leagues')
        .insert({
          name: newLeagueName.trim(),
          code,
          league_type: 'private',
          created_by: user.id,
          season_id: seasonId,
        })
        .select()
        .single();

      if (error) throw error;

      // Auto-join the creator
      if (league) {
        await supabase.from('fantasy_league_members').insert({
          league_id: league.id,
          user_id: user.id,
        });
      }

      Alert.alert(
        t('leagues.leagueCreated', { defaultValue: 'League Created!' }),
        `${t('leagues.leagueCreatedMsg', { defaultValue: `Your league "${newLeagueName.trim()}" has been created.` })}\n\n${t('leagues.leagueCode')}: ${code}\n\n${t('leagues.shareCodeMsg', { defaultValue: 'Share this code with friends so they can join.' })}`,
      );

      setNewLeagueName('');
      setShowCreateModal(false);
      loadData();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('leagues.createFailed', { defaultValue: 'Failed to create league.' }));
    } finally {
      setActionLoading(false);
    }
  }, [user, newLeagueName, loadData, t]);

  const handleJoinLeague = useCallback(async () => {
    if (!user) {
      Alert.alert(t('leagues.signInRequired', { defaultValue: 'Sign In Required' }), t('leagues.signInToJoin', { defaultValue: 'You need to be signed in to join a league.' }));
      return;
    }
    if (!joinCode.trim()) {
      Alert.alert(t('leagues.invalidCode', { defaultValue: 'Invalid Code' }), t('leagues.enterLeagueCode'));
      return;
    }

    setActionLoading(true);
    try {
      // Look up league by code
      const { data: league, error: lookupError } = await supabase
        .from('fantasy_leagues')
        .select('*')
        .eq('code', joinCode.trim().toUpperCase())
        .single();

      if (lookupError || !league) {
        Alert.alert(t('leagues.notFound', { defaultValue: 'Not Found' }), t('leagues.notFoundMsg', { defaultValue: 'No league found with that code. Please check and try again.' }));
        return;
      }

      // Check if already a member
      const { data: existing } = await supabase
        .from('fantasy_league_members')
        .select('id')
        .eq('league_id', league.id)
        .eq('user_id', user.id)
        .single();

      if (existing) {
        Alert.alert(t('leagues.alreadyJoined', { defaultValue: 'Already Joined' }), t('leagues.alreadyJoinedMsg', { defaultValue: `You are already a member of "${league.name}".` }));
        return;
      }

      // Join
      const { error: joinError } = await supabase
        .from('fantasy_league_members')
        .insert({
          league_id: league.id,
          user_id: user.id,
        });

      if (joinError) throw joinError;

      Alert.alert(t('leagues.joined', { defaultValue: 'Joined!' }), t('leagues.joinedMsg', { defaultValue: `You have successfully joined "${league.name}".` }));
      setJoinCode('');
      setShowJoinModal(false);
      loadData();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('leagues.joinFailed', { defaultValue: 'Failed to join league.' }));
    } finally {
      setActionLoading(false);
    }
  }, [user, joinCode, loadData, t]);

  const renderRankIcon = (rank: number) => {
    if (rank === 1) return <Ionicons name="trophy" size={16} color="#FFD700" />;
    if (rank === 2) return <Ionicons name="trophy" size={16} color="#C0C0C0" />;
    if (rank === 3) return <Ionicons name="trophy" size={16} color="#CD7F32" />;
    return <Text style={[styles.rankNumber, { color: colors.text }]}>{rank}</Text>;
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('leagues.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('common.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('leagues.title')} showBack onBack={() => navigation.goBack()} />

      {/* Tabs */}
      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'leagues' && { borderBottomColor: colors.primaryAccent }]}
          onPress={() => setActiveTab('leagues')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'leagues' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leagues.title')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'cups' && { borderBottomColor: colors.primaryAccent }]}
          onPress={() => setActiveTab('cups')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'cups' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leagues.cups')}
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'leagues' ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primaryAccent}
              colors={[colors.primaryAccent]}
            />
          }
        >
          {/* User's Rank Card */}
          {userRank && (
            <LinearGradient
              colors={[colors.primaryDark, colors.primaryAccent]}
              style={styles.userRankCard}
            >
              <Text style={styles.userRankLabel}>{t('leagues.yourRank', { defaultValue: 'Your Overall Position' })}</Text>
              <View style={styles.userRankRow}>
                <Text style={[styles.userRankNumber, { color: colors.textWhite }]}>#{userRank.rank}</Text>
                <View style={styles.userRankInfo}>
                  <Text style={[styles.userRankTeam, { color: colors.textWhite }]}>{userRank.team_name}</Text>
                  <Text style={styles.userRankPoints}>{userRank.total_points} {t('common.pts')}</Text>
                </View>
              </View>
            </LinearGradient>
          )}

          {/* Overall League */}
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.overallLeague')}</Text>
          <View style={[styles.leagueCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={[styles.leagueCardHeader, { borderBottomColor: colors.borderLight }]}>
              <Ionicons name="globe-outline" size={20} color={colors.primaryAccent} />
              <Text style={[styles.leagueCardName, { color: colors.text }]}>{t('leagues.overallStandings', { defaultValue: 'Overall Standings' })}</Text>
              <Text style={[styles.leagueCardBadge, { color: colors.primaryAccent, backgroundColor: colors.primaryAccent + '12' }]}>{t('leagues.autoJoined', { defaultValue: 'Auto-joined' })}</Text>
            </View>
            <View style={[styles.tableHeader, { backgroundColor: colors.background, borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.tableHeaderText, { width: 36, color: colors.text }]}>#</Text>
              <Text style={[styles.tableHeaderText, { flex: 1, textAlign: 'left', color: colors.text }]}>{t('standings.team')}</Text>
              <Text style={[styles.tableHeaderText, { width: 56, color: colors.text }]}>{t('standings.points')}</Text>
            </View>
            {overallEntries.slice(0, 10).map((entry) => {
              const isUser = entry.user_id === user?.id;
              return (
                <View
                  key={`${entry.user_id}-${entry.rank}`}
                  style={[styles.tableRow, { borderBottomColor: colors.borderLight }, isUser && { backgroundColor: colors.primaryAccent + '10' }]}
                >
                  <View style={styles.rankCell}>{renderRankIcon(entry.rank)}</View>
                  <View style={styles.teamInfoCell}>
                    <Text
                      style={[styles.teamName, { color: colors.text }, isUser && { color: colors.primaryAccent }]}
                      numberOfLines={1}
                    >
                      {entry.team_name}
                    </Text>
                    <Text style={[styles.managerName, { color: colors.text }]} numberOfLines={1}>
                      {entry.manager_name}
                    </Text>
                  </View>
                  <Text style={[styles.totalPointsCell, { color: colors.text }, isUser && { color: colors.primaryAccent }]}>
                    {entry.total_points}
                  </Text>
                </View>
              );
            })}
            {overallEntries.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="podium-outline" size={40} color={colors.border} />
                <Text style={[styles.emptyText, { color: colors.text }]}>{t('leagues.noTeams', { defaultValue: 'No teams yet' })}</Text>
              </View>
            )}
          </View>

          {/* Club League placeholder */}
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.clubLeague')}</Text>
          <View style={[styles.leagueCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={[styles.leagueCardHeader, { borderBottomColor: colors.borderLight }]}>
              <Ionicons name="shield-outline" size={20} color={colors.primaryAccent} />
              <Text style={[styles.leagueCardName, { color: colors.text }]}>{t('leagues.clubLeague')}</Text>
              <Text style={[styles.leagueCardBadge, { color: colors.primaryAccent, backgroundColor: colors.primaryAccent + '12' }]}>{t('common.comingSoon')}</Text>
            </View>
            <View style={styles.placeholderContent}>
              <Text style={[styles.placeholderText, { color: colors.text }]}>
                {t('leagues.clubLeagueComingSoon')}
              </Text>
            </View>
          </View>

          {/* Private Leagues */}
          {myLeagues.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.myLeagues')}</Text>
              {myLeagues.map((league) => (
                <View key={league.id} style={[styles.leagueCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                  <View style={[styles.leagueCardHeader, { borderBottomColor: colors.borderLight }]}>
                    <Ionicons name="people-outline" size={20} color={colors.primaryAccent} />
                    <Text style={[styles.leagueCardName, { color: colors.text }]}>{league.name}</Text>
                    {league.code && (
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert(t('leagues.leagueCode'), `${t('leagues.shareCode')}: ${league.code}`)
                        }
                      >
                        <Text style={[styles.leagueCodeBadge, { color: colors.primaryDark, backgroundColor: colors.background }]}>{league.code}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </>
          )}

          {/* Create / Join Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.createLeagueBtn, { backgroundColor: colors.primaryAccent }]}
              onPress={() => setShowCreateModal(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.textWhite} />
              <Text style={[styles.actionBtnText, { color: colors.textWhite }]}>{t('leagues.createLeague')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.joinLeagueBtn, { backgroundColor: colors.surface, borderColor: colors.primaryAccent }]}
              onPress={() => setShowJoinModal(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="enter-outline" size={20} color={colors.primaryAccent} />
              <Text style={[styles.joinBtnText, { color: colors.primaryAccent }]}>{t('leagues.joinLeague')}</Text>
            </TouchableOpacity>
          </View>

          {/* Create League Modal-like inline form */}
          {showCreateModal && (
            <View style={[styles.inlineForm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.inlineFormTitle, { color: colors.text }]}>{t('leagues.createLeague')}</Text>
              <TextInput
                style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.borderLight }]}
                placeholder={t('leagues.enterLeagueName')}
                placeholderTextColor={colors.border}
                value={newLeagueName}
                onChangeText={setNewLeagueName}
                maxLength={40}
                autoFocus
              />
              <View style={styles.inlineFormActions}>
                <TouchableOpacity
                  style={[styles.cancelBtn, { backgroundColor: colors.background }]}
                  onPress={() => {
                    setShowCreateModal(false);
                    setNewLeagueName('');
                  }}
                >
                  <Text style={[styles.cancelBtnText, { color: colors.text }]}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmBtn, { backgroundColor: colors.primaryAccent }, actionLoading && styles.btnDisabled]}
                  onPress={handleCreateLeague}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator size="small" color={colors.textWhite} />
                  ) : (
                    <Text style={[styles.confirmBtnText, { color: colors.textWhite }]}>{t('common.create')}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Join League inline form */}
          {showJoinModal && (
            <View style={[styles.inlineForm, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.inlineFormTitle, { color: colors.text }]}>{t('leagues.joinLeague')}</Text>
              <TextInput
                style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.borderLight }]}
                placeholder={t('leagues.enterLeagueCode')}
                placeholderTextColor={colors.border}
                value={joinCode}
                onChangeText={setJoinCode}
                maxLength={6}
                autoCapitalize="characters"
                autoFocus
              />
              <View style={styles.inlineFormActions}>
                <TouchableOpacity
                  style={[styles.cancelBtn, { backgroundColor: colors.background }]}
                  onPress={() => {
                    setShowJoinModal(false);
                    setJoinCode('');
                  }}
                >
                  <Text style={[styles.cancelBtnText, { color: colors.text }]}>{t('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmBtn, { backgroundColor: colors.primaryAccent }, actionLoading && styles.btnDisabled]}
                  onPress={handleJoinLeague}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator size="small" color={colors.textWhite} />
                  ) : (
                    <Text style={[styles.confirmBtnText, { color: colors.textWhite }]}>{t('common.join')}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      ) : (
        /* Cups Tab - Coming Soon */
        <View style={styles.centerContent}>
          <View style={[styles.comingSoonCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons
              name="trophy-outline"
              size={72}
              color={colors.primaryAccent}
              style={{ opacity: 0.6 }}
            />
            <Text style={[styles.comingSoonTitle, { color: colors.text }]}>{t('leagues.cups')}</Text>
            <Text style={[styles.comingSoonLabel, { color: colors.primaryAccent }]}>{t('common.comingSoon')}</Text>
            <Text style={[styles.comingSoonDescription, { color: colors.text }]}>
              {t('leagues.cupsComingSoon')}
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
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

  // Tabs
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

  // User Rank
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

  // Section
  sectionTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: 16,
  },

  // League Card
  leagueCard: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  leagueCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: 1,
  },
  leagueCardName: {
    ...typography.label,
    fontSize: 14,
    flex: 1,
  },
  leagueCardBadge: {
    ...typography.labelSmall,
    fontSize: 10,
    textTransform: 'none',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  leagueCodeBadge: {
    ...typography.label,
    fontSize: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  placeholderContent: {
    padding: spacing.md,
    alignItems: 'center',
  },
  placeholderText: {
    ...typography.bodySmall,
    opacity: 0.5,
    textAlign: 'center',
  },

  // Table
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
    width: 36,
    alignItems: 'center',
  },
  rankNumber: {
    ...typography.label,
    fontSize: 13,
  },
  teamInfoCell: {
    flex: 1,
    gap: 1,
    paddingHorizontal: spacing.xs,
  },
  teamName: {
    ...typography.label,
    fontSize: 13,
  },
  managerName: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 11,
  },
  totalPointsCell: {
    ...typography.label,
    width: 56,
    textAlign: 'center',
    fontSize: 14,
  },

  // Empty state
  emptyState: {
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    opacity: 0.5,
  },

  // Action Buttons
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
  },
  createLeagueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  actionBtnText: {
    ...typography.label,
    fontSize: 14,
  },
  joinLeagueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  joinBtnText: {
    ...typography.label,
    fontSize: 14,
  },

  // Inline Form
  inlineForm: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
  },
  inlineFormTitle: {
    ...typography.headlineSmall,
    fontSize: 16,
    marginBottom: spacing.md,
  },
  input: {
    ...typography.body,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    fontSize: 15,
  },
  inlineFormActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  cancelBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  cancelBtnText: {
    ...typography.label,
    fontSize: 14,
  },
  confirmBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  confirmBtnText: {
    ...typography.label,
    fontSize: 14,
  },
  btnDisabled: {
    opacity: 0.6,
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
  comingSoonLabel: {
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

  bottomSpacer: { height: spacing.xxl },
});

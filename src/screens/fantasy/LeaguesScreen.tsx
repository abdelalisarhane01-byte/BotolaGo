import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
  Share,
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

type Props = NativeStackScreenProps<FantasyStackParamList, 'Leagues'>;
type TabType = 'leagues' | 'cups';

interface LeagueEntry {
  id: string;
  name: string;
  code: string | null;
  league_type: string;
}

interface RankEntry {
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

  // General leagues data
  const [overallRank, setOverallRank] = useState<RankEntry | null>(null);
  const [clubRank, setClubRank] = useState<string | null>(null);

  // Private leagues
  const [privateLeagues, setPrivateLeagues] = useState<LeagueEntry[]>([]);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [newLeagueName, setNewLeagueName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      // Get user's overall rank
      const { data: allTeams } = await supabase
        .from('fantasy_teams')
        .select('user_id, team_name, manager_name, total_points')
        .eq('season_id', BOTOLA_SEASON_ID)
        .order('total_points', { ascending: false })
        .limit(1000);

      if (allTeams) {
        const myIndex = allTeams.findIndex((t) => t.user_id === user.id);
        if (myIndex >= 0) {
          const my = allTeams[myIndex];
          setOverallRank({
            rank: myIndex + 1,
            team_name: my.team_name || t('leagues.unnamed'),
            manager_name: my.manager_name || t('leagues.anonymous'),
            total_points: my.total_points || 0,
            user_id: my.user_id,
          });
        }
      }

      // Private leagues
      const { data: memberships } = await supabase
        .from('fantasy_league_members')
        .select('league_id')
        .eq('user_id', user.id);

      if (memberships && memberships.length > 0) {
        const leagueIds = memberships.map((m: any) => m.league_id);
        const { data: leagues } = await supabase
          .from('fantasy_leagues')
          .select('*')
          .in('id', leagueIds);
        setPrivateLeagues(
          (leagues || []).map((l: any) => ({
            id: l.id,
            name: l.name,
            code: l.code,
            league_type: l.league_type,
          })),
        );
      } else {
        setPrivateLeagues([]);
      }
    } catch {
      // Silent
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
      Alert.alert(t('leagues.signInRequired'), t('leagues.signInToCreate'));
      return;
    }
    const name = newLeagueName.trim();
    if (name.length < 3 || name.length > 30) {
      Alert.alert(t('leagues.invalidName'), t('leagues.enterLeagueName'));
      return;
    }

    setActionLoading(true);
    try {
      const code = generateCode();

      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('season_id')
        .eq('user_id', user.id)
        .single();
      const seasonId = teamData?.season_id || BOTOLA_SEASON_ID;

      const { data: league, error } = await supabase
        .from('fantasy_leagues')
        .insert({
          name,
          code,
          league_type: 'private',
          created_by: user.id,
          season_id: seasonId,
        })
        .select()
        .single();

      if (error) throw error;

      if (league) {
        await supabase.from('fantasy_league_members').insert({
          league_id: league.id,
          user_id: user.id,
        });
      }

      setCreatedCode(code);
      setNewLeagueName('');
      loadData();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('leagues.createFailed'));
    } finally {
      setActionLoading(false);
    }
  }, [user, newLeagueName, loadData, t]);

  const handleJoinLeague = useCallback(async () => {
    if (!user) {
      Alert.alert(t('leagues.signInRequired'), t('leagues.signInToJoin'));
      return;
    }
    if (!joinCode.trim()) {
      Alert.alert(t('leagues.invalidCode'), t('leagues.enterLeagueCode'));
      return;
    }

    setActionLoading(true);
    try {
      const { data: league, error: lookupError } = await supabase
        .from('fantasy_leagues')
        .select('*')
        .eq('code', joinCode.trim().toUpperCase())
        .single();

      if (lookupError || !league) {
        Alert.alert(t('leagues.notFound'), t('leagues.notFoundMsg'));
        return;
      }

      const { data: existing } = await supabase
        .from('fantasy_league_members')
        .select('id')
        .eq('league_id', league.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existing) {
        Alert.alert(t('leagues.alreadyJoined'), t('leagues.alreadyJoinedMsg'));
        return;
      }

      const { error: joinError } = await supabase
        .from('fantasy_league_members')
        .insert({ league_id: league.id, user_id: user.id });
      if (joinError) throw joinError;

      Alert.alert(t('leagues.joined'), t('leagues.joinedMsg'));
      setJoinCode('');
      setShowJoinModal(false);
      loadData();
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || t('leagues.joinFailed'));
    } finally {
      setActionLoading(false);
    }
  }, [user, joinCode, loadData, t]);

  const handleShareCode = useCallback(async (code: string) => {
    try {
      await Share.share({ message: `${t('leagues.leagueCode')}: ${code}` });
    } catch {
      // Cancelled
    }
  }, [t]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('leagues.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="90%" height={60} radius={borderRadius.md} />
          <SkeletonLoader width="90%" height={100} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('leagues.title')} showBack onBack={() => navigation.goBack()} />

      {/* Tabs */}
      <View style={[styles.tabBar, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'leagues' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 }]}
          onPress={() => setActiveTab('leagues')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'leagues' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leagues.title')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'cups' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 }]}
          onPress={() => setActiveTab('cups')}
        >
          <Text style={[styles.tabText, { color: colors.text }, activeTab === 'cups' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('leagues.cups')}
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'cups' ? (
        <EmptyState
          icon="trophy-outline"
          title={t('common.comingSoon')}
          message={t('leagues.cupsComingSoon')}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
          }
        >
          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primaryAccent }]}
              onPress={() => { setShowJoinModal(true); setJoinCode(''); }}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>+ {t('leagues.joinLeague')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.primaryAccent }]}
              onPress={() => { setShowCreateModal(true); setNewLeagueName(''); setCreatedCode(null); }}
              activeOpacity={0.7}
            >
              <Ionicons name="trophy-outline" size={18} color={colors.primaryAccent} />
              <Text style={[styles.actionBtnText, { color: colors.primaryAccent }]}>{t('leagues.createLeague')}</Text>
            </TouchableOpacity>
          </View>

          {/* GENERAL LEAGUES */}
          <View style={[styles.sectionBadge, { backgroundColor: '#6C5CE7' }]}>
            <Text style={styles.sectionBadgeText}>{t('leagues.generalLeagues')}</Text>
          </View>

          {/* Overall League */}
          <TouchableOpacity
            style={[styles.leagueRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
            onPress={() => navigation.navigate('Leaderboard')}
            activeOpacity={0.7}
          >
            <View style={styles.leagueRankWrap}>
              {overallRank ? (
                overallRank.rank <= 3 ? (
                  <Ionicons name="medal" size={18} color={overallRank.rank === 1 ? '#FFD700' : overallRank.rank === 2 ? '#C0C0C0' : '#CD7F32'} />
                ) : (
                  <Text style={[styles.leagueRankNum, { color: colors.primaryAccent }]}>
                    {overallRank.rank}
                  </Text>
                )
              ) : (
                <Text style={[styles.leagueRankNum, { color: colors.text }]}>-</Text>
              )}
            </View>
            <Text style={[styles.leagueRowName, { color: colors.text }]}>{t('leagues.overallLeague')}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.border} />
          </TouchableOpacity>

          {/* Club League */}
          <View style={[styles.leagueRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={styles.leagueRankWrap}>
              <Text style={[styles.leagueRankNum, { color: colors.text }]}>-</Text>
            </View>
            <Text style={[styles.leagueRowName, { color: colors.text }]}>{t('leagues.clubLeague')}</Text>
            <Text style={[styles.comingSoonBadge, { color: colors.primaryAccent }]}>{t('common.comingSoon')}</Text>
          </View>

          {/* Country League */}
          <View style={[styles.leagueRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={styles.leagueRankWrap}>
              <Text style={[styles.leagueRankNum, { color: colors.text }]}>-</Text>
            </View>
            <Text style={[styles.leagueRowName, { color: colors.text }]}>{t('leagues.countryLeague')}</Text>
            <Text style={[styles.comingSoonBadge, { color: colors.primaryAccent }]}>{t('common.comingSoon')}</Text>
          </View>

          {/* PRIVATE LEAGUES */}
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.privateLeagues')}</Text>

          {privateLeagues.length > 0 ? (
            privateLeagues.map((league) => (
              <TouchableOpacity
                key={league.id}
                style={[styles.leagueRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                onPress={() => navigation.navigate('Leaderboard')}
                activeOpacity={0.7}
              >
                <View style={styles.leagueRankWrap}>
                  <Ionicons name="people" size={16} color={colors.primaryAccent} />
                </View>
                <Text style={[styles.leagueRowName, { color: colors.text }]}>{league.name}</Text>
                {league.code && (
                  <TouchableOpacity onPress={() => handleShareCode(league.code!)}>
                    <Text style={[styles.codeBadge, { color: colors.primaryDark || colors.primaryAccent, backgroundColor: colors.background }]}>
                      {league.code}
                    </Text>
                  </TouchableOpacity>
                )}
                <Ionicons name="chevron-forward" size={18} color={colors.border} />
              </TouchableOpacity>
            ))
          ) : (
            <View style={[styles.emptyPrivate, { backgroundColor: colors.surface }]}>
              <Text style={[styles.emptyPrivateText, { color: colors.text }]}>
                {t('leagues.noPrivateLeagues')}
              </Text>
            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}

      {/* CREATE LEAGUE MODAL */}
      <Modal visible={showCreateModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{t('leagues.createLeague')}</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {createdCode ? (
              /* Success: show code */
              <View style={styles.modalBody}>
                <Ionicons name="checkmark-circle" size={48} color="#4CAF50" />
                <Text style={[styles.successTitle, { color: colors.text }]}>{t('leagues.leagueCreated')}</Text>
                <Text style={[styles.codeDisplay, { color: colors.primaryAccent }]}>{createdCode}</Text>
                <Text style={[styles.shareHint, { color: colors.textSecondary || colors.text }]}>
                  {t('leagues.shareCodeMsg')}
                </Text>
                <View style={styles.codeActions}>
                  <TouchableOpacity
                    style={[styles.codeActionBtn, { backgroundColor: colors.primaryAccent }]}
                    onPress={() => handleShareCode(createdCode)}
                  >
                    <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.codeActionText}>{t('leagues.shareCode')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.codeActionBtn, { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.borderLight }]}
                    onPress={() => setShowCreateModal(false)}
                  >
                    <Text style={[styles.codeActionText, { color: colors.text }]}>{t('common.done')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              /* Create form */
              <View style={styles.modalBody}>
                <TextInput
                  style={[styles.input, { color: colors.text, backgroundColor: colors.background, borderColor: colors.borderLight }]}
                  placeholder={t('leagues.enterLeagueName')}
                  placeholderTextColor={colors.border}
                  value={newLeagueName}
                  onChangeText={setNewLeagueName}
                  maxLength={30}
                  autoFocus
                />
                <TouchableOpacity
                  style={[styles.createBtn, { backgroundColor: colors.primaryAccent }, actionLoading && { opacity: 0.6 }]}
                  onPress={handleCreateLeague}
                  disabled={actionLoading}
                >
                  <Text style={styles.createBtnText}>{t('common.create')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* JOIN LEAGUE MODAL */}
      <Modal visible={showJoinModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{t('leagues.joinLeague')}</Text>
              <TouchableOpacity onPress={() => setShowJoinModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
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
              <TouchableOpacity
                style={[styles.createBtn, { backgroundColor: colors.primaryAccent }, actionLoading && { opacity: 0.6 }]}
                onPress={handleJoinLeague}
                disabled={actionLoading}
              >
                <Text style={styles.createBtnText}>{t('common.join')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: { ...typography.label, fontSize: 14, opacity: 0.5 },

  /* Action Buttons */
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    minHeight: 44,
  },
  actionBtnText: { ...typography.label, fontSize: 13, color: '#FFFFFF' },

  /* Section Badge */
  sectionBadge: {
    alignSelf: 'flex-start',
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: spacing.sm,
  },
  sectionBadgeText: { ...typography.label, fontSize: 12, color: '#FFFFFF' },

  /* Section Title */
  sectionTitle: {
    ...typography.headlineSmall,
    fontSize: 16,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },

  /* League Rows */
  leagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.sm,
  },
  leagueRankWrap: {
    width: 30,
    alignItems: 'center',
  },
  leagueRankNum: { ...typography.label, fontSize: 14 },
  leagueRowName: { ...typography.body, flex: 1 },
  comingSoonBadge: { ...typography.bodySmall, fontSize: 10, opacity: 0.6 },
  codeBadge: {
    ...typography.label,
    fontSize: 11,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },

  /* Empty */
  emptyPrivate: {
    marginHorizontal: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  emptyPrivateText: { ...typography.body, opacity: 0.5, textAlign: 'center' },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalContent: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: { ...typography.headlineSmall },
  modalBody: {
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  input: {
    ...typography.body,
    width: '100%',
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    fontSize: 15,
  },
  createBtn: {
    width: '100%',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  createBtnText: { ...typography.label, fontSize: 16, color: '#FFFFFF' },

  /* Success state */
  successTitle: { ...typography.headlineSmall, marginTop: spacing.sm },
  codeDisplay: { ...typography.headlineLarge, fontSize: 32, letterSpacing: 4 },
  shareHint: { ...typography.bodySmall, textAlign: 'center', opacity: 0.6 },
  codeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  codeActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    minHeight: 44,
  },
  codeActionText: { ...typography.label, fontSize: 14, color: '#FFFFFF' },

  bottomSpacer: { height: spacing.xxl },
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  TextInput,
  Modal,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { spacing, borderRadius, typography } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Leagues'>;

interface LeagueEntry {
  id: string;
  name: string;
  code: string | null;
  league_type: string;
  member_count: number;
}

/* ── Helpers ── */

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/* ── Screen ── */

export function LeaguesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [privateLeagues, setPrivateLeagues] = useState<LeagueEntry[]>([]);

  /* Join modal */
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  /* Avatar palette from theme tokens */
  const avatarPalette = [colors.primary, colors.success, colors.warning, colors.error];

  /* ── Data Loading ── */

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setError(false);
    try {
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

        /* Member counts in one query */
        const { data: allMembers } = await supabase
          .from('fantasy_league_members')
          .select('league_id')
          .in('league_id', leagueIds);

        const memberCounts: Record<string, number> = {};
        allMembers?.forEach((m: any) => {
          memberCounts[m.league_id] = (memberCounts[m.league_id] || 0) + 1;
        });

        setPrivateLeagues(
          (leagues || []).map((l: any) => ({
            id: l.id,
            name: l.name,
            code: l.code,
            league_type: l.league_type,
            member_count: memberCounts[l.id] || 1,
          })),
        );
      } else {
        setPrivateLeagues([]);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  /* ── Join League ── */

  const handleJoinLeague = useCallback(async () => {
    if (!user) {
      crossPlatformAlert(t('leagues.signInRequired'), t('leagues.signInToJoin'));
      return;
    }
    if (!joinCode.trim()) {
      crossPlatformAlert(t('leagues.invalidCode'), t('leagues.enterLeagueCode'));
      return;
    }

    setActionLoading(true);
    try {
      const { data: league, error: lookupErr } = await supabase
        .from('fantasy_leagues')
        .select('*')
        .eq('code', joinCode.trim().toUpperCase())
        .single();

      if (lookupErr || !league) {
        crossPlatformAlert(t('leagues.notFound'), t('leagues.notFoundMsg'));
        return;
      }

      const { data: existing } = await supabase
        .from('fantasy_league_members')
        .select('id')
        .eq('league_id', league.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existing) {
        crossPlatformAlert(t('leagues.alreadyJoined'), t('leagues.alreadyJoinedMsg'));
        return;
      }

      const { error: joinErr } = await supabase
        .from('fantasy_league_members')
        .insert({ league_id: league.id, user_id: user.id });
      if (joinErr) throw joinErr;

      crossPlatformAlert(t('leagues.joined'), t('leagues.joinedMsg'));
      setJoinCode('');
      setShowJoinModal(false);
      loadData();
    } catch (e: any) {
      crossPlatformAlert(t('common.error'), e?.message || t('leagues.joinFailed'));
    } finally {
      setActionLoading(false);
    }
  }, [user, joinCode, loadData, t]);

  /* ── Header + button → navigate to CreateLeague screen ── */

  /* ── Render helpers ── */

  const renderHeader = () => (
    <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <Pressable
        onPress={() => navigation.goBack()}
        style={styles.headerSide}
        accessibilityLabel={t('common.back')}
      >
        <Ionicons name="chevron-back" size={24} color={colors.text} />
      </Pressable>
      <Text style={[styles.headerTitle, { color: colors.text }]}>{t('leagues.privateLeagues')}</Text>
      <Pressable
        onPress={() => navigation.navigate('CreateLeague')}
        style={[styles.headerSide, styles.addBtn, { backgroundColor: colors.primary + '14' }]}
        accessibilityLabel={t('leagues.createLeague')}
      >
        <Ionicons name="add" size={28} color={colors.primary} />
      </Pressable>
    </View>
  );

  /* ── Loading ── */

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {renderHeader()}
        <View style={styles.skeletonBody}>
          <View style={styles.actionGrid}>
            <SkeletonLoader width="48%" height={100} radius={borderRadius.lg} />
            <SkeletonLoader width="48%" height={100} radius={borderRadius.lg} />
          </View>
          <SkeletonLoader width={120} height={20} radius={borderRadius.sm} style={{ marginTop: spacing.lg }} />
          <SkeletonLoader width="100%" height={72} radius={borderRadius.lg} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={72} radius={borderRadius.lg} style={{ marginTop: spacing.sm }} />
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
            {t('leagues.errorLoading')}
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

  /* ── List header (action cards + section label) ── */

  const listHeader = (
    <>
      {/* Action Cards */}
      <View style={styles.actionGrid}>
        <Pressable
          style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => navigation.navigate('CreateLeague')}
          accessibilityLabel={t('leagues.createLeague')}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.primary + '1A' }]}>
            <Ionicons name="add-circle-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.actionLabel, { color: colors.text }]}>{t('leagues.createLeague')}</Text>
        </Pressable>

        <Pressable
          style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => {
            setShowJoinModal(true);
            setJoinCode('');
          }}
          accessibilityLabel={t('leagues.joinLeague')}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.primary + '1A' }]}>
            <Ionicons name="people-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.actionLabel, { color: colors.text }]}>{t('leagues.joinLeague')}</Text>
        </Pressable>
      </View>

      {/* Section header */}
      <View style={styles.sectionRow}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.yourLeagues')}</Text>
        {privateLeagues.length > 3 && (
          <Text style={[styles.seeAll, { color: colors.primary }]}>{t('fantasy.seeAll')}</Text>
        )}
      </View>
    </>
  );

  /* ── Empty component ── */

  const listEmpty = (
    <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons name="people-outline" size={32} color={colors.textSecondary} style={{ marginBottom: spacing.sm }} />
      <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
        {t('leagues.noPrivateLeagues')}
      </Text>
    </View>
  );

  /* ── Main ── */

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {renderHeader()}

      <FlatList
        data={privateLeagues}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        renderItem={({ item, index }) => {
          const avatarColor = avatarPalette[index % avatarPalette.length];
          return (
            <Pressable
              style={[styles.leagueCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => navigation.navigate('LeagueDetail', { leagueId: item.id })}
              accessibilityLabel={`${item.name}, ${item.member_count} ${t('leagues.membersLabel')}`}
            >
              {/* Avatar with initials */}
              <View style={[styles.avatar, { backgroundColor: avatarColor + '20' }]}>
                <Text style={[styles.avatarText, { color: avatarColor }]}>{getInitials(item.name)}</Text>
              </View>

              {/* League info */}
              <View style={styles.leagueInfo}>
                <Text style={[styles.leagueName, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.leagueMeta, { color: colors.textSecondary }]}>
                  {item.member_count} {t('leagues.membersLabel')}
                </Text>
              </View>

              {/* View pill */}
              <View style={[styles.viewPill, { backgroundColor: colors.primary + '1A' }]}>
                <Text style={[styles.viewPillText, { color: colors.primary }]}>{t('leagues.view')}</Text>
              </View>
            </Pressable>
          );
        }}
      />

      {/* ── JOIN LEAGUE MODAL ── */}
      <Modal visible={showJoinModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{t('leagues.joinLeague')}</Text>
              <Pressable onPress={() => setShowJoinModal(false)} accessibilityLabel={t('common.close')}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>
            <View style={styles.modalBody}>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
                ]}
                placeholder={t('leagues.enterLeagueCode')}
                placeholderTextColor={colors.textSecondary}
                value={joinCode}
                onChangeText={setJoinCode}
                maxLength={6}
                autoCapitalize="characters"
                autoFocus
                accessibilityLabel={t('leagues.enterLeagueCode')}
              />
              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.primary }, actionLoading && { opacity: 0.6 }]}
                onPress={handleJoinLeague}
                disabled={actionLoading}
                accessibilityLabel={t('common.join')}
              >
                {actionLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>{t('common.join')}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ── Styles ── */

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header — Stitch: surface bg, centered title, back + add buttons */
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
  addBtn: {
    borderRadius: borderRadius.full,
  },

  /* Skeleton */
  skeletonBody: {
    padding: spacing.md,
  },

  /* Error */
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

  /* List */
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
  },

  /* Action Cards — Stitch: 2-column grid, white cards, icon circle + label */
  actionGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    ...typography.label,
    fontWeight: '700',
  },

  /* Section header — Stitch: "Your Leagues" + "See All" */
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sectionTitle: {
    ...typography.score,
    fontWeight: '700',
  },
  seeAll: {
    ...typography.caption,
    fontWeight: '500',
  },

  /* League Card — Stitch: 72px, rounded-xl, avatar + info + view pill */
  leagueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    height: 72,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.score,
    fontWeight: '700',
  },
  leagueInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  leagueName: {
    ...typography.label,
    fontWeight: '700',
  },
  leagueMeta: {
    ...typography.caption,
    marginTop: 2,
  },
  viewPill: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewPillText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontWeight: '700',
  },

  /* Empty */
  emptyCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.bodySmall,
    textAlign: 'center',
  },

  /* Modal — shared by Create & Join */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalContent: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: {
    ...typography.body,
    fontWeight: '700',
  },
  modalBody: {
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    width: '100%',
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    ...typography.bodySmall,
  },
  primaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    ...typography.label,
    color: '#fff',
  },

});

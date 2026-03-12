import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  RefreshControl,
  Share,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { crossPlatformAlert } from '../../utils/alert';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import {
  getLeagueInfo,
  getLeagueStandings,
  type LeagueInfo,
  type LeagueStandingEntry,
} from '../../services/fantasyService';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'LeagueDetail'>;

/* ── Helpers ── */

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

const MEDAL_COLORS = ['#FFD700', '#C0C0C0', '#CD7F32'];
const AVATAR_PALETTE = ['#0055FF', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

/* ── Screen ── */

export function LeagueDetailScreen({ navigation, route }: Props) {
  const { leagueId } = route.params;
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [leagueInfo, setLeagueInfo] = useState<LeagueInfo | null>(null);
  const [standings, setStandings] = useState<LeagueStandingEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'overall' | 'gameweek'>('overall');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  /* ── Data Loading ── */

  const loadData = useCallback(async () => {
    try {
      setError(false);
      const [info, entries] = await Promise.all([
        getLeagueInfo(leagueId),
        getLeagueStandings(leagueId),
      ]);
      setLeagueInfo(info);
      setStandings(entries);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  /* ── Sorting ── */

  const sortedStandings = useMemo(() => {
    const sorted = [...standings];
    if (activeTab === 'overall') {
      sorted.sort((a, b) => b.totalPoints - a.totalPoints);
    } else {
      sorted.sort((a, b) => b.gwPoints - a.gwPoints);
    }
    return sorted;
  }, [standings, activeTab]);

  /* ── Share ── */

  const handleShare = useCallback(async () => {
    if (!leagueInfo?.code) return;
    await Share.share({
      message: `Join my BotolaGo league! Use code: ${leagueInfo.code}`,
    });
  }, [leagueInfo]);

  /* ── Copy code ── */

  const handleCopyCode = useCallback(async () => {
    if (!leagueInfo?.code) return;
    try {
      // Share the code instead of clipboard (no expo-clipboard dep)
      await Share.share({ message: leagueInfo.code });
    } catch {
      crossPlatformAlert('League Code', leagueInfo.code);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [leagueInfo]);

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
      <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
        {leagueInfo?.name || 'League'}
      </Text>
      <Pressable
        onPress={handleShare}
        style={styles.headerSide}
        accessibilityLabel="Share league"
      >
        <Ionicons name="share-outline" size={22} color={colors.text} />
      </Pressable>
    </View>
  );

  /* ── Loading ── */

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {renderHeader()}
        <View style={styles.skeletonBody}>
          <SkeletonLoader width="100%" height={120} radius={borderRadius.lg} />
          <SkeletonLoader width="100%" height={44} radius={borderRadius.sm} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={64} radius={borderRadius.lg} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={64} radius={borderRadius.lg} style={{ marginTop: spacing.sm }} />
          <SkeletonLoader width="100%" height={64} radius={borderRadius.lg} style={{ marginTop: spacing.sm }} />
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
            Failed to load league details.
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

  /* ── List header (info card + tabs) ── */

  const listHeader = (
    <>
      {/* League Info Card */}
      <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.leagueName, { color: colors.text }]}>
          {leagueInfo?.name || 'League'}
        </Text>

        {/* Code badge */}
        {leagueInfo?.code && (
          <Pressable
            onPress={handleCopyCode}
            style={[styles.codeBadge, { backgroundColor: colors.primary + '14' }]}
            accessibilityLabel={`Copy league code ${leagueInfo.code}`}
          >
            <Ionicons
              name={copied ? 'checkmark' : 'copy-outline'}
              size={14}
              color={colors.primary}
            />
            <Text style={[styles.codeText, { color: colors.primary }]}>
              {copied ? 'Copied!' : leagueInfo.code}
            </Text>
          </Pressable>
        )}

        {/* Meta row */}
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="people-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              {standings.length} members
            </Text>
          </View>
          <View style={[styles.typeBadge, { backgroundColor: colors.primary + '1A' }]}>
            <Text style={[styles.typeBadgeText, { color: colors.primary }]}>
              {leagueInfo?.league_type || 'Private'}
            </Text>
          </View>
        </View>

        {/* Share button */}
        <Pressable
          onPress={handleShare}
          style={[styles.shareBtn, { backgroundColor: colors.primary }]}
          accessibilityLabel="Share league"
        >
          <Ionicons name="share-social-outline" size={18} color="#fff" />
          <Text style={styles.shareBtnText}>Invite Friends</Text>
        </Pressable>
      </View>

      {/* Tab Toggle */}
      <View style={[styles.tabRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Pressable
          onPress={() => setActiveTab('overall')}
          style={[
            styles.tabPill,
            activeTab === 'overall' && { backgroundColor: colors.primary },
          ]}
          accessibilityLabel="Overall standings"
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'overall' ? '#fff' : colors.textSecondary },
            ]}
          >
            Overall
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('gameweek')}
          style={[
            styles.tabPill,
            activeTab === 'gameweek' && { backgroundColor: colors.primary },
          ]}
          accessibilityLabel="Gameweek standings"
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'gameweek' ? '#fff' : colors.textSecondary },
            ]}
          >
            Gameweek
          </Text>
        </Pressable>
      </View>

      {/* Column headers */}
      <View style={styles.columnHeaders}>
        <Text style={[styles.colHeaderRank, { color: colors.textSecondary }]}>#</Text>
        <Text style={[styles.colHeaderName, { color: colors.textSecondary }]}>Manager</Text>
        <Text style={[styles.colHeaderPts, { color: colors.textSecondary }]}>GW</Text>
        <Text style={[styles.colHeaderPts, { color: colors.textSecondary }]}>Total</Text>
      </View>
    </>
  );

  /* ── Empty ── */

  const listEmpty = (
    <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons name="people-outline" size={32} color={colors.textSecondary} style={{ marginBottom: spacing.sm }} />
      <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
        No members in this league yet.
      </Text>
    </View>
  );

  /* ── Main ── */

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {renderHeader()}
      <FlatList
        data={sortedStandings}
        keyExtractor={(item) => item.userId}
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
          const rank = index + 1;
          const isCurrentUser = item.userId === user?.id;
          const avatarColor = AVATAR_PALETTE[index % AVATAR_PALETTE.length];
          const medalColor = rank <= 3 ? MEDAL_COLORS[rank - 1] : undefined;

          return (
            <View
              style={[
                styles.standingRow,
                { backgroundColor: colors.card, borderColor: colors.border },
                isCurrentUser && { backgroundColor: colors.primary + '0D' },
              ]}
            >
              {/* Rank */}
              <View style={styles.rankContainer}>
                {medalColor ? (
                  <View style={[styles.medalCircle, { backgroundColor: medalColor + '30' }]}>
                    <Text style={[styles.rankText, { color: medalColor }]}>{rank}</Text>
                  </View>
                ) : (
                  <Text style={[styles.rankText, { color: colors.textSecondary }]}>{rank}</Text>
                )}
              </View>

              {/* Avatar */}
              <View style={[styles.avatar, { backgroundColor: avatarColor + '20' }]}>
                <Text style={[styles.avatarText, { color: avatarColor }]}>
                  {getInitials(item.username)}
                </Text>
              </View>

              {/* Name + team */}
              <View style={styles.nameContainer}>
                <Text
                  style={[
                    styles.username,
                    { color: colors.text },
                    isCurrentUser && { color: colors.primary },
                  ]}
                  numberOfLines={1}
                >
                  {item.username}
                </Text>
                <Text style={[styles.teamName, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.teamName}
                </Text>
              </View>

              {/* GW Points */}
              <Text style={[styles.gwPts, { color: colors.text }]}>
                {item.gwPoints}
              </Text>

              {/* Total Points */}
              <Text
                style={[
                  styles.totalPts,
                  { color: colors.text },
                  isCurrentUser && { color: colors.primary },
                ]}
              >
                {item.totalPoints}
              </Text>
            </View>
          );
        }}
      />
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
    paddingTop: spacing.md,
  },

  /* Info Card */
  infoCard: {
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.smd,
  },
  leagueName: {
    ...typography.headlineSmall,
  },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.smd,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  codeText: {
    ...typography.label,
    fontFamily: fontFamily.bodyBold,
    letterSpacing: 1.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.smd,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    ...typography.bodySmall,
  },
  typeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  typeBadgeText: {
    ...typography.labelSmall,
    textTransform: 'capitalize',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.smd,
    borderRadius: borderRadius.sm,
  },
  shareBtnText: {
    ...typography.label,
    color: '#fff',
  },

  /* Tab Toggle */
  tabRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    padding: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    gap: spacing.xs,
  },
  tabPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm - 2,
  },
  tabText: {
    ...typography.label,
    fontWeight: '700',
  },

  /* Column headers */
  columnHeaders: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  colHeaderRank: {
    ...typography.caption,
    width: 32,
    textAlign: 'center',
  },
  colHeaderName: {
    ...typography.caption,
    flex: 1,
    marginLeft: spacing.sm + 40, // avatar width + gap
  },
  colHeaderPts: {
    ...typography.caption,
    width: 48,
    textAlign: 'center',
  },

  /* Standing Row */
  standingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xs,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  rankContainer: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalCircle: {
    width: 26,
    height: 26,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    ...typography.label,
    fontWeight: '700',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  avatarText: {
    ...typography.label,
    fontWeight: '700',
  },
  nameContainer: {
    flex: 1,
    marginLeft: spacing.sm,
    justifyContent: 'center',
  },
  username: {
    ...typography.label,
    fontWeight: '600',
  },
  teamName: {
    ...typography.caption,
    marginTop: 1,
  },
  gwPts: {
    ...typography.label,
    width: 48,
    textAlign: 'center',
  },
  totalPts: {
    ...typography.score,
    fontWeight: '800',
    width: 48,
    textAlign: 'center',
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
});

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { StatRow } from '../../components/fantasy/StatRow';
import { BarChart } from '../../components/fantasy/BarChart';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import {
  getPlayerDetail,
  getPlayerGameweekPoints,
  getPlayerPriceHistory,
  getPlayerOwnership,
} from '../../services/fantasyService';
import type {
  PlayerDetailRow,
  PlayerGwPoints,
  PlayerPriceEntry,
} from '../../services/fantasyService';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'PlayerDetail'>;

export function PlayerDetailScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { playerId } = route.params;

  const [player, setPlayer] = useState<PlayerDetailRow | null>(null);
  const [gwPoints, setGwPoints] = useState<PlayerGwPoints[]>([]);
  const [priceHistory, setPriceHistory] = useState<PlayerPriceEntry[]>([]);
  const [ownership, setOwnership] = useState({ ownershipCount: 0, totalTeams: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  /* ─── Load data ─── */
  const loadData = useCallback(async () => {
    try {
      setError(false);
      const [playerData, gwData, priceData, ownershipData] = await Promise.all([
        getPlayerDetail(playerId),
        getPlayerGameweekPoints(playerId),
        getPlayerPriceHistory(playerId),
        getPlayerOwnership(playerId),
      ]);
      setPlayer(playerData);
      setGwPoints(gwData);
      setPriceHistory(priceData);
      setOwnership(ownershipData);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [playerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  /* ─── Aggregated season stats ─── */
  const seasonStats = useMemo(() => {
    if (gwPoints.length === 0) return null;
    return {
      appearances: gwPoints.filter((gw) => gw.minutes_played > 0).length,
      goals: gwPoints.reduce((sum, gw) => sum + gw.goals_scored, 0),
      assists: gwPoints.reduce((sum, gw) => sum + gw.assists, 0),
      cleanSheets: gwPoints.reduce((sum, gw) => sum + gw.clean_sheets, 0),
      yellowCards: gwPoints.reduce((sum, gw) => sum + gw.yellow_cards, 0),
      redCards: gwPoints.reduce((sum, gw) => sum + gw.red_cards, 0),
      saves: gwPoints.reduce((sum, gw) => sum + gw.saves, 0),
    };
  }, [gwPoints]);

  /* ─── Chart data ─── */
  const gwChartData = useMemo(
    () =>
      gwPoints.map((gw) => ({
        label: `${gw.gameweek}`,
        value: gw.total_points,
      })),
    [gwPoints],
  );

  const priceChartData = useMemo(
    () =>
      priceHistory.map((entry) => ({
        label: `${entry.gameweek}`,
        value: entry.price,
        color: colors.success,
      })),
    [priceHistory, colors.success],
  );

  /* ─── Ownership percentage ─── */
  const ownershipPct = useMemo(() => {
    if (ownership.totalTeams === 0) return '0%';
    return `${((ownership.ownershipCount / ownership.totalTeams) * 100).toFixed(1)}%`;
  }, [ownership]);

  /* ─── Display name ─── */
  const displayName = player?.common_name || player?.name || 'Player';
  const teamName = player?.teams?.short_name || player?.teams?.name || '';
  const positionLabel = player?.position || '';

  /* ─── Loading state ─── */
  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            style={styles.headerIconBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Player</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={120} radius={borderRadius.md} />
          <SkeletonLoader width="100%" height={200} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={150} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={150} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  /* ─── Error state ─── */
  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            style={styles.headerIconBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Player</Text>
          <View style={styles.headerSpacer} />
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

  /* ─── Empty / not found ─── */
  if (!player) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            style={styles.headerIconBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Player</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="person-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>Player not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  /* ─── Main content ─── */
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable
          style={styles.headerIconBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel={t('common.back')}
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {displayName}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* ── Bio Card ── */}
        <View style={styles.sectionWrap}>
          <View style={[styles.bioCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.bioTop}>
              {player.photo_url ? (
                <Image source={{ uri: player.photo_url }} style={styles.bioPhoto} />
              ) : (
                <View style={[styles.bioPhoto, { backgroundColor: colors.borderLight }]}>
                  <Ionicons name="person" size={36} color={colors.textSecondary} />
                </View>
              )}
              <View style={styles.bioInfo}>
                <Text style={[styles.bioName, { color: colors.text }]}>{displayName}</Text>
                <Text style={[styles.bioMeta, { color: colors.textSecondary }]}>
                  {teamName} {'\u2022'} {positionLabel}
                </Text>
              </View>
            </View>

            {/* Price + Total Points row */}
            <View style={styles.bioStatsRow}>
              <View style={[styles.bioStatCol, { borderRightWidth: 1, borderRightColor: colors.borderLight }]}>
                <Text style={[styles.bioStatValue, { color: colors.text }]}>
                  {'\u20AC'}{(player.fantasy_price ?? 0).toFixed(1)}m
                </Text>
                <Text style={[styles.bioStatLabel, { color: colors.textSecondary }]}>Price</Text>
              </View>
              <View style={styles.bioStatCol}>
                <Text style={[styles.bioStatValue, { color: colors.primary }]}>
                  {player.total_points}
                </Text>
                <Text style={[styles.bioStatLabel, { color: colors.textSecondary }]}>Total Points</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Season Stats ── */}
        {seasonStats && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Season Stats</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <StatRow label="Appearances" value={seasonStats.appearances} icon="football-outline" />
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
              <StatRow label="Goals" value={seasonStats.goals} icon="golf-outline" />
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
              <StatRow label="Assists" value={seasonStats.assists} icon="hand-left-outline" />
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
              <StatRow label="Clean Sheets" value={seasonStats.cleanSheets} icon="shield-checkmark-outline" />
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
              <StatRow label="Yellow Cards" value={seasonStats.yellowCards} valueColor="#EAB308" icon="card-outline" />
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
              <StatRow label="Red Cards" value={seasonStats.redCards} valueColor="#EF4444" icon="card-outline" />
              <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />
              <StatRow label="Saves" value={seasonStats.saves} icon="hand-right-outline" />
            </View>
          </View>
        )}

        {/* ── GW Points Chart ── */}
        {gwChartData.length > 0 && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Gameweek Points</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <BarChart data={gwChartData} height={150} />
            </View>
          </View>
        )}

        {/* ── Price Trend Chart ── */}
        {priceChartData.length > 0 && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Price Trend</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <BarChart data={priceChartData} height={120} barColor={colors.success} />
            </View>
          </View>
        )}

        {/* ── Ownership ── */}
        <View style={styles.sectionWrap}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <StatRow
              label="Ownership"
              value={`${ownershipPct} of teams`}
              icon="people-outline"
            />
          </View>
        </View>
      </ScrollView>

      {/* ── CTA Button ── */}
      <View style={[styles.ctaContainer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Pressable
          style={[styles.ctaButton, { backgroundColor: colors.primary }]}
          onPress={() => navigation.navigate('Transfers')}
          accessibilityLabel="Add to Team"
          accessibilityRole="button"
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.textWhite} />
          <Text style={[styles.ctaText, { color: colors.textWhite }]}>Add to Team</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    ...typography.score,
    fontFamily: fontFamily.displayBold,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerSpacer: { width: 40 },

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

  /* Sections */
  sectionWrap: { paddingHorizontal: spacing.md, marginTop: spacing.md },
  sectionTitle: {
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },

  /* Card */
  card: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  divider: {
    height: 1,
  },

  /* Bio Card */
  bioCard: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  bioTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bioPhoto: {
    width: 80,
    height: 80,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bioInfo: {
    flex: 1,
  },
  bioName: {
    ...typography.headline,
  },
  bioMeta: {
    ...typography.bodySmall,
    marginTop: spacing.xs,
  },
  bioStatsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  bioStatCol: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  bioStatValue: {
    ...typography.headlineSmall,
    fontWeight: '700',
  },
  bioStatLabel: {
    ...typography.caption,
  },

  /* CTA */
  ctaContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,
    borderTopWidth: 1,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: borderRadius.md,
  },
  ctaText: {
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
  },
});

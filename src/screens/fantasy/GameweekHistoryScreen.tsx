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
import { useAuth } from '../../context/AuthContext';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import {
  getGameweekHistory,
  getGameweekTransfers,
  type GameweekHistoryRow,
  type FantasyTransferRow,
} from '../../services/fantasyService';
import { getCurrentGameweek } from '../../services/gameweekManager';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import type { FantasyPlayer } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'GameweekHistory'>;

const POSITION_ORDER: Record<string, number> = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };

export function GameweekHistoryScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const { players: allPlayers, loading: playersLoading } = useFantasyPlayers();

  const [selectedGw, setSelectedGw] = useState(route.params?.gameweek ?? 1);
  const [maxGw, setMaxGw] = useState(1);
  const [gwData, setGwData] = useState<GameweekHistoryRow | null>(null);
  const [transfers, setTransfers] = useState<FantasyTransferRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Player map for resolving IDs to names/positions
  const playerMap = useMemo(() => {
    const map = new Map<number, FantasyPlayer>();
    allPlayers.forEach((p) => map.set(Number(p.id), p));
    return map;
  }, [allPlayers]);

  // On mount: get current gameweek
  useEffect(() => {
    (async () => {
      try {
        const gwInfo = await getCurrentGameweek();
        setMaxGw(gwInfo.current);
        if (!route.params?.gameweek) {
          setSelectedGw(gwInfo.current);
        }
      } catch {
        setMaxGw(1);
      }
    })();
  }, [route.params?.gameweek]);

  // Fetch GW data when selectedGw changes
  const loadGwData = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      setError(false);
      setLoading(true);
      const [history, gwTransfers] = await Promise.all([
        getGameweekHistory(user.id, selectedGw),
        getGameweekTransfers(user.id, selectedGw),
      ]);
      setGwData(history);
      setTransfers(gwTransfers);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user, selectedGw]);

  useEffect(() => { loadGwData(); }, [loadGwData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadGwData();
    setRefreshing(false);
  }, [loadGwData]);

  // Build starting XI + bench from gwData
  interface SquadEntry {
    player: FantasyPlayer | undefined;
    pid: number;
    isBench: boolean;
    isCaptain: boolean;
    isVice: boolean;
  }

  const { startingXI, bench } = useMemo((): { startingXI: SquadEntry[]; bench: SquadEntry[] } => {
    if (!gwData || !gwData.player_ids) {
      return { startingXI: [], bench: [] };
    }

    const squad = gwData.player_ids.map((pid, index) => ({
      player: playerMap.get(pid),
      pid,
      isBench: index >= 11,
      isCaptain: gwData.captain_id === pid,
      isVice: gwData.vice_captain_id === pid,
    }));

    const starting = squad
      .filter((s) => !s.isBench)
      .sort((a, b) => {
        const posA = POSITION_ORDER[a.player?.position || 'MID'] ?? 2;
        const posB = POSITION_ORDER[b.player?.position || 'MID'] ?? 2;
        return posA - posB;
      });

    const benchList = squad.filter((s) => s.isBench);

    return { startingXI: starting, bench: benchList };
  }, [gwData, playerMap]);

  // Captain points calculation
  const captainPts = useMemo(() => {
    if (!gwData) return 0;
    const cap = playerMap.get(gwData.captain_id ?? -1);
    return cap ? (cap.gwPoints || 0) * 2 : 0;
  }, [gwData, playerMap]);

  /* ─── Loading ─── */
  if ((loading || playersLoading) && !gwData) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            style={styles.headerBackBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>GW History</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={44} radius={borderRadius.sm} style={{ marginBottom: spacing.smd }} />
          <SkeletonLoader width="100%" height={80} radius={borderRadius.md} style={{ marginBottom: spacing.md }} />
          {[1, 2, 3, 4, 5].map((i) => (
            <SkeletonLoader key={i} width="100%" height={48} radius={4} style={{ marginTop: spacing.xs }} />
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
            style={styles.headerBackBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>GW History</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>
            {t('common.error')}
          </Text>
          <Pressable
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            onPress={loadGwData}
            accessibilityLabel="Retry"
            accessibilityRole="button"
          >
            <Text style={[styles.retryText, { color: colors.textWhite }]}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header bar */}
      <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable
          style={styles.headerBackBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel={t('common.back')}
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>GW History</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Gameweek Selector — horizontal chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.gwSelectorContent}
          style={styles.gwSelector}
        >
          {Array.from({ length: maxGw }, (_, i) => i + 1).map((gw) => {
            const active = selectedGw === gw;
            return (
              <Pressable
                key={gw}
                style={[
                  styles.gwChip,
                  active
                    ? { backgroundColor: colors.primary }
                    : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                ]}
                onPress={() => setSelectedGw(gw)}
                accessibilityLabel={`Gameweek ${gw}`}
                accessibilityRole="button"
              >
                <Text style={[
                  styles.gwChipText,
                  active ? { color: colors.textWhite } : { color: colors.text },
                ]}>
                  GW{gw}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* No data state */}
        {!gwData ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={48} color={colors.textSecondary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No history for this gameweek
            </Text>
          </View>
        ) : (
          <>
            {/* Points summary card */}
            <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.summaryGrid}>
                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryValue, { color: colors.primary }]}>{gwData.points}</Text>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Pts</Text>
                </View>
                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryValue, { color: colors.text }]}>{captainPts}</Text>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Captain</Text>
                </View>
                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryValue, { color: colors.text }]}>{gwData.bench_points}</Text>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Bench</Text>
                </View>
                <View style={styles.summaryCell}>
                  <Text style={[styles.summaryValue, { color: colors.text }]}>{gwData.transfers_made}</Text>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Transfers</Text>
                </View>
              </View>
              {gwData.chip_used && (
                <View style={[styles.chipBadge, { backgroundColor: colors.warning + '20' }]}>
                  <Ionicons name="flash" size={14} color={colors.warning} />
                  <Text style={[styles.chipBadgeText, { color: colors.warning }]}>
                    {gwData.chip_used.replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
              )}
            </View>

            {/* Starting XI */}
            <View style={styles.sectionContainer}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Starting XI</Text>
              <View style={[styles.playerList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {startingXI.map(({ player, pid, isCaptain, isVice }) => {
                  const name = player?.lastName || `Player ${pid}`;
                  const team = player?.team.shortName || player?.team.initials || '???';
                  const pts = player?.gwPoints || 0;
                  const displayPts = isCaptain ? pts * 2 : pts;

                  return (
                    <View
                      key={pid}
                      style={[styles.playerRow, { borderBottomColor: colors.borderLight }]}
                    >
                      <View style={styles.playerInfo}>
                        <View style={styles.playerNameRow}>
                          <Text style={[styles.playerName, { color: colors.text }]} numberOfLines={1}>
                            {name}
                          </Text>
                          {isCaptain && (
                            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                              <Text style={styles.badgeText}>C</Text>
                            </View>
                          )}
                          {isVice && (
                            <View style={[styles.badge, { backgroundColor: colors.textSecondary }]}>
                              <Text style={styles.badgeText}>V</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.playerTeam, { color: colors.textSecondary }]}>
                          {team} {'\u2022'} {player?.position || '???'}
                        </Text>
                      </View>
                      <Text style={[
                        styles.playerPts,
                        { color: displayPts > 0 ? colors.success : colors.textSecondary },
                        isCaptain && { color: colors.primary },
                      ]}>
                        {displayPts}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Bench */}
            {bench.length > 0 && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Bench</Text>
                <View style={[styles.playerList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {bench.map(({ player, pid }) => {
                    const name = player?.lastName || `Player ${pid}`;
                    const team = player?.team.shortName || player?.team.initials || '???';
                    const pts = player?.gwPoints || 0;

                    return (
                      <View
                        key={pid}
                        style={[styles.playerRow, { borderBottomColor: colors.borderLight }]}
                      >
                        <View style={styles.playerInfo}>
                          <Text style={[styles.playerName, { color: colors.textSecondary }]} numberOfLines={1}>
                            {name}
                          </Text>
                          <Text style={[styles.playerTeam, { color: colors.textSecondary }]}>
                            {team} {'\u2022'} {player?.position || '???'}
                          </Text>
                        </View>
                        <Text style={[styles.playerPts, { color: colors.textSecondary }]}>
                          {pts}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Transfer activity */}
            {transfers.length > 0 && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Transfers</Text>
                <View style={[styles.playerList, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {transfers.map((transfer) => {
                    const inPlayer = playerMap.get(transfer.player_in_id);
                    const outPlayer = playerMap.get(transfer.player_out_id);
                    const inName = inPlayer?.lastName || transfer.player_in_name || `Player ${transfer.player_in_id}`;
                    const outName = outPlayer?.lastName || transfer.player_out_name || `Player ${transfer.player_out_id}`;

                    return (
                      <View
                        key={transfer.id}
                        style={[styles.transferRow, { borderBottomColor: colors.borderLight }]}
                      >
                        <View style={styles.transferInfo}>
                          <View style={styles.transferLine}>
                            <Ionicons name="arrow-forward-circle" size={16} color={colors.success} />
                            <Text style={[styles.transferInText, { color: colors.success }]} numberOfLines={1}>
                              IN: {inName}
                            </Text>
                          </View>
                          <View style={styles.transferLine}>
                            <Ionicons name="arrow-back-circle" size={16} color={colors.error} />
                            <Text style={[styles.transferOutText, { color: colors.error }]} numberOfLines={1}>
                              OUT: {outName}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.transferCost}>
                          {transfer.is_free ? (
                            <Text style={[styles.transferCostText, { color: colors.success }]}>Free</Text>
                          ) : (
                            <Text style={[styles.transferCostText, { color: colors.warning }]}>
                              -{transfer.cost || 4} pts
                            </Text>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Bottom spacer */}
            <View style={{ height: spacing.xxl }} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },

  /* Header */
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.score,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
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
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  retryText: {
    ...typography.label,
    fontWeight: '700',
  },

  /* Gameweek Selector */
  gwSelector: {
    maxHeight: 48,
    marginTop: spacing.smd,
  },
  gwSelectorContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  gwChip: {
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
  },
  gwChipText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontWeight: '700',
  },

  /* Summary card */
  summaryCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  summaryGrid: {
    flexDirection: 'row',
  },
  summaryCell: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    ...typography.headline,
    fontWeight: '800',
  },
  summaryLabel: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  chipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: spacing.smd,
    paddingHorizontal: spacing.smd,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    gap: spacing.xs,
  },
  chipBadgeText: {
    ...typography.labelSmall,
    textTransform: 'uppercase',
    fontWeight: '700',
  },

  /* Section */
  sectionContainer: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  sectionTitle: {
    ...typography.headlineSmall,
    marginBottom: spacing.sm,
  },
  playerList: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },

  /* Player row */
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
    borderBottomWidth: 1,
  },
  playerInfo: {
    flex: 1,
  },
  playerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playerName: {
    ...typography.label,
    fontWeight: '700',
  },
  playerTeam: {
    ...typography.overline,
    marginTop: 1,
  },
  playerPts: {
    ...typography.score,
    minWidth: 36,
    textAlign: 'right',
  },

  /* Captain / Vice badge */
  badge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Empty state */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },

  /* Transfer rows */
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
    borderBottomWidth: 1,
  },
  transferInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  transferLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  transferInText: {
    ...typography.label,
    fontWeight: '600',
    flex: 1,
  },
  transferOutText: {
    ...typography.caption,
    flex: 1,
  },
  transferCost: {
    marginLeft: spacing.sm,
  },
  transferCostText: {
    ...typography.label,
    fontWeight: '700',
  },
});

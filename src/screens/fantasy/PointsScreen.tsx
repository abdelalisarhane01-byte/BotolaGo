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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { getCurrentGameweek } from '../../services/gameweekManager';
import { BOTOLA_SEASON_ID } from '../../config/env';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import type { FantasyPlayer } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Points'>;

/* ─── Helpers ─── */

/** Point badge color based on GW points */
function getPointColor(pts: number, isCaptain: boolean, colors: any): string {
  if (isCaptain) return colors.primary;
  if (pts >= 5) return colors.success;
  if (pts >= 2) return colors.warning;
  if (pts > 0) return colors.success;
  return colors.textSecondary;
}

/** Left bar color for breakdown row */
function getBarColor(pts: number, isCaptain: boolean, colors: any): string {
  if (isCaptain) return colors.primary;
  if (pts >= 5) return colors.success;
  if (pts >= 2) return colors.success;
  return colors.textSecondary;
}

/** Position abbreviation label */
function posLabel(pos: string): string {
  switch (pos) {
    case 'GKP': return 'GK';
    case 'DEF': return 'Def';
    case 'MID': return 'Mid';
    case 'FWD': return 'Fwd';
    default: return pos;
  }
}

/* ─── Interfaces ─── */
interface TeamData {
  player_ids: number[];
  captain_id: number | null;
  vice_captain_id: number | null;
  gw_points: number;
  gameweek_points: number;
  overall_rank: number | null;
  current_gameweek: number;
  formation: string | null;
}

interface PlayerWithPts extends FantasyPlayer {
  displayPts: number;
  isCaptain: boolean;
  isVice: boolean;
  isBench: boolean;
}

export function PointsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const { players: allPlayers, loading: playersLoading, refresh: refreshPlayers } = useFantasyPlayers();

  const [teamData, setTeamData] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [currentGameweek, setCurrentGameweek] = useState(1);

  // GW stats
  const [gwAverage, setGwAverage] = useState(0);
  const [gwHighest, setGwHighest] = useState(0);

  /* ─── Load data ─── */
  const loadData = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      setError(false);

      const { data: team } = await supabase
        .from('fantasy_teams')
        .select('player_ids, captain_id, vice_captain_id, gw_points, gameweek_points, overall_rank, current_gameweek, formation')
        .eq('user_id', user.id)
        .maybeSingle();
      setTeamData(team || null);

      const gwInfo = await getCurrentGameweek();
      const gw = team?.current_gameweek || gwInfo.current || 1;
      setCurrentGameweek(gw);

      // GW avg/highest
      try {
        const { data: gwStats } = await supabase
          .from('fantasy_teams')
          .select('gw_points')
          .eq('season_id', BOTOLA_SEASON_ID)
          .gt('gw_points', 0);
        if (gwStats && gwStats.length > 0) {
          const pts = gwStats.map((r: any) => r.gw_points || 0);
          setGwAverage(Math.round(pts.reduce((a: number, b: number) => a + b, 0) / pts.length));
          setGwHighest(Math.max(...pts));
        }
      } catch { /* non-critical */ }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadData(), refreshPlayers()]);
    setRefreshing(false);
  }, [loadData, refreshPlayers]);

  /* ─── Build squad with points ─── */
  const { startingXI, bench, totalPts } = useMemo(() => {
    if (!teamData || !teamData.player_ids || allPlayers.length === 0) {
      return { startingXI: [] as PlayerWithPts[], bench: [] as PlayerWithPts[], totalPts: 0 };
    }

    const playerMap = new Map<string, FantasyPlayer>();
    allPlayers.forEach((p) => playerMap.set(p.id, p));

    const squadPlayers: PlayerWithPts[] = teamData.player_ids.map((pid, index) => {
      const p = playerMap.get(String(pid));
      const isCaptain = teamData.captain_id === pid;
      const isVice = teamData.vice_captain_id === pid;
      const gwPts = p?.gwPoints || 0;
      const displayPts = isCaptain ? gwPts * 2 : gwPts;
      const isBench = index >= 11; // first 11 are starting

      return {
        id: String(pid),
        firstName: p?.firstName || '',
        lastName: p?.lastName || `Player ${pid}`,
        position: p?.position || 'MID',
        team: p?.team || { id: '0', name: 'Unknown', shortName: '???', initials: '???', color: '#666' },
        price: p?.price || 0,
        totalPoints: p?.totalPoints || 0,
        gwPoints: gwPts,
        selected: p?.selected || 0,
        rating: p?.rating || 0,
        imagePath: p?.imagePath,
        jerseyNumber: p?.jerseyNumber,
        displayPts,
        isCaptain,
        isVice,
        isBench,
      };
    });

    const starting = squadPlayers.filter((p) => !p.isBench);
    const benchList = squadPlayers.filter((p) => p.isBench);
    const total = starting.reduce((acc, p) => acc + p.displayPts, 0);

    return { startingXI: starting, bench: benchList, totalPts: total };
  }, [teamData, allPlayers]);

  /* ─── Group starting XI by position for pitch ─── */
  const pitchRows = useMemo(() => {
    const gk = startingXI.filter((p) => p.position === 'GKP');
    const def = startingXI.filter((p) => p.position === 'DEF');
    const mid = startingXI.filter((p) => p.position === 'MID');
    const fwd = startingXI.filter((p) => p.position === 'FWD');
    return { gk, def, mid, fwd };
  }, [startingXI]);

  /* ─── Top BPS (bonus point) players — using top scorers as proxy ─── */
  const bonusPlayers = useMemo(() => {
    return [...startingXI]
      .sort((a, b) => b.gwPoints - a.gwPoints)
      .slice(0, 3)
      .map((p, i) => ({ ...p, bps: Math.max(30 - i * 6, 10), bonusPts: 3 - i }));
  }, [startingXI]);

  /* ─── Sorted breakdown (highest points first) ─── */
  const breakdownSorted = useMemo(() => {
    return [...startingXI].sort((a, b) => b.displayPts - a.displayPts);
  }, [startingXI]);

  /* ─── Loading ─── */
  if (loading || playersLoading) {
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
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('fantasy.gameweek')} {currentGameweek} {t('fantasy.points')}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={70} radius={borderRadius.md} />
          <SkeletonLoader width="100%" height={280} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={80} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="100%" height={200} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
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
            style={styles.headerIconBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('fantasy.gameweek')} {currentGameweek} {t('fantasy.points')}
          </Text>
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

  /* ─── Pitch player node ─── */
  const renderPitchPlayer = (player: PlayerWithPts) => {
    const ptColor = getPointColor(player.gwPoints, player.isCaptain, colors);
    return (
      <View key={player.id} style={styles.pitchPlayer}>
        <View style={styles.pitchAvatarWrap}>
          {player.imagePath ? (
            <Image source={{ uri: player.imagePath }} style={[styles.pitchAvatar, { borderColor: player.isCaptain ? colors.primary : colors.textWhite }]} />
          ) : (
            <View style={[styles.pitchAvatar, { backgroundColor: colors.surface, borderColor: player.isCaptain ? colors.primary : colors.textWhite }]}>
              <Ionicons name="person" size={16} color={colors.textSecondary} />
            </View>
          )}
          {player.isCaptain && (
            <View style={[styles.captainOverlay]}>
              <Text style={styles.captainText}>C</Text>
            </View>
          )}
          {player.isVice && (
            <View style={[styles.viceOverlay, { backgroundColor: isDark ? '#374151' : '#1f2937' }]}>
              <Text style={styles.viceText}>V</Text>
            </View>
          )}
          <View style={[styles.pitchPtsBadge, { backgroundColor: ptColor }]}>
            <Text style={styles.pitchPtsText}>{player.displayPts}</Text>
          </View>
        </View>
        <View style={[styles.pitchNameBadge, { backgroundColor: isDark ? 'rgba(30,41,59,0.9)' : 'rgba(255,255,255,0.9)' }]}>
          <Text style={[styles.pitchNameText, { color: colors.text }]} numberOfLines={1}>{player.lastName}</Text>
        </View>
      </View>
    );
  };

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
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('fantasy.gameweek')} {currentGameweek} {t('fantasy.points')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Summary Stats - 4 column grid */}
        <View style={styles.summaryWrap}>
          <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.summaryCol}>
              <Text style={[styles.summaryValue, styles.summaryValuePrimary, { color: colors.primary }]}>{totalPts}</Text>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('fantasy.totalPts').split(' ')[0] || 'TOTAL'}</Text>
            </View>
            <View style={[styles.summaryCol, styles.summaryColBorder, { borderLeftColor: colors.borderLight }]}>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{gwAverage}</Text>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('fantasy.average').toUpperCase().slice(0, 3)}</Text>
            </View>
            <View style={[styles.summaryCol, styles.summaryColBorder, { borderLeftColor: colors.borderLight }]}>
              <Text style={[styles.summaryValue, { color: colors.text }]}>{gwHighest}</Text>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('fantasy.highest').toUpperCase().slice(0, 4)}</Text>
            </View>
            <View style={[styles.summaryCol, styles.summaryColBorder, { borderLeftColor: colors.borderLight }]}>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {teamData?.overall_rank ? (teamData.overall_rank > 999 ? `${(teamData.overall_rank / 1000).toFixed(1)}k` : teamData.overall_rank) : '-'}
              </Text>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>{t('fantasy.rank').toUpperCase()}</Text>
            </View>
          </View>
        </View>

        {/* Pitch View */}
        <View style={styles.pitchWrap}>
          <LinearGradient
            colors={['#15803d', '#166534']}
            style={styles.pitchBg}
          >
            {/* Pitch decorations */}
            <View style={styles.pitchMidline} />
            <View style={styles.pitchCircle} />
            <View style={styles.pitchBoxTop} />
            <View style={styles.pitchBoxBottom} />

            {/* Formation rows: GK at bottom, FWD at top */}
            <View style={styles.pitchFormation}>
              <View style={styles.pitchRow}>
                {pitchRows.fwd.map(renderPitchPlayer)}
              </View>
              <View style={styles.pitchRow}>
                {pitchRows.mid.map(renderPitchPlayer)}
              </View>
              <View style={styles.pitchRow}>
                {pitchRows.def.map(renderPitchPlayer)}
              </View>
              <View style={styles.pitchRow}>
                {pitchRows.gk.map(renderPitchPlayer)}
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* Bonus Points Section */}
        {bonusPlayers.length > 0 && (
          <View style={styles.sectionWrap}>
            <View style={[styles.bonusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.bonusHeader}>
                <Ionicons name="star" size={18} color={colors.warning} />
                <Text style={[styles.bonusTitle, { color: colors.text }]}>{t('fantasy.bonusPointsTitle')}</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bonusScroll}>
                {bonusPlayers.map((bp) => (
                  <View key={bp.id} style={[styles.bonusItem, { backgroundColor: colors.background }]}>
                    <View style={styles.bonusAvatarWrap}>
                      {bp.imagePath ? (
                        <Image source={{ uri: bp.imagePath }} style={[styles.bonusAvatar, { borderColor: colors.border }]} />
                      ) : (
                        <View style={[styles.bonusAvatar, { backgroundColor: colors.borderLight, borderColor: colors.border }]}>
                          <Ionicons name="person" size={16} color={colors.textSecondary} />
                        </View>
                      )}
                      <View style={[styles.bpsBadge, { backgroundColor: colors.warning }]}>
                        <Text style={styles.bpsText}>{bp.bonusPts}</Text>
                      </View>
                    </View>
                    <View style={styles.bonusInfo}>
                      <Text style={[styles.bonusName, { color: colors.text }]}>{bp.lastName}</Text>
                      <Text style={[styles.bonusBps, { color: colors.textSecondary }]}>{bp.bps} BPS</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        )}

        {/* Breakdown */}
        <View style={styles.sectionWrap}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('fantasy.breakdown')}</Text>
          <View style={[styles.breakdownCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {breakdownSorted.map((player, idx) => {
              const barColor = getBarColor(player.gwPoints, player.isCaptain, colors);
              return (
                <Pressable
                  key={player.id}
                  style={[
                    styles.breakdownRow,
                    idx < breakdownSorted.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
                  ]}
                  accessibilityLabel={`${player.lastName} ${player.displayPts} ${t('common.pts')}`}
                  accessibilityRole="button"
                >
                  <View style={styles.breakdownLeft}>
                    <View style={[styles.breakdownBar, { backgroundColor: barColor }]} />
                    <View>
                      <View style={styles.breakdownNameRow}>
                        <Text style={[styles.breakdownName, { color: colors.text }]}>{player.lastName}</Text>
                        {player.isCaptain && (
                          <View style={[styles.captainBadge, { backgroundColor: colors.primary }]}>
                            <Text style={styles.captainBadgeText}>C</Text>
                          </View>
                        )}
                        {player.isVice && (
                          <View style={[styles.viceBadge, { backgroundColor: isDark ? colors.card : colors.borderLight }]}>
                            <Text style={[styles.viceBadgeText, { color: colors.textSecondary }]}>V</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.breakdownMeta, { color: colors.textSecondary }]}>
                        {player.team.shortName || player.team.initials} {'\u2022'} {posLabel(player.position)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.breakdownRight}>
                    <View style={styles.breakdownPtsCol}>
                      <Text style={[styles.breakdownPts, { color: colors.text }]}>{player.displayPts}</Text>
                      {player.isCaptain && (
                        <Text style={[styles.breakdownBonus, { color: colors.primary }]}>x2</Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Bench */}
        {bench.length > 0 && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary, opacity: 0.75 }]}>{t('fantasy.bench')}</Text>
            <View style={[styles.breakdownCard, { backgroundColor: colors.surface, borderColor: colors.border, opacity: 0.6 }]}>
              {bench.map((player, idx) => (
                <Pressable
                  key={player.id}
                  style={[
                    styles.breakdownRow,
                    idx < bench.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
                  ]}
                  accessibilityLabel={`${player.lastName} ${player.gwPoints} ${t('common.pts')} ${t('fantasy.bench')}`}
                  accessibilityRole="button"
                >
                  <View style={styles.breakdownLeft}>
                    <View style={[styles.breakdownBar, { backgroundColor: colors.borderLight }]} />
                    <View>
                      <Text style={[styles.breakdownName, { color: colors.text }]}>{player.lastName}</Text>
                      <Text style={[styles.breakdownMeta, { color: colors.textSecondary }]}>
                        {posLabel(player.position)} {'\u2022'} {player.gwPoints} {t('common.pts')}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.breakdownRight}>
                    <Text style={[styles.breakdownPts, { color: colors.textSecondary }]}>{player.gwPoints}</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.borderLight} />
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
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

  /* Summary Stats */
  summaryWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  summaryCard: {
    flexDirection: 'row',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  summaryColBorder: {
    borderLeftWidth: 1,
  },
  summaryValue: {
    ...typography.headlineSmall,
    fontWeight: '600',
  },
  summaryValuePrimary: {
    ...typography.headline,
  },
  summaryLabel: {
    ...typography.overline,
    fontWeight: '600',
    fontFamily: fontFamily.bodySemiBold,
    letterSpacing: 0.5,
  },

  /* Pitch */
  pitchWrap: { paddingHorizontal: spacing.md, marginTop: spacing.md },
  pitchBg: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2,
    borderColor: '#15803d',
  },
  pitchMidline: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  pitchCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 80,
    height: 80,
    borderRadius: borderRadius.full,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    marginLeft: -40,
    marginTop: -40,
  },
  pitchBoxTop: {
    position: 'absolute',
    top: 0,
    left: '30%',
    width: '40%',
    height: 40,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  pitchBoxBottom: {
    position: 'absolute',
    bottom: 0,
    left: '30%',
    width: '40%',
    height: 40,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  pitchFormation: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
  },
  pitchRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },

  /* Pitch Player */
  pitchPlayer: {
    alignItems: 'center',
    width: 64,
  },
  pitchAvatarWrap: {
    position: 'relative',
  },
  pitchAvatar: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captainOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captainText: {
    ...typography.labelSmall,
    color: '#FFFFFF',
    textTransform: 'none',
  },
  viceOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viceText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
  },
  pitchPtsBadge: {
    position: 'absolute',
    top: -spacing.xs,
    right: -spacing.xs,
    width: 20,
    height: 20,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  pitchPtsText: {
    ...typography.overline,
    color: '#FFFFFF',
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
    textTransform: 'none',
    letterSpacing: 0,
  },
  pitchNameBadge: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: spacing.xs,
  },
  pitchNameText: {
    ...typography.overline,
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
    textTransform: 'none',
    letterSpacing: 0,
  },

  /* Bonus Section */
  sectionWrap: { paddingHorizontal: spacing.md, marginTop: spacing.md },
  bonusCard: {
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
  },
  bonusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm + 4,
  },
  bonusTitle: {
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
  },
  bonusScroll: {
    gap: spacing.md,
  },
  bonusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    minWidth: 140,
  },
  bonusAvatarWrap: {
    position: 'relative',
  },
  bonusAvatar: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bpsBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: spacing.md,
    height: spacing.md,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bpsText: {
    ...typography.overline,
    color: '#FFFFFF',
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
    textTransform: 'none',
    letterSpacing: 0,
  },
  bonusInfo: {
    flex: 1,
  },
  bonusName: {
    ...typography.labelSmall,
    textTransform: 'none',
  },
  bonusBps: {
    ...typography.overline,
    marginTop: 2,
    textTransform: 'none',
    letterSpacing: 0,
  },

  /* Breakdown */
  sectionTitle: {
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  breakdownCard: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.sm + 4,
  },
  breakdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    flex: 1,
  },
  breakdownBar: {
    width: 4,
    height: 32,
    borderRadius: 2,
  },
  breakdownNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  breakdownName: {
    ...typography.label,
  },
  captainBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: 2,
  },
  captainBadgeText: {
    ...typography.overline,
    color: '#FFFFFF',
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
    textTransform: 'none',
    letterSpacing: 0,
  },
  viceBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: 2,
  },
  viceBadgeText: {
    ...typography.overline,
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
    textTransform: 'none',
    letterSpacing: 0,
  },
  breakdownMeta: {
    ...typography.caption,
    marginTop: 2,
  },
  breakdownRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
  },
  breakdownPtsCol: {
    alignItems: 'flex-end',
  },
  breakdownPts: {
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
  },
  breakdownBonus: {
    ...typography.overline,
    fontWeight: '600',
    fontFamily: fontFamily.bodySemiBold,
    textTransform: 'none',
    letterSpacing: 0,
  },
});

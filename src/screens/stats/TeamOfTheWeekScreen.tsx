import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import { supabase } from '../../services/supabase';
import { BOTOLA_TEAMS } from '../../data/teams';
import type { StatsStackParamList } from '../../core/StatsStack';

type Props = NativeStackScreenProps<StatsStackParamList, 'TeamOfTheWeek'>;

interface TOTWPlayer {
  player_id: number;
  player_name: string;
  team_short: string;
  team_color: string;
  position: string;
  photo_url: string | null;
  rating: number;
}

// 4-3-3 formation layout positions (percentages of pitch area)
const FORMATION: Record<string, { row: number; cols: number[] }> = {
  GK: { row: 0, cols: [50] },
  DEF: { row: 1, cols: [15, 38, 62, 85] },
  MID: { row: 2, cols: [20, 50, 80] },
  FWD: { row: 3, cols: [20, 50, 80] },
};

const POSITION_ORDER = ['GK', 'DEF', 'MID', 'FWD'];
const FORMATION_COUNTS: Record<string, number> = { GK: 1, DEF: 4, MID: 3, FWD: 3 };

function ratingColor(rating: number, colors: any): string {
  if (rating >= 81) return colors.ratingExcellent;
  if (rating >= 61) return colors.ratingGood;
  if (rating >= 41) return colors.ratingMedium;
  return colors.ratingLow;
}

function mapPosition(pos: string): string {
  const p = pos?.toUpperCase() || '';
  if (p.includes('GOAL') || p === 'GK' || p === 'GKP') return 'GK';
  if (p.includes('DEF') || p === 'CB' || p === 'LB' || p === 'RB') return 'DEF';
  if (p.includes('MID') || p === 'CM' || p === 'DM' || p === 'AM' || p === 'LM' || p === 'RM') return 'MID';
  if (p.includes('FOR') || p.includes('ATT') || p === 'FWD' || p === 'ST' || p === 'LW' || p === 'RW') return 'FWD';
  return 'MID'; // fallback
}

function PitchPlayer({ player, colors }: { player: TOTWPlayer; colors: any }) {
  return (
    <View style={styles.pitchPlayer}>
      {player.photo_url ? (
        <Image source={{ uri: player.photo_url }} style={styles.pitchAvatar} />
      ) : (
        <View style={[styles.pitchAvatarPlaceholder, { backgroundColor: player.team_color }]}>
          <Text style={styles.pitchAvatarInitial}>{player.player_name[0]}</Text>
        </View>
      )}
      <View style={[styles.pitchRatingBadge, { backgroundColor: ratingColor(player.rating, colors) }]}>
        <Text style={styles.pitchRatingText}>{player.rating}</Text>
      </View>
      <Text style={styles.pitchName} numberOfLines={1}>{player.player_name.split(' ').pop()}</Text>
      <Text style={styles.pitchTeam}>{player.team_short}</Text>
    </View>
  );
}

export function TeamOfTheWeekScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [bestXI, setBestXI] = useState<TOTWPlayer[]>([]);
  const [honourable, setHonourable] = useState<TOTWPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gameweek, setGameweek] = useState<number | null>(null);
  const [maxGameweek, setMaxGameweek] = useState<number | null>(null);

  const fetchTOTW = useCallback(async (gw?: number | null) => {
    try {
      setError(null);

      if (gw === undefined || gw === null) {
        const { data: latest } = await supabase
          .from('player_ratings')
          .select('gameweek')
          .order('gameweek', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!latest) {
          setBestXI([]);
          setHonourable([]);
          setLoading(false);
          return;
        }
        gw = latest.gameweek as number;
        setGameweek(gw);
        setMaxGameweek(gw);
      }

      // Fetch all ratings for this gameweek (enough for best XI + honourable)
      const { data, error: fetchError } = await supabase
        .from('player_ratings')
        .select('player_id, rating, players!inner(name, firstname, lastname, team_id, position, photo_url)')
        .eq('gameweek', gw)
        .order('rating', { ascending: false })
        .limit(50);

      if (fetchError) throw fetchError;

      const allPlayers: TOTWPlayer[] = (data || []).map((row: any) => {
        const p = row.players;
        const team = BOTOLA_TEAMS.find((tm) => String(tm.id) === String(p.team_id));
        return {
          player_id: row.player_id,
          player_name: p.firstname && p.lastname ? `${p.firstname} ${p.lastname}` : p.name,
          team_short: team?.shortName || '???',
          team_color: team?.color || '#999',
          position: mapPosition(p.position || ''),
          photo_url: p.photo_url,
          rating: Math.round(row.rating),
        };
      });

      // Pick best XI in 4-3-3 formation
      const picked = new Set<number>();
      const xi: TOTWPlayer[] = [];

      for (const pos of POSITION_ORDER) {
        const count = FORMATION_COUNTS[pos];
        const candidates = allPlayers.filter((p) => p.position === pos && !picked.has(p.player_id));
        const selected = candidates.slice(0, count);
        selected.forEach((p) => {
          xi.push(p);
          picked.add(p.player_id);
        });
        // If not enough players for this position, fill with next best regardless
        if (selected.length < count) {
          const remaining = allPlayers.filter((p) => !picked.has(p.player_id));
          const fill = remaining.slice(0, count - selected.length);
          fill.forEach((p) => {
            xi.push({ ...p, position: pos });
            picked.add(p.player_id);
          });
        }
      }

      setBestXI(xi);

      // Honourable mentions: next 5 best not in XI
      const mentions = allPlayers.filter((p) => !picked.has(p.player_id)).slice(0, 5);
      setHonourable(mentions);
    } catch (e: any) {
      setError(e.message || 'Failed to load Team of the Week');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchTOTW();
  }, [fetchTOTW]);

  function changeGameweek(delta: number) {
    const next = (gameweek ?? 1) + delta;
    if (next < 1 || (maxGameweek && next > maxGameweek)) return;
    setGameweek(next);
    setLoading(true);
    fetchTOTW(next);
  }

  function onRefresh() {
    setRefreshing(true);
    fetchTOTW(gameweek);
  }

  // Group best XI by position for pitch rendering
  const grouped: Record<string, TOTWPlayer[]> = {};
  for (const pos of POSITION_ORDER) {
    grouped[pos] = bestXI.filter((p) => p.position === pos);
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('stats.teamOfTheWeek')} showBack onBack={() => navigation.goBack()} />

      {/* Gameweek selector */}
      <View style={[styles.gwSelector, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          onPress={() => changeGameweek(-1)}
          disabled={!gameweek || gameweek <= 1}
          style={styles.gwArrow}
        >
          <Ionicons name="chevron-back" size={22} color={!gameweek || gameweek <= 1 ? colors.border : colors.primaryAccent} />
        </TouchableOpacity>
        <Text style={[styles.gwText, { color: colors.text }]}>
          {gameweek ? t('stats.matchweek', { week: gameweek }) : t('common.loading')}
        </Text>
        <TouchableOpacity
          onPress={() => changeGameweek(1)}
          disabled={!gameweek || !maxGameweek || gameweek >= maxGameweek}
          style={styles.gwArrow}
        >
          <Ionicons
            name="chevron-forward"
            size={22}
            color={!gameweek || !maxGameweek || gameweek >= maxGameweek ? colors.border : colors.primaryAccent}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} color={colors.primaryAccent} size="large" />
      ) : error ? (
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      ) : bestXI.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="people-outline" size={48} color={colors.primaryAccent} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('stats.noTotwYet')}</Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>{t('stats.noTotwMessage')}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
          }
        >
          {/* Pitch view */}
          <View style={[styles.pitch, { backgroundColor: colors.ratingGood + '18' }]}>
            <View style={[styles.pitchLine, { borderColor: colors.ratingGood + '40' }]} />
            <View style={[styles.pitchCircle, { borderColor: colors.ratingGood + '40' }]} />

            {/* Forwards (top of pitch) */}
            <View style={styles.pitchRowWide}>
              {grouped.FWD.map((p) => (
                <PitchPlayer key={p.player_id} player={p} colors={colors} />
              ))}
            </View>

            {/* Midfielders */}
            <View style={styles.pitchRowWide}>
              {grouped.MID.map((p) => (
                <PitchPlayer key={p.player_id} player={p} colors={colors} />
              ))}
            </View>

            {/* Defenders */}
            <View style={styles.pitchRowFull}>
              {grouped.DEF.map((p) => (
                <PitchPlayer key={p.player_id} player={p} colors={colors} />
              ))}
            </View>

            {/* Goalkeeper */}
            <View style={styles.pitchRowCenter}>
              {grouped.GK.map((p) => (
                <PitchPlayer key={p.player_id} player={p} colors={colors} />
              ))}
            </View>
          </View>

          {/* Honourable mentions */}
          {honourable.length > 0 && (
            <>
              <Text style={[styles.mentionsTitle, { color: colors.text }]}>{t('stats.honourableMentions')}</Text>
              {honourable.map((p, i) => (
                <View key={p.player_id} style={[styles.mentionRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                  <Text style={[styles.mentionRank, { color: colors.textSecondary }]}>{i + 12}</Text>
                  {p.photo_url ? (
                    <Image source={{ uri: p.photo_url }} style={styles.mentionAvatar} />
                  ) : (
                    <View style={[styles.mentionAvatarPh, { backgroundColor: p.team_color }]}>
                      <Text style={styles.mentionInitial}>{p.player_name[0]}</Text>
                    </View>
                  )}
                  <View style={styles.mentionInfo}>
                    <Text style={[styles.mentionName, { color: colors.text }]} numberOfLines={1}>{p.player_name}</Text>
                    <Text style={[styles.mentionMeta, { color: colors.textSecondary }]}>{p.team_short} · {p.position}</Text>
                  </View>
                  <View style={[styles.mentionBadge, { backgroundColor: ratingColor(p.rating, colors) }]}>
                    <Text style={styles.mentionRating}>{p.rating}</Text>
                  </View>
                </View>
              ))}
            </>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gwSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  gwArrow: { padding: spacing.sm },
  gwText: { ...typography.label, marginHorizontal: spacing.md },
  loader: { flex: 1, justifyContent: 'center' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  errorText: { ...typography.body, marginTop: spacing.sm, textAlign: 'center' },
  emptyTitle: { ...typography.headlineSmall, marginTop: spacing.md },
  emptySubtitle: { ...typography.bodySmall, marginTop: spacing.xs, textAlign: 'center' },
  scrollContent: { paddingTop: spacing.sm },

  // Pitch
  pitch: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
    overflow: 'hidden',
  },
  pitchLine: {
    position: 'absolute',
    top: '50%',
    left: spacing.md,
    right: spacing.md,
    height: 0,
    borderTopWidth: 1,
  },
  pitchCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 60,
    height: 60,
    marginLeft: -30,
    marginTop: -30,
    borderRadius: 30,
    borderWidth: 1,
  },
  pitchRowWide: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginBottom: spacing.md,
  },
  pitchRowFull: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginBottom: spacing.md,
  },
  pitchRowCenter: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  pitchPlayer: {
    alignItems: 'center',
    width: 70,
  },
  pitchAvatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#FFF' },
  pitchAvatarPlaceholder: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF' },
  pitchAvatarInitial: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  pitchRatingBadge: {
    position: 'absolute',
    top: 32,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF',
  },
  pitchRatingText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  pitchName: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  pitchTeam: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 9,
    fontWeight: '500',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },

  // Honourable mentions
  mentionsTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  mentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  mentionRank: { ...typography.label, width: 28, textAlign: 'center' },
  mentionAvatar: { width: 32, height: 32, borderRadius: 16 },
  mentionAvatarPh: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  mentionInitial: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  mentionInfo: { flex: 1, marginLeft: spacing.sm },
  mentionName: { ...typography.label, fontSize: 13 },
  mentionMeta: { fontSize: 11 },
  mentionBadge: { width: 34, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  mentionRating: { color: '#FFF', fontWeight: '700', fontSize: 14 },

  bottomSpacer: { height: spacing.xxl },
});

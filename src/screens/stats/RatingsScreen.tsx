import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { Header } from '../../components/common';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { typography, spacing, borderRadius } from '../../core/theme';
import { supabase } from '../../services/supabase';
import { BOTOLA_TEAMS } from '../../data/teams';
import type { StatsStackParamList } from '../../core/StatsStack';

type Props = NativeStackScreenProps<StatsStackParamList, 'Ratings'>;

interface RatedPlayer {
  player_id: number;
  player_name: string;
  team_id: number;
  team_short: string;
  team_color: string;
  position: string;
  photo_url: string | null;
  rating: number;
  components: {
    attacking: number;
    defending: number;
    possession: number;
    discipline: number;
  } | null;
}

function ratingColor(rating: number, colors: any): string {
  if (rating >= 81) return colors.ratingExcellent;
  if (rating >= 61) return colors.ratingGood;
  if (rating >= 41) return colors.ratingMedium;
  return colors.ratingLow;
}

function ComponentBar({ label, value, colors }: { label: string; value: number; colors: any }) {
  return (
    <View style={styles.compRow} accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.compLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={[styles.compBarBg, { backgroundColor: colors.borderLight }]}>
        <View
          style={[
            styles.compBarFill,
            { width: `${Math.min(value, 100)}%`, backgroundColor: ratingColor(value, colors) },
          ]}
        />
      </View>
      <Text style={[styles.compValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function LoadingSkeleton() {
  return (
    <View style={styles.skeletonContainer}>
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </View>
  );
}

export function RatingsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [players, setPlayers] = useState<RatedPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gameweek, setGameweek] = useState<number | null>(null);
  const [maxGameweek, setMaxGameweek] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const fetchRatings = useCallback(async (gw?: number | null) => {
    try {
      setError(null);

      // First find the latest gameweek with ratings if none specified
      if (gw === undefined || gw === null) {
        const { data: latest } = await supabase
          .from('player_ratings')
          .select('gameweek')
          .order('gameweek', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!latest) {
          setPlayers([]);
          setLoading(false);
          return;
        }
        gw = latest.gameweek as number;
        setGameweek(gw);
        setMaxGameweek(gw);
      }

      // Fetch top 20 ratings for this gameweek
      const { data, error: fetchError } = await supabase
        .from('player_ratings')
        .select('player_id, rating, components, players!inner(name, firstname, lastname, team_id, position, photo_url)')
        .eq('gameweek', gw)
        .order('rating', { ascending: false })
        .limit(20);

      if (fetchError) throw fetchError;

      const mapped: RatedPlayer[] = (data || []).map((row: any) => {
        const p = row.players;
        const team = BOTOLA_TEAMS.find((t) => String(t.id) === String(p.team_id));
        return {
          player_id: row.player_id,
          player_name: p.firstname && p.lastname ? `${p.firstname} ${p.lastname}` : p.name,
          team_id: p.team_id,
          team_short: team?.shortName || '???',
          team_color: team?.color || '#999',
          position: p.position || '?',
          photo_url: p.photo_url,
          rating: Math.round(row.rating),
          components: row.components,
        };
      });

      setPlayers(mapped);
    } catch (e: any) {
      setError(e.message || 'Failed to load ratings');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRatings();
  }, [fetchRatings]);

  function changeGameweek(delta: number) {
    const next = (gameweek ?? 1) + delta;
    if (next < 1 || (maxGameweek && next > maxGameweek)) return;
    setGameweek(next);
    setLoading(true);
    setExpandedId(null);
    fetchRatings(next);
  }

  function onRefresh() {
    setRefreshing(true);
    fetchRatings(gameweek);
  }

  function handleRetry() {
    setLoading(true);
    setError(null);
    fetchRatings(gameweek);
  }

  function renderPlayer({ item, index }: { item: RatedPlayer; index: number }) {
    const expanded = expandedId === item.player_id;
    return (
      <TouchableOpacity
        style={[styles.playerRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        activeOpacity={0.7}
        onPress={() => setExpandedId(expanded ? null : item.player_id)}
        accessibilityLabel={`${item.player_name}, ${item.team_short}, rating ${item.rating}, ranked ${index + 1}`}
        accessibilityRole="button"
        accessibilityHint={expanded ? 'Collapse rating breakdown' : 'Expand to see rating breakdown'}
      >
        <View style={styles.playerMain}>
          <Text style={[styles.rank, { color: colors.textSecondary }]}>{index + 1}</Text>
          <PlayerPhoto
            imageUrl={item.photo_url || undefined}
            playerName={item.player_name}
            size={36}
            teamColor={item.team_color}
          />
          <View style={styles.playerInfo}>
            <Text style={[styles.playerName, { color: colors.text }]} numberOfLines={1}>
              {item.player_name}
            </Text>
            <View style={styles.playerMeta}>
              <View style={[styles.teamDot, { backgroundColor: item.team_color }]} />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>{item.team_short}</Text>
              <Text style={[styles.metaText, { color: colors.textSecondary }]}> · {item.position}</Text>
            </View>
          </View>
          <View
            style={[styles.ratingBadge, { backgroundColor: ratingColor(item.rating, colors) }]}
            accessibilityLabel={`Rating: ${item.rating}`}
          >
            <Text style={[styles.ratingText, { color: colors.textWhite }]}>{item.rating}</Text>
          </View>
        </View>

        {expanded && item.components && (
          <View style={[styles.breakdown, { borderTopColor: colors.borderLight }]}>
            <ComponentBar label={t('stats.attacking')} value={Math.round(item.components.attacking)} colors={colors} />
            <ComponentBar label={t('stats.defending')} value={Math.round(item.components.defending)} colors={colors} />
            <ComponentBar label={t('stats.possession')} value={Math.round(item.components.possession)} colors={colors} />
            <ComponentBar label={t('stats.discipline')} value={Math.round(item.components.discipline)} colors={colors} />
          </View>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('stats.ratings')} showBack onBack={() => navigation.goBack()} />

      {/* Gameweek selector */}
      <View
        style={[styles.gwSelector, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
        accessibilityLabel={gameweek ? `Matchweek ${gameweek}` : 'Loading matchweek'}
      >
        <TouchableOpacity
          onPress={() => changeGameweek(-1)}
          disabled={!gameweek || gameweek <= 1}
          style={styles.gwArrow}
          accessibilityLabel="Previous matchweek"
          accessibilityRole="button"
          accessibilityState={{ disabled: !gameweek || gameweek <= 1 }}
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={!gameweek || gameweek <= 1 ? colors.border : colors.primaryAccent}
          />
        </TouchableOpacity>
        <Text style={[styles.gwText, { color: colors.text }]}>
          {gameweek ? t('stats.matchweek', { week: gameweek }) : t('common.loading')}
        </Text>
        <TouchableOpacity
          onPress={() => changeGameweek(1)}
          disabled={!gameweek || !maxGameweek || gameweek >= maxGameweek}
          style={styles.gwArrow}
          accessibilityLabel="Next matchweek"
          accessibilityRole="button"
          accessibilityState={{ disabled: !gameweek || !maxGameweek || gameweek >= maxGameweek }}
        >
          <Ionicons
            name="chevron-forward"
            size={22}
            color={!gameweek || !maxGameweek || gameweek >= maxGameweek ? colors.border : colors.primaryAccent}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <View style={styles.centered} accessibilityLabel="Error loading ratings">
          <Ionicons name="alert-circle-outline" size={40} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { borderColor: colors.error }]}
            onPress={handleRetry}
            activeOpacity={0.7}
            accessibilityLabel="Retry loading ratings"
            accessibilityRole="button"
          >
            <Ionicons name="refresh-outline" size={16} color={colors.error} />
            <Text style={[styles.retryText, { color: colors.error }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : players.length === 0 ? (
        <EmptyState
          icon="star-outline"
          title={t('stats.noRatingsYet')}
          message={t('stats.noRatingsMessage')}
        />
      ) : (
        <FlatList
          data={players}
          keyExtractor={(p) => String(p.player_id)}
          renderItem={renderPlayer}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primaryAccent}
              colors={[colors.primaryAccent]}
            />
          }
        />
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
  gwArrow: {
    padding: spacing.sm,
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gwText: { ...typography.label, marginHorizontal: spacing.md },
  skeletonContainer: { flex: 1, paddingTop: spacing.sm },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  errorText: { ...typography.body, textAlign: 'center' },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    marginTop: spacing.sm,
    minHeight: 48,
  },
  retryText: { ...typography.label },
  list: { paddingVertical: spacing.sm },
  playerRow: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  playerMain: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  rank: { ...typography.label, width: 28, textAlign: 'center' },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontWeight: '700', fontSize: 14 },
  playerInfo: { flex: 1, marginLeft: spacing.sm },
  playerName: { ...typography.label },
  playerMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  teamDot: { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  metaText: { ...typography.bodySmall },
  ratingBadge: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingText: { fontWeight: '700', fontSize: 16 },
  breakdown: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  compRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  compLabel: { ...typography.bodySmall, width: 80 },
  compBarBg: { flex: 1, height: 6, borderRadius: 3, marginHorizontal: spacing.sm },
  compBarFill: { height: 6, borderRadius: 3 },
  compValue: { ...typography.label, width: 28, textAlign: 'right' },
});

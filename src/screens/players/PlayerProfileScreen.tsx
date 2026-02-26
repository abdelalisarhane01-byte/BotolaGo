import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { TeamLogo } from '../../components/league/TeamLogo';
import { spacing } from '../../core/theme';
import { usePlayerDetail, useFixtures } from '../../hooks/useFootballData';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'PlayerProfile'>;

const PRIMARY = '#0055FF';
const SECONDARY_DARK = '#001133';

/* ─── Form circle color ─── */
function formCircleColor(rating: number): string {
  if (rating >= 70) return '#16a34a';
  if (rating >= 60) return '#f59e0b';
  if (rating > 0) return '#ef4444';
  return '#9ca3af';
}

/* ─── Stat Row ─── */
function StatRow({ label, value, icon, colors }: {
  label: string;
  value: string | number;
  icon?: 'yellow' | 'red';
  colors: any;
}) {
  return (
    <View style={[styles.statRow, { borderBottomColor: colors.borderLight }]}>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={styles.statRowRight}>
        {icon === 'yellow' && <View style={[styles.cardRect, { backgroundColor: '#facc15' }]} />}
        {icon === 'red' && <View style={[styles.cardRect, { backgroundColor: '#ef4444' }]} />}
        <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

export function PlayerProfileScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { player, loading, error } = usePlayerDetail(route.params.playerId);
  const { fixtures } = useFixtures();

  // Fantasy card data
  const [fantasyPrice, setFantasyPrice] = useState<number | null>(null);
  const [ownership, setOwnership] = useState<number>(0);
  const [isInSquad, setIsInSquad] = useState(false);

  // Form guide: real ratings per GW
  const [formRatingsData, setFormRatingsData] = useState<{ gameweek: number; rating: number }[]>([]);

  // Upcoming fixtures
  const [upcomingFixtures, setUpcomingFixtures] = useState<{ gw: number; opponent: string; isHome: boolean; difficulty: number }[]>([]);

  useEffect(() => {
    if (!player) return;
    const playerId = Number(route.params.playerId);

    // Fetch fantasy card data
    (async () => {
      // Price from players table
      const { data: playerRow } = await supabase
        .from('players')
        .select('fantasy_price')
        .eq('id', playerId)
        .maybeSingle();
      setFantasyPrice(playerRow?.fantasy_price ?? null);

      // Ownership %
      const { data: teams } = await supabase
        .from('fantasy_teams')
        .select('player_ids')
        .eq('season_id', BOTOLA_SEASON_ID);
      if (teams && teams.length > 0) {
        const count = teams.filter((t: any) => (t.player_ids || []).includes(playerId)).length;
        setOwnership(Math.round((count / teams.length) * 100));
      }

      // Is player in current user's squad?
      if (user) {
        const { data: myTeam } = await supabase
          .from('fantasy_teams')
          .select('player_ids')
          .eq('user_id', user.id)
          .eq('season_id', BOTOLA_SEASON_ID)
          .maybeSingle();
        if (myTeam) {
          setIsInSquad((myTeam.player_ids || []).includes(playerId));
        }
      }
    })();

    // Fetch form guide (last 5 GW ratings)
    (async () => {
      const { data: ratings } = await supabase
        .from('player_ratings')
        .select('gameweek, rating')
        .eq('player_id', playerId)
        .order('gameweek', { ascending: false })
        .limit(5);
      if (ratings && ratings.length > 0) {
        setFormRatingsData(ratings.reverse().map((r: any) => ({
          gameweek: r.gameweek || 0,
          rating: Math.round(r.rating || 0),
        })));
      }
    })();

    // Fetch upcoming fixtures
    if (fixtures && player.team) {
      const teamId = Number(player.team.id);
      const now = new Date();
      const upcoming = fixtures
        .filter((f: any) => {
          const kickoff = new Date(f.date);
          return kickoff > now && (f.homeTeamId === teamId || f.awayTeamId === teamId);
        })
        .slice(0, 5)
        .map((f: any, idx: number) => {
          const isHome = f.homeTeamId === teamId;
          return {
            gw: idx + 1,
            opponent: isHome ? (f.awayTeam?.shortName || f.awayTeam?.name || '?') : (f.homeTeam?.shortName || f.homeTeam?.name || '?'),
            isHome,
            difficulty: isHome ? 3 : 4, // simplified FDR
          };
        });
      setUpcomingFixtures(upcoming);
    }
  }, [player, user, fixtures, route.params.playerId]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>{t('players.loadingPlayers')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !player) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <View style={styles.headerOverlay}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error || 'Player not found'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const s = player.stats;

  const handleAddToSquad = async () => {
    if (!user) {
      Alert.alert(t('common.error'), t('player.signInRequired') || 'Sign in to manage your squad');
      return;
    }
    // Navigate to CreateTeam screen with this player pre-selected
    (navigation as any).navigate('FantasyHub');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>

        {/* 1. Hero section */}
        <LinearGradient
          colors={[PRIMARY, SECONDARY_DARK]}
          style={styles.hero}
        >
          {/* Header overlay */}
          <View style={styles.headerOverlay}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerBtn}>
              <Ionicons name="share-outline" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Player photo + team badge */}
          <View style={styles.heroPhotoOuter}>
            <View style={styles.heroPhotoWrap}>
              <PlayerPhoto
                imageUrl={player.imagePath || undefined}
                playerName={`${player.firstName} ${player.lastName}`}
                size={96}
                teamColor={player.team?.color}
              />
            </View>
            <View style={styles.teamLogoBadge}>
              <TeamLogo team={player.team} size={24} />
            </View>
          </View>

          {/* Name */}
          <Text style={styles.heroName}>{player.firstName} {player.lastName}</Text>
          <Text style={styles.heroTeam}>{player.team.name}</Text>

          {/* Pills row */}
          <View style={styles.heroPills}>
            <View style={styles.heroPill}>
              <Text style={styles.heroPillText}>{player.position}</Text>
            </View>
            <View style={styles.heroPill}>
              <Text style={styles.heroPillText}>{player.nationality || '—'}</Text>
            </View>
            <View style={styles.heroPill}>
              <Text style={styles.heroPillText}>#{player.jerseyNumber || '—'}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* 2. Key Stats Row */}
        <View style={[styles.keyStatsCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={styles.keyStatCol}>
            <Text style={[styles.keyStatLabel, { color: colors.textSecondary }]}>{t('player.apps')}</Text>
            <Text style={[styles.keyStatValue, { color: colors.text }]}>{s.appearances}</Text>
          </View>
          <View style={[styles.keyStatDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.keyStatCol}>
            <Text style={[styles.keyStatLabel, { color: colors.textSecondary }]}>{t('player.goals')}</Text>
            <Text style={[styles.keyStatValue, { color: colors.text }]}>{s.goals}</Text>
          </View>
          <View style={[styles.keyStatDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.keyStatCol}>
            <Text style={[styles.keyStatLabel, { color: colors.textSecondary }]}>{t('player.assists')}</Text>
            <Text style={[styles.keyStatValue, { color: colors.text }]}>{s.assists}</Text>
          </View>
          <View style={[styles.keyStatDivider, { backgroundColor: colors.borderLight }]} />
          <View style={styles.keyStatCol}>
            <Text style={[styles.keyStatLabel, { color: colors.textSecondary }]}>{t('player.rating')}</Text>
            <View style={[styles.ratingPill, { backgroundColor: '#16a34a20' }]}>
              <Text style={[styles.ratingPillText, { color: '#16a34a' }]}>
                {player.rating || '—'}
              </Text>
            </View>
          </View>
        </View>

        {/* 3. Fantasy Card */}
        <View style={[styles.fantasyCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={[styles.fantasyCardHeader, { backgroundColor: colors.borderLight, borderBottomColor: colors.borderLight }]}>
            <View style={styles.fantasyCardHeaderLeft}>
              <Ionicons name="people" size={18} color={PRIMARY} />
              <Text style={[styles.fantasyCardTitle, { color: colors.text }]}>Fantasy</Text>
            </View>
            {isInSquad && (
              <View style={[styles.gwBadge, { backgroundColor: '#16a34a20' }]}>
                <Text style={[styles.gwBadgeText, { color: '#16a34a' }]}>{t('player.inSquad') || 'In Squad'}</Text>
              </View>
            )}
          </View>
          <View style={styles.fantasyStatsRow}>
            <View style={styles.fantasyStat}>
              <Text style={[styles.fantasyStatLabel, { color: colors.textSecondary }]}>{t('player.price')}</Text>
              <Text style={[styles.fantasyStatValue, { color: colors.text }]}>
                {fantasyPrice != null ? `${fantasyPrice.toFixed(1)}M` : '—'}
              </Text>
            </View>
            <View style={styles.fantasyStat}>
              <Text style={[styles.fantasyStatLabel, { color: colors.textSecondary }]}>{t('player.owned')}</Text>
              <Text style={[styles.fantasyStatValue, { color: colors.text }]}>{ownership}%</Text>
            </View>
            <View style={styles.fantasyStat}>
              <Text style={[styles.fantasyStatLabel, { color: colors.textSecondary }]}>{t('common.pts')}</Text>
              <Text style={[styles.fantasyStatValue, { color: PRIMARY }]}>{player.rating || 0}</Text>
            </View>
          </View>
          {!isInSquad && (
            <TouchableOpacity style={styles.addToSquadBtn} activeOpacity={0.8} onPress={handleAddToSquad}>
              <Ionicons name="add-circle" size={20} color="#FFFFFF" />
              <Text style={styles.addToSquadText}>{t('player.addToSquad')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 4. Form Guide */}
        <View style={styles.sectionCard}>
          <Text style={[styles.sectionCardTitle, { color: colors.text }]}>{t('player.formGuide')}</Text>
          {formRatingsData.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.formScroll}>
              {formRatingsData.map((entry, idx) => (
                <View key={idx} style={styles.formItem}>
                  <Text style={[styles.formGwLabel, { color: colors.textSecondary }]}>GW{entry.gameweek}</Text>
                  <View style={[styles.formCircle, { backgroundColor: formCircleColor(entry.rating) }]}>
                    <Text style={styles.formCircleText}>{entry.rating}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : (
            <Text style={[styles.formGwLabel, { color: colors.textSecondary, paddingVertical: 8 }]}>
              {t('player.noDataYet') || 'No rating data yet'}
            </Text>
          )}
        </View>

        {/* 5. Upcoming Fixtures */}
        <View style={styles.sectionCard}>
          <Text style={[styles.sectionCardTitle, { color: colors.text }]}>{t('player.upcomingFixtures')}</Text>
          {upcomingFixtures.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fixtureScroll}>
              {upcomingFixtures.map((fix, idx) => {
                const diffColor = fix.difficulty <= 2 ? '#16a34a' : fix.difficulty === 3 ? '#f59e0b' : '#ef4444';
                const diffWidth = `${Math.min(fix.difficulty * 20, 100)}%` as `${number}%`;
                return (
                  <View key={idx} style={[styles.fixtureCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                    <Text style={[styles.fixtureGw, { color: colors.textSecondary }]}>{fix.isHome ? '(H)' : '(A)'}</Text>
                    <Text style={[styles.fixtureOpponent, { color: colors.text }]}>{fix.opponent}</Text>
                    <View style={styles.fixtureDiffBar}>
                      <View style={[styles.fixtureDiffFill, { backgroundColor: diffColor, width: diffWidth }]} />
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={[styles.formGwLabel, { color: colors.textSecondary, paddingVertical: 8 }]}>
              {t('player.noUpcoming') || 'No upcoming fixtures'}
            </Text>
          )}
        </View>

        {/* 6. Season Stats */}
        <View style={[styles.seasonStatsCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <View style={[styles.seasonStatsHeader, { backgroundColor: colors.borderLight, borderBottomColor: colors.borderLight }]}>
            <Ionicons name="bar-chart" size={18} color={colors.textSecondary} />
            <Text style={[styles.seasonStatsTitle, { color: colors.text }]}>{t('player.seasonStats')}</Text>
          </View>
          <StatRow label={t('player.appearances')} value={s.appearances} colors={colors} />
          <StatRow label={t('player.goals')} value={s.goals} colors={colors} />
          <StatRow label={t('player.assists')} value={s.assists} colors={colors} />
          <StatRow label={t('player.minutesPlayed')} value={s.minutesPlayed.toLocaleString()} colors={colors} />
          <StatRow label={t('player.shotsOnTarget')} value={s.shotsOnTarget} colors={colors} />
          <StatRow label={t('player.yellowCards')} value={s.yellowCards} icon="yellow" colors={colors} />
          <StatRow label={t('player.redCards')} value={s.redCards} icon="red" colors={colors} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    fontSize: 14,
    opacity: 0.5,
    marginTop: spacing.md,
  },
  errorText: { fontSize: 14, textAlign: 'center' },

  /* 1. Hero */
  hero: {
    paddingTop: 8,
    paddingBottom: 28,
    alignItems: 'center',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    overflow: 'hidden',
  },
  headerOverlay: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPhotoOuter: {
    marginBottom: 12,
  },
  heroPhotoWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  teamLogoBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 2,
    borderColor: '#f1f5f9',
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  heroTeam: {
    color: '#93c5fd',
    fontSize: 14,
    marginTop: 2,
  },
  heroPills: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },

  /* 2. Key Stats */
  keyStatsCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: -16,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  keyStatCol: {
    flex: 1,
    alignItems: 'center',
  },
  keyStatLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  keyStatValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  keyStatDivider: {
    width: 1,
    height: 30,
  },
  ratingPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ratingPillText: {
    fontSize: 16,
    fontWeight: '700',
  },

  /* 3. Fantasy Card */
  fantasyCard: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  fantasyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  gwBadge: {
    backgroundColor: 'rgba(0,85,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  gwBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: PRIMARY,
  },
  fantasyCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fantasyCardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  fantasyStatsRow: {
    flexDirection: 'row',
    padding: 16,
    paddingBottom: 0,
    marginBottom: 14,
  },
  fantasyStat: {
    flex: 1,
    alignItems: 'center',
  },
  fantasyStatLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  fantasyStatValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  addToSquadBtn: {
    backgroundColor: PRIMARY,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 16,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  addToSquadText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },

  /* 4. Form Guide */
  sectionCard: {
    marginHorizontal: 16,
    marginTop: 16,
  },
  sectionCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  formScroll: {
    gap: 10,
  },
  formItem: {
    alignItems: 'center',
    gap: 6,
  },
  formGwLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  formCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  formCircleText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  /* 5. Upcoming Fixtures */
  fixtureScroll: {
    gap: 8,
  },
  fixtureCard: {
    width: 100,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
  },
  fixtureGw: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
  },
  fixtureOpponent: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  fixtureDiffBar: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e5e7eb',
  },
  fixtureDiffFill: {
    height: 4,
    borderRadius: 2,
    width: '50%',
  },

  /* 6. Season Stats */
  seasonStatsCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  seasonStatsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  seasonStatsTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  statRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardRect: {
    width: 12,
    height: 16,
    borderRadius: 2,
  },
  statLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
  },
});

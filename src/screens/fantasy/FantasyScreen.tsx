import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Animated,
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
import { useFixtures } from '../../hooks/useFootballData';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { getCurrentGameweek, getTransferDeadline } from '../../services/gameweekManager';
import { BOTOLA_SEASON_ID } from '../../config/env';
import { spacing, borderRadius } from '../../core/theme';
import type { Article } from '../../data/mockData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'FantasyHub'>;

/* ─── Accent color for "purple" action items (identity color, allowed hardcoded) ─── */
const BOTOLA_PURPLE = '#7c3aed';

/* ─── Interfaces ─── */
interface FantasyTeamData {
  team_name: string;
  manager_name: string;
  player_ids: number[];
  total_points: number;
  gw_points: number;
  gameweek_points: number;
  free_transfers: number;
  current_gameweek: number;
  overall_rank: number | null;
  formation: string | null;
  captain_id: number | null;
  vice_captain_id: number | null;
}

interface LeagueRow {
  id: string;
  name: string;
  rank?: number;
  league_type?: string;
  movement?: 'up' | 'down' | 'same';
  movementDelta?: number;
}

/* ─── Pulsing LIVE dot component ─── */
function LiveDot() {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[styles.liveDot, { opacity }]} />;
}

/* ─── Leagues Tab Toggle ─── */
type LeagueTabType = 'leagues' | 'cups';

export function FantasyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const { players: allFantasyPlayers } = useFantasyPlayers();
  const { fixtures } = useFixtures();

  const [teamData, setTeamData] = useState<FantasyTeamData | null>(null);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  // Leagues
  const [userLeagues, setUserLeagues] = useState<LeagueRow[]>([]);
  const [leagueTab, setLeagueTab] = useState<LeagueTabType>('leagues');

  // News articles
  const [articles, setArticles] = useState<Article[]>([]);

  // Gameweek + deadline
  const [currentGameweek, setCurrentGameweek] = useState(1);
  const [deadlineText, setDeadlineText] = useState('');
  const [isLive, setIsLive] = useState(false);
  const [livePts, setLivePts] = useState(0);

  // GW stats
  const [gwAverage, setGwAverage] = useState<number>(0);
  const [gwHighest, setGwHighest] = useState<number>(0);

  const hasTeam = teamData !== null && teamData.player_ids && teamData.player_ids.length > 0;

  /* ─── Data loading ─── */
  const loadAllData = useCallback(async () => {
    if (!user) {
      setLoadingTeam(false);
      return;
    }

    try {
      setError(false);

      // 1. Load fantasy team
      const { data: team } = await supabase
        .from('fantasy_teams')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      setTeamData(team || null);

      const gwInfo = await getCurrentGameweek();
      const gw = team?.current_gameweek || gwInfo.current || 1;
      setCurrentGameweek(gw);

      // 2. Load deadline
      try {
        const dl = await getTransferDeadline(gw + 1) || await getTransferDeadline(gw);
        if (dl) {
          const dayName = dl.toLocaleDateString('en-US', { weekday: 'long' });
          const dateStr = dl.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          const timeStr = dl.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
          setDeadlineText(`${t('fantasy.deadline')}: ${dayName}, ${dateStr} ${t('fantasy.at')} ${timeStr}`);
        }
      } catch {
        setDeadlineText('');
      }

      // 3. Load GW avg/highest
      try {
        const { data: gwStats } = await supabase
          .from('fantasy_teams')
          .select('gw_points')
          .eq('season_id', BOTOLA_SEASON_ID)
          .gt('gw_points', 0);
        if (gwStats && gwStats.length > 0) {
          const points = gwStats.map((r: any) => r.gw_points || 0);
          setGwAverage(Math.round(points.reduce((a: number, b: number) => a + b, 0) / points.length));
          setGwHighest(Math.max(...points));
        }
      } catch {
        // Non-critical
      }

      // 4. Check live fixtures
      if (fixtures && fixtures.length > 0) {
        const liveStatuses = ['LIVE', 'HT', '1H', '2H', 'ET', 'PEN'];
        const liveMatches = fixtures.filter(
          (f: any) => f.gameweek === gw && liveStatuses.includes(f.status),
        );
        setIsLive(liveMatches.length > 0);
        setLivePts(team?.gw_points || team?.gameweek_points || 0);
      }

      // 5. Load user's leagues
      const { data: memberships } = await supabase
        .from('fantasy_league_members')
        .select('league_id')
        .eq('user_id', user.id);
      if (memberships && memberships.length > 0) {
        const leagueIds = memberships.map((m: any) => m.league_id);
        const { data: leagues } = await supabase
          .from('fantasy_leagues')
          .select('id, name, league_type')
          .in('id', leagueIds);
        setUserLeagues(
          (leagues || []).map((l: any) => ({ id: l.id, name: l.name, league_type: l.league_type })),
        );
      } else {
        setUserLeagues([]);
      }

      // 6. Load news articles
      const { data: articleData } = await supabase
        .from('articles')
        .select('*')
        .in('category', ['fantasy', 'transfer'])
        .order('published_at', { ascending: false })
        .limit(6);
      if (articleData && articleData.length > 0) {
        setArticles(
          articleData.map((a: any) => ({
            id: a.id,
            title: a.title,
            subtitle: a.subtitle || '',
            category: a.category,
            imageColor: colors.primary,
            imageUrl: a.image_url || a.imageUrl || undefined,
            publishedAt: a.published_at
              ? new Date(a.published_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '',
            content: a.content,
          })),
        );
      } else {
        setArticles([]);
      }
    } catch {
      setError(true);
    } finally {
      setLoadingTeam(false);
    }
  }, [user, fixtures, t, colors.primary]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  }, [loadAllData]);

  // Separate general vs private leagues
  const generalLeagues = useMemo(
    () => userLeagues.filter((l) => l.league_type !== 'private'),
    [userLeagues],
  );
  const privateLeagues = useMemo(
    () => userLeagues.filter((l) => l.league_type === 'private'),
    [userLeagues],
  );

  /* ─── Action Grid (theme-aware) ─── */
  const actionGridRow1 = useMemo(() => [
    { labelKey: 'fantasy.myTeam', icon: 'people' as const, bg: colors.primary, textColor: colors.textWhite, onPress: () => navigation.navigate('CreateTeam') },
    { labelKey: 'fantasy.transfers', icon: 'swap-horizontal' as const, bg: colors.success, textColor: colors.textWhite, onPress: () => navigation.navigate('Transfers') },
    { labelKey: 'fantasy.points', icon: 'star' as const, bg: BOTOLA_PURPLE, textColor: colors.textWhite, onPress: () => navigation.navigate('Points') },
  ], [colors, navigation]);

  const actionGridRow2 = useMemo(() => [
    { labelKey: 'fantasy.leaguesAndCups', icon: 'trophy' as const, bg: colors.surface, textColor: colors.text, onPress: () => navigation.navigate('Leagues') },
    { labelKey: 'fantasy.ranks', icon: 'podium' as const, bg: colors.surface, textColor: colors.text, onPress: () => navigation.navigate('Leaderboard') },
    { labelKey: 'fantasy.chips', icon: 'flash' as const, bg: colors.surface, textColor: colors.text, onPress: () => navigation.navigate('Chips') },
  ], [colors, navigation]);

  /* ─── Movement icon helper ─── */
  const getMovementIcon = (movement?: 'up' | 'down' | 'same') => {
    if (movement === 'up') return { name: 'arrow-up' as const, color: colors.success };
    if (movement === 'down') return { name: 'arrow-down' as const, color: colors.error };
    return { name: 'remove' as const, color: colors.textSecondary };
  };

  /* ─── Category badge color helper ─── */
  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'fantasy': return colors.primary;
      case 'transfer': return colors.error;
      case 'analysis': return BOTOLA_PURPLE;
      default: return colors.primary;
    }
  };

  /* ─── Loading State ─── */
  if (loadingTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.primary }]}>
          <View style={styles.headerSide} />
          <Text style={[styles.headerTitle, { color: colors.textWhite }]}>{t('fantasy.title')}</Text>
          <View style={styles.headerSide} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={80} radius={borderRadius.md} />
          <SkeletonLoader width="100%" height={120} radius={borderRadius.md} style={{ marginTop: spacing.sm }} />
          <SkeletonLoader width="100%" height={100} radius={borderRadius.md} style={{ marginTop: spacing.sm }} />
          <SkeletonLoader width="100%" height={80} radius={borderRadius.md} style={{ marginTop: spacing.sm }} />
        </View>
      </SafeAreaView>
    );
  }

  /* ─── Error State ─── */
  if (error && !hasTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.primary }]}>
          <View style={styles.headerSide} />
          <Text style={[styles.headerTitle, { color: colors.textWhite }]}>{t('fantasy.title')}</Text>
          <View style={styles.headerSide} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>{t('common.error')}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={onRefresh}
            activeOpacity={0.8}
            accessibilityLabel={t('common.retry')}
            accessibilityRole="button"
          >
            <Text style={[styles.retryButtonText, { color: colors.textWhite }]}>{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /* ─── NO TEAM STATE ─── */
  if (!hasTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {/* Header */}
        <View style={[styles.headerBar, { backgroundColor: colors.primary }]}>
          <View style={styles.headerSide} />
          <Text style={[styles.headerTitle, { color: colors.textWhite }]}>{t('fantasy.title')}</Text>
          <TouchableOpacity
            style={styles.headerIconBtn}
            accessibilityLabel={t('fantasy.notifications')}
            accessibilityRole="button"
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.textWhite} />
          </TouchableOpacity>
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
          {/* CTA Card */}
          <View style={[styles.ctaCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={[styles.ctaIconWrap, { backgroundColor: colors.primary + '10' }]}>
              <Ionicons name="football-outline" size={48} color={colors.primary} />
            </View>
            <Text style={[styles.ctaTitle, { color: colors.text }]}>{t('fantasy.createTeam')}</Text>
            <Text style={[styles.ctaDesc, { color: colors.textSecondary }]}>{t('fantasy.createTeamDesc')}</Text>
            <TouchableOpacity
              style={[styles.ctaButton, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('TeamName')}
              activeOpacity={0.8}
              accessibilityLabel={t('fantasy.getStarted')}
              accessibilityRole="button"
            >
              <Text style={[styles.ctaButtonText, { color: colors.textWhite }]}>{t('fantasy.getStarted')}</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.textWhite} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.helpRow}
            onPress={() => navigation.navigate('HelpRules' as any)}
            activeOpacity={0.7}
            accessibilityLabel={t('fantasy.helpRules')}
            accessibilityRole="button"
          >
            <Text style={[styles.helpText, { color: colors.primary }]}>{t('fantasy.helpRules')}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ─── GW card gradient colors (dark theme-appropriate) ─── */
  const gwGradientColors: [string, string] = isDark
    ? ['#0f172a', '#1e293b']
    : ['#0f172a', '#1e293b'];

  /* ─── HAS TEAM STATE ─── */
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* 1. Header */}
        <View style={[styles.headerBar, { backgroundColor: colors.primary }]}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={20} color={colors.textWhite} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textWhite }]}>{t('fantasy.title')}</Text>
          <TouchableOpacity
            style={styles.headerIconBtn}
            accessibilityLabel={t('fantasy.notifications')}
            accessibilityRole="button"
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.textWhite} />
          </TouchableOpacity>
        </View>

        {/* 2. Team Banner */}
        <TouchableOpacity
          style={[styles.teamBanner, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          onPress={() => navigation.navigate('CreateTeam')}
          activeOpacity={0.7}
          accessibilityLabel={`${teamData?.team_name || t('fantasy.teamName')} - ${t('fantasy.editTeam')}`}
          accessibilityRole="button"
        >
          <View style={styles.teamBannerLeft}>
            <View style={[styles.teamAvatar, { backgroundColor: colors.borderLight, borderColor: colors.primary + '33' }]}>
              <Text style={[styles.teamAvatarText, { color: colors.primary }]}>
                {(teamData?.team_name || 'T').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.teamBannerInfo}>
              <View style={styles.teamNameRow}>
                <Text style={[styles.teamBannerName, { color: colors.text }]} numberOfLines={1}>
                  {teamData?.team_name || t('fantasy.teamName')}
                </Text>
                <Ionicons name="pencil" size={14} color={colors.textSecondary} style={{ marginLeft: 6 }} />
              </View>
              <Text style={[styles.teamBannerMeta, { color: colors.textSecondary }]}>
                {t('fantasy.rank')}: <Text style={{ color: colors.primary, fontWeight: '700' }}>#{teamData?.overall_rank || '-'}</Text> {'\u2022'} {teamData?.total_points || 0} {t('common.pts')}
              </Text>
            </View>
          </View>
          <View style={[styles.botolaProBadge, { backgroundColor: colors.primary + '15' }]}>
            <Text style={[styles.botolaProText, { color: colors.primary }]}>BOTOLA PRO</Text>
          </View>
        </TouchableOpacity>

        {/* 3. Gameweek Card */}
        <LinearGradient
          colors={gwGradientColors}
          style={styles.gwCard}
        >
          <View style={styles.gwHeaderRow}>
            <View>
              <Text style={styles.gwTitle}>{t('fantasy.gameweek')} {currentGameweek}</Text>
              {isLive ? (
                <View style={styles.gwSubRow}>
                  <View style={styles.livePill}>
                    <LiveDot />
                    <Text style={styles.livePillText}>{t('fantasy.live')}</Text>
                  </View>
                  <Text style={styles.gwSubtext}>{t('fantasy.inProgress')}</Text>
                </View>
              ) : deadlineText ? (
                <Text style={styles.gwSubtext}>{deadlineText}</Text>
              ) : null}
            </View>
          </View>

          {/* 3-col stats grid */}
          <View style={styles.gwStatsRow}>
            <View style={styles.gwStatBox}>
              <Text style={styles.gwStatLabel}>{t('fantasy.average')}</Text>
              <Text style={styles.gwStatValue}>{gwAverage}</Text>
            </View>
            <View style={styles.gwStatBox}>
              <Text style={styles.gwStatLabel}>{t('fantasy.highest')}</Text>
              <Text style={[styles.gwStatValue, { color: colors.primary }]}>{gwHighest}</Text>
            </View>
            <View style={[styles.gwStatBox, { backgroundColor: colors.primary, shadowColor: colors.primary }]}>
              <Text style={[styles.gwStatLabel, { color: 'rgba(255,255,255,0.8)' }]}>{t('fantasy.myPts')}</Text>
              <Text style={styles.gwStatValue}>{livePts || teamData?.gw_points || 0}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* 4. Action Grid 3×2 */}
        <View style={styles.actionGrid}>
          {/* Row 1: Colored */}
          <View style={styles.actionRow}>
            {actionGridRow1.map((item) => (
              <TouchableOpacity
                key={item.labelKey}
                style={[styles.actionCard, { backgroundColor: item.bg }]}
                onPress={item.onPress}
                activeOpacity={0.8}
                accessibilityLabel={t(item.labelKey)}
                accessibilityRole="button"
              >
                <View style={styles.actionIconCircle}>
                  <Ionicons name={item.icon} size={18} color={item.textColor} />
                </View>
                <Text style={[styles.actionLabel, { color: item.textColor }]}>{t(item.labelKey)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {/* Row 2: Surface with border */}
          <View style={styles.actionRow}>
            {actionGridRow2.map((item) => (
              <TouchableOpacity
                key={item.labelKey}
                style={[styles.actionCard, { backgroundColor: item.bg, borderWidth: 1, borderColor: colors.border }]}
                onPress={item.onPress}
                activeOpacity={0.8}
                accessibilityLabel={t(item.labelKey)}
                accessibilityRole="button"
              >
                <View style={[styles.actionIconCircleAlt]}>
                  <Ionicons name={item.icon} size={18} color={item.textColor} />
                </View>
                <Text style={[styles.actionLabel, { color: item.textColor }]}>{t(item.labelKey)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 5. Leagues & Cups Card */}
        <View style={[styles.leaguesCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {/* Tabs */}
          <View style={[styles.leagueTabBar, { borderBottomColor: colors.border }]}>
            <TouchableOpacity
              style={[
                styles.leagueTab,
                leagueTab === 'leagues' && { borderBottomColor: colors.primary, backgroundColor: colors.primary + '08' },
              ]}
              onPress={() => setLeagueTab('leagues')}
              accessibilityLabel={t('leagues.title')}
              accessibilityRole="tab"
            >
              <Text style={[
                styles.leagueTabText,
                { color: colors.textSecondary },
                leagueTab === 'leagues' && { color: colors.primary, fontWeight: '700' },
              ]}>
                {t('leagues.title')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.leagueTab,
                leagueTab === 'cups' && { borderBottomColor: colors.primary, backgroundColor: colors.primary + '08' },
              ]}
              onPress={() => setLeagueTab('cups')}
              accessibilityLabel={t('fantasy.cups')}
              accessibilityRole="tab"
            >
              <Text style={[
                styles.leagueTabText,
                { color: colors.textSecondary },
                leagueTab === 'cups' && { color: colors.primary, fontWeight: '700' },
              ]}>
                {t('fantasy.cups')}
              </Text>
            </TouchableOpacity>
          </View>

          {leagueTab === 'leagues' ? (
            <>
              {/* Overall League row */}
              <TouchableOpacity
                style={[styles.leagueRow, { borderBottomColor: colors.borderLight }]}
                onPress={() => navigation.navigate('Leaderboard')}
                activeOpacity={0.7}
                accessibilityLabel={`${t('leagues.overallLeague')} - ${t('fantasy.rank')} ${teamData?.overall_rank || '-'}`}
                accessibilityRole="button"
              >
                <View style={styles.leagueRowLeft}>
                  <View style={styles.movementIconWrap}>
                    <Ionicons name="remove" size={16} color={colors.textSecondary} />
                  </View>
                  <View style={styles.leagueRowInfo}>
                    <Text style={[styles.leagueRowName, { color: colors.text }]} numberOfLines={1}>
                      {t('leagues.overallLeague')}
                    </Text>
                    <Text style={[styles.leagueTypeLabel, { color: colors.textSecondary }]}>{t('fantasy.general')}</Text>
                  </View>
                </View>
                <View style={styles.leagueRowRight}>
                  <Text style={[styles.leagueRank, { color: colors.text }]}>
                    {teamData?.overall_rank ? teamData.overall_rank.toLocaleString() : '-'}
                  </Text>
                </View>
              </TouchableOpacity>

              {generalLeagues.map((league) => {
                const mv = getMovementIcon(league.movement);
                return (
                  <TouchableOpacity
                    key={league.id}
                    style={[styles.leagueRow, { borderBottomColor: colors.borderLight }]}
                    onPress={() => navigation.navigate('Leaderboard')}
                    activeOpacity={0.7}
                    accessibilityLabel={`${league.name} - ${t('fantasy.rank')} ${league.rank || '-'}`}
                    accessibilityRole="button"
                  >
                    <View style={styles.leagueRowLeft}>
                      <View style={styles.movementIconWrap}>
                        <Ionicons name={mv.name} size={16} color={mv.color} />
                      </View>
                      <View style={styles.leagueRowInfo}>
                        <Text style={[styles.leagueRowName, { color: colors.text }]} numberOfLines={1}>
                          {league.name}
                        </Text>
                        <Text style={[styles.leagueTypeLabel, { color: colors.textSecondary }]}>{t('fantasy.general')}</Text>
                      </View>
                    </View>
                    <View style={styles.leagueRowRight}>
                      <Text style={[styles.leagueRank, { color: colors.text }]}>{league.rank || '-'}</Text>
                      {league.movement === 'up' && league.movementDelta ? (
                        <Text style={[styles.movementDelta, { color: colors.success }]}>{'\u25B2'} {league.movementDelta.toLocaleString()}</Text>
                      ) : league.movement === 'down' && league.movementDelta ? (
                        <Text style={[styles.movementDelta, { color: colors.error }]}>{'\u25BC'} {league.movementDelta}</Text>
                      ) : (
                        <Text style={[styles.movementDelta, { color: colors.textSecondary }]}>-</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}

              {privateLeagues.map((league) => {
                const mv = getMovementIcon(league.movement);
                return (
                  <TouchableOpacity
                    key={league.id}
                    style={[styles.leagueRow, { borderBottomColor: colors.borderLight }]}
                    onPress={() => navigation.navigate('Leaderboard')}
                    activeOpacity={0.7}
                    accessibilityLabel={`${league.name} - ${t('fantasy.rank')} ${league.rank || '-'}`}
                    accessibilityRole="button"
                  >
                    <View style={styles.leagueRowLeft}>
                      <View style={styles.movementIconWrap}>
                        <Ionicons name={mv.name} size={16} color={mv.color} />
                      </View>
                      <View style={styles.leagueRowInfo}>
                        <Text style={[styles.leagueRowName, { color: colors.text }]} numberOfLines={1}>
                          {league.name}
                        </Text>
                        <Text style={[styles.leagueTypeLabel, { color: colors.textSecondary }]}>{t('fantasy.private')}</Text>
                      </View>
                    </View>
                    <View style={styles.leagueRowRight}>
                      <Text style={[styles.leagueRank, { color: colors.text }]}>{league.rank || '-'}</Text>
                      {league.movement === 'up' && league.movementDelta ? (
                        <Text style={[styles.movementDelta, { color: colors.success }]}>{'\u25B2'} {league.movementDelta}</Text>
                      ) : league.movement === 'down' && league.movementDelta ? (
                        <Text style={[styles.movementDelta, { color: colors.error }]}>{'\u25BC'} {league.movementDelta}</Text>
                      ) : (
                        <Text style={[styles.movementDelta, { color: colors.textSecondary }]}>-</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}

              {/* View all leagues link */}
              <TouchableOpacity
                style={[styles.viewAllLeaguesRow, { borderTopColor: colors.border, backgroundColor: colors.borderLight }]}
                onPress={() => navigation.navigate('Leagues')}
                activeOpacity={0.7}
                accessibilityLabel={t('fantasy.viewAllLeagues')}
                accessibilityRole="button"
              >
                <Text style={[styles.viewAllLeaguesText, { color: colors.primary }]}>
                  {t('fantasy.viewAllLeagues')}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.cupsEmpty}>
              <Text style={[styles.cupsEmptyText, { color: colors.textSecondary }]}>
                {t('common.comingSoon')}
              </Text>
            </View>
          )}
        </View>

        {/* 6. News & Tips */}
        {articles.length > 0 && (
          <View style={styles.newsSection}>
            <View style={styles.newsHeader}>
              <Text style={[styles.newsHeaderTitle, { color: colors.text }]}>{t('fantasy.newsAndTips')}</Text>
              <TouchableOpacity
                onPress={() => (navigation as any).getParent()?.navigate('Latest')}
                accessibilityLabel={t('fantasy.seeAll')}
                accessibilityRole="button"
              >
                <Text style={[styles.newsHeaderLink, { color: colors.primary }]}>
                  {t('fantasy.seeAll')}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.newsScroll}
            >
              {articles.map((article) => (
                <TouchableOpacity
                  key={article.id}
                  style={[styles.newsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  activeOpacity={0.85}
                  onPress={() => (navigation as any).getParent()?.navigate('Latest', { screen: 'ArticleDetail', params: { articleId: article.id } })}
                  accessibilityLabel={article.title}
                  accessibilityRole="button"
                >
                  <View style={styles.newsCardImageWrap}>
                    {article.imageUrl ? (
                      <Image source={{ uri: article.imageUrl }} style={styles.newsCardImage} resizeMode="cover" />
                    ) : (
                      <View style={[styles.newsCardImage, { backgroundColor: colors.borderLight }]} />
                    )}
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.6)']}
                      style={styles.newsCardImageGradient}
                    />
                    <View style={[styles.newsCategoryPill, { backgroundColor: getCategoryColor(article.category) }]}>
                      <Text style={styles.newsCategoryText}>{article.category}</Text>
                    </View>
                  </View>
                  <View style={styles.newsCardBody}>
                    <Text style={[styles.newsCardTitle, { color: colors.text }]} numberOfLines={2}>{article.title}</Text>
                    <Text style={[styles.newsCardTime, { color: colors.textSecondary }]}>{article.publishedAt}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 7. Help & Rules */}
        <TouchableOpacity
          style={styles.helpRow}
          onPress={() => navigation.navigate('HelpRules' as any)}
          activeOpacity={0.7}
          accessibilityLabel={t('fantasy.helpRules')}
          accessibilityRole="button"
        >
          <Text style={[styles.helpText, { color: colors.primary }]}>{t('fantasy.helpRules')}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* 1. Header */
  headerBar: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSide: { width: 36 },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    flex: 1,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Loading */
  loadingContainer: {
    padding: spacing.md,
  },

  /* Error */
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
  },
  retryButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },

  /* No Team CTA */
  ctaCard: {
    margin: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    alignItems: 'center',
  },
  ctaIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  ctaTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  ctaDesc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'center',
  },
  ctaButton: {
    height: 48,
    borderRadius: borderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  ctaButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },

  /* 2. Team Banner */
  teamBanner: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  teamBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  teamAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    borderWidth: 2,
  },
  teamAvatarText: {
    fontSize: 20,
    fontWeight: '700',
  },
  teamBannerInfo: {
    flex: 1,
  },
  teamNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teamBannerName: {
    fontSize: 18,
    fontWeight: '700',
  },
  teamBannerMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  botolaProBadge: {
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  botolaProText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  /* 3. Gameweek Card */
  gwCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    overflow: 'hidden',
  },
  gwHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  gwTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  gwSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BOTOLA_PURPLE,
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  livePillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  gwSubtext: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginTop: spacing.xs,
  },
  gwStatsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  gwStatBox: {
    flex: 1,
    backgroundColor: 'rgba(51,65,85,0.5)',
    borderRadius: borderRadius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  gwStatLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  gwStatValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },

  /* 4. Action Grid */
  actionGrid: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    borderRadius: borderRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  actionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconCircleAlt: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  /* 5. Leagues & Cups */
  leaguesCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  leagueTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  leagueTab: {
    flex: 1,
    paddingVertical: spacing.sm + 4,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  leagueTabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  leagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 4,
    borderBottomWidth: 1,
  },
  leagueRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.sm + 4,
  },
  movementIconWrap: {
    width: 24,
    alignItems: 'center',
  },
  leagueRowInfo: {
    flex: 1,
  },
  leagueRowName: {
    fontSize: 14,
    fontWeight: '700',
  },
  leagueTypeLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  leagueRowRight: {
    alignItems: 'flex-end',
  },
  leagueRank: {
    fontSize: 14,
    fontWeight: '700',
  },
  movementDelta: {
    fontSize: 10,
    marginTop: 2,
  },
  viewAllLeaguesRow: {
    paddingVertical: spacing.sm + 4,
    alignItems: 'center',
    borderTopWidth: 1,
  },
  viewAllLeaguesText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cupsEmpty: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  cupsEmptyText: {
    fontSize: 13,
  },

  /* 6. News & Tips */
  newsSection: {
    marginTop: spacing.md + 4,
    paddingTop: spacing.xs,
  },
  newsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm + 4,
  },
  newsHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  newsHeaderLink: {
    fontSize: 12,
    fontWeight: '600',
  },
  newsScroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm + 4,
  },
  newsCard: {
    width: 200,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
  },
  newsCardImageWrap: {
    height: 100,
    width: '100%',
    position: 'relative',
  },
  newsCardImage: {
    width: '100%',
    height: '100%',
  },
  newsCardImageGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  newsCategoryPill: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  newsCategoryText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  newsCardBody: {
    padding: spacing.sm + 4,
  },
  newsCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  newsCardTime: {
    fontSize: 10,
    marginTop: spacing.sm,
  },

  /* 7. Help */
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    marginTop: spacing.sm,
  },
  helpText: {
    fontSize: 14,
    fontWeight: '600',
  },

  bottomSpacer: { height: 40 },
});

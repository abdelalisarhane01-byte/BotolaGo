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
  Dimensions,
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
import type { Article } from '../../data/mockData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'FantasyHub'>;

/* ─── Brand constants ─── */
const PRIMARY = '#0055FF';
const SECONDARY_DARK = '#001133';
const GREEN = '#16a34a';
const PURPLE = '#7c3aed';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

/* ─── Action Grid definitions ─── */
interface ActionGridItem {
  labelKey: string;
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  textColor: string;
  onPress: (nav: any) => void;
  row: 1 | 2;
}

const ACTION_GRID: ActionGridItem[] = [
  { labelKey: 'fantasy.myTeam', icon: 'people', bg: PRIMARY, textColor: '#FFFFFF', onPress: (nav) => nav.navigate('CreateTeam'), row: 1 },
  { labelKey: 'fantasy.transfers', icon: 'swap-horizontal', bg: GREEN, textColor: '#FFFFFF', onPress: (nav) => nav.navigate('Transfers'), row: 1 },
  { labelKey: 'fantasy.points', icon: 'star', bg: PURPLE, textColor: '#FFFFFF', onPress: (nav) => nav.navigate('Leaderboard'), row: 1 },
  { labelKey: 'fantasy.leaguesAndCups', icon: 'trophy', bg: '#FFFFFF', textColor: '#1e293b', onPress: (nav) => nav.navigate('Leagues'), row: 2 },
  { labelKey: 'fantasy.ranks', icon: 'podium', bg: '#FFFFFF', textColor: '#1e293b', onPress: (nav) => nav.navigate('Leaderboard'), row: 2 },
  { labelKey: 'fantasy.chips', icon: 'flash', bg: '#FFFFFF', textColor: '#1e293b', onPress: (nav) => nav.navigate('Chips'), row: 2 },
];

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
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { players: allFantasyPlayers } = useFantasyPlayers();
  const { fixtures } = useFixtures();

  const [teamData, setTeamData] = useState<FantasyTeamData | null>(null);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

      // 4. Load user's leagues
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

      // 5. Load news articles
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
            imageColor: '#0055FF',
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
      // Silently handle errors
    } finally {
      setLoadingTeam(false);
    }
  }, [user, fixtures, t]);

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

  /* ─── Loading State ─── */
  if (loadingTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>{t('fantasy.title')}</Text>
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={80} radius={12} />
          <SkeletonLoader width="100%" height={120} radius={12} style={{ marginTop: 12 }} />
          <SkeletonLoader width="100%" height={100} radius={12} style={{ marginTop: 12 }} />
        </View>
      </SafeAreaView>
    );
  }

  /* ─── NO TEAM STATE ─── */
  if (!hasTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {/* Header */}
        <View style={styles.headerBar}>
          <View style={styles.headerSide} />
          <Text style={styles.headerTitle}>{t('fantasy.title')}</Text>
          <TouchableOpacity style={styles.headerIconBtn}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} colors={[PRIMARY]} />
          }
        >
          {/* CTA Card */}
          <View style={[styles.ctaCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={styles.ctaIconWrap}>
              <Ionicons name="football-outline" size={48} color={PRIMARY} />
            </View>
            <Text style={[styles.ctaTitle, { color: colors.text }]}>{t('fantasy.createTeam')}</Text>
            <Text style={[styles.ctaDesc, { color: colors.textSecondary }]}>{t('fantasy.createTeamDesc')}</Text>
            <TouchableOpacity
              style={styles.ctaButton}
              onPress={() => navigation.navigate('TeamName')}
              activeOpacity={0.8}
            >
              <Text style={styles.ctaButtonText}>{t('fantasy.getStarted')}</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.helpRow}
            onPress={() => navigation.navigate('HelpRules' as any)}
            activeOpacity={0.7}
          >
            <Text style={[styles.helpText, { color: PRIMARY }]}>{t('fantasy.helpRules')}</Text>
            <Ionicons name="chevron-forward" size={16} color={PRIMARY} />
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ─── HAS TEAM STATE ─── */
  const row1 = ACTION_GRID.filter((a) => a.row === 1);
  const row2 = ACTION_GRID.filter((a) => a.row === 2);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} colors={[PRIMARY]} />
        }
      >
        {/* 1. Header */}
        <View style={styles.headerBar}>
          <TouchableOpacity style={styles.headerIconBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('fantasy.title')}</Text>
          <TouchableOpacity style={styles.headerIconBtn}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* 2. Team Banner */}
        <TouchableOpacity
          style={[styles.teamBanner, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          onPress={() => navigation.navigate('CreateTeam')}
          activeOpacity={0.7}
        >
          <View style={styles.teamBannerLeft}>
            <View style={styles.teamAvatar}>
              <Text style={styles.teamAvatarText}>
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
                {t('fantasy.rank')}: #{teamData?.overall_rank || '-'} {'\u2022'} {teamData?.total_points || 0} {t('common.pts')}
              </Text>
            </View>
          </View>
          <View style={styles.botolaProBadge}>
            <Text style={styles.botolaProText}>BOTOLA PRO</Text>
          </View>
        </TouchableOpacity>

        {/* 3. Gameweek Card */}
        <LinearGradient
          colors={['#0f172a', '#1e293b']}
          style={styles.gwCard}
        >
          <View style={styles.gwHeaderRow}>
            <Text style={styles.gwTitle}>{t('fantasy.gameweek')} {currentGameweek}</Text>
            {isLive ? (
              <View style={styles.livePill}>
                <LiveDot />
                <Text style={styles.livePillText}>{t('fantasy.live')}</Text>
              </View>
            ) : null}
          </View>
          {isLive ? (
            <Text style={styles.gwSubtext}>{t('fantasy.inProgress')}</Text>
          ) : deadlineText ? (
            <Text style={styles.gwSubtext}>{deadlineText}</Text>
          ) : null}

          {/* 3-col stats grid */}
          <View style={styles.gwStatsRow}>
            <View style={styles.gwStatBox}>
              <Text style={styles.gwStatLabel}>{t('fantasy.average')}</Text>
              <Text style={styles.gwStatValue}>{gwAverage}</Text>
            </View>
            <View style={[styles.gwStatBox, styles.gwStatBoxHighlight]}>
              <Text style={styles.gwStatLabel}>{t('fantasy.highest')}</Text>
              <Text style={[styles.gwStatValue, { color: PRIMARY }]}>{gwHighest}</Text>
            </View>
            <View style={[styles.gwStatBox, styles.gwStatBoxPrimary]}>
              <Text style={[styles.gwStatLabel, { color: 'rgba(255,255,255,0.7)' }]}>{t('fantasy.myPts')}</Text>
              <Text style={[styles.gwStatValue, { color: '#FFFFFF' }]}>{livePts || teamData?.gw_points || 0}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* 4. Action Grid 3×2 */}
        <View style={styles.actionGrid}>
          {/* Row 1: Primary colored */}
          <View style={styles.actionRow}>
            {row1.map((item) => (
              <TouchableOpacity
                key={item.labelKey}
                style={[styles.actionCard, { backgroundColor: item.bg }]}
                onPress={() => item.onPress(navigation)}
                activeOpacity={0.8}
              >
                <View style={styles.actionIconCircle}>
                  <Ionicons name={item.icon} size={18} color={item.textColor} />
                </View>
                <Text style={[styles.actionLabel, { color: item.textColor }]}>{t(item.labelKey)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {/* Row 2: White with border */}
          <View style={styles.actionRow}>
            {row2.map((item) => (
              <TouchableOpacity
                key={item.labelKey}
                style={[styles.actionCard, { backgroundColor: item.bg, borderWidth: 1, borderColor: colors.borderLight }]}
                onPress={() => item.onPress(navigation)}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIconCircle, { backgroundColor: colors.background }]}>
                  <Ionicons name={item.icon} size={18} color={item.textColor} />
                </View>
                <Text style={[styles.actionLabel, { color: item.textColor }]}>{t(item.labelKey)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* 5. Leagues & Cups Card */}
        <View style={[styles.leaguesCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {/* Tabs */}
          <View style={[styles.leagueTabBar, { borderBottomColor: colors.borderLight }]}>
            <TouchableOpacity
              style={[styles.leagueTab, leagueTab === 'leagues' && styles.leagueTabActive]}
              onPress={() => setLeagueTab('leagues')}
            >
              <Text style={[
                styles.leagueTabText,
                { color: colors.textSecondary },
                leagueTab === 'leagues' && { color: PRIMARY },
              ]}>
                {t('leagues.title')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.leagueTab, leagueTab === 'cups' && styles.leagueTabActive]}
              onPress={() => setLeagueTab('cups')}
            >
              <Text style={[
                styles.leagueTabText,
                { color: colors.textSecondary },
                leagueTab === 'cups' && { color: PRIMARY },
              ]}>
                {t('leagues.cups')}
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
              >
                <View style={styles.leagueRowLeft}>
                  <Ionicons name="remove" size={14} color="#9CA3AF" style={{ width: 20 }} />
                  <Text style={[styles.leagueRowName, { color: colors.text }]} numberOfLines={1}>
                    {t('leagues.overallLeague')}
                  </Text>
                  <View style={[styles.leagueTypeBadge, { backgroundColor: GREEN + '20' }]}>
                    <Text style={[styles.leagueTypeText, { color: GREEN }]}>{t('fantasy.general')}</Text>
                  </View>
                </View>
                <View style={styles.leagueRowRight}>
                  <Text style={[styles.leagueRank, { color: colors.text }]}>
                    #{teamData?.overall_rank || '-'}
                  </Text>
                </View>
              </TouchableOpacity>

              {generalLeagues.map((league) => (
                <TouchableOpacity
                  key={league.id}
                  style={[styles.leagueRow, { borderBottomColor: colors.borderLight }]}
                  onPress={() => navigation.navigate('Leaderboard')}
                  activeOpacity={0.7}
                >
                  <View style={styles.leagueRowLeft}>
                    <Ionicons name="remove" size={14} color="#9CA3AF" style={{ width: 20 }} />
                    <Text style={[styles.leagueRowName, { color: colors.text }]} numberOfLines={1}>
                      {league.name}
                    </Text>
                    <View style={[styles.leagueTypeBadge, { backgroundColor: GREEN + '20' }]}>
                      <Text style={[styles.leagueTypeText, { color: GREEN }]}>{t('fantasy.general')}</Text>
                    </View>
                  </View>
                  <View style={styles.leagueRowRight}>
                    <Text style={[styles.leagueRank, { color: colors.text }]}>{league.rank || '-'}</Text>
                  </View>
                </TouchableOpacity>
              ))}

              {privateLeagues.map((league) => (
                <TouchableOpacity
                  key={league.id}
                  style={[styles.leagueRow, { borderBottomColor: colors.borderLight }]}
                  onPress={() => navigation.navigate('Leaderboard')}
                  activeOpacity={0.7}
                >
                  <View style={styles.leagueRowLeft}>
                    <Ionicons name="remove" size={14} color="#9CA3AF" style={{ width: 20 }} />
                    <Text style={[styles.leagueRowName, { color: colors.text }]} numberOfLines={1}>
                      {league.name}
                    </Text>
                    <View style={[styles.leagueTypeBadge, { backgroundColor: PRIMARY + '20' }]}>
                      <Text style={[styles.leagueTypeText, { color: PRIMARY }]}>{t('fantasy.private')}</Text>
                    </View>
                  </View>
                  <View style={styles.leagueRowRight}>
                    <Text style={[styles.leagueRank, { color: colors.text }]}>{league.rank || '-'}</Text>
                  </View>
                </TouchableOpacity>
              ))}

              {/* View all leagues link */}
              <TouchableOpacity
                style={styles.viewAllLeaguesRow}
                onPress={() => navigation.navigate('Leagues')}
                activeOpacity={0.7}
              >
                <Text style={[styles.viewAllLeaguesText, { color: PRIMARY }]}>
                  {t('fantasy.viewAllLeagues')} {'\u2192'}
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
              <TouchableOpacity onPress={() => (navigation as any).getParent()?.navigate('Latest')}>
                <Text style={[styles.newsHeaderLink, { color: PRIMARY }]}>
                  {t('fantasy.seeAll')} {'\u2192'}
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
                  style={styles.newsCard}
                  activeOpacity={0.85}
                  onPress={() => (navigation as any).getParent()?.navigate('Latest', { screen: 'ArticleDetail', params: { articleId: article.id } })}
                >
                  {article.imageUrl ? (
                    <Image source={{ uri: article.imageUrl }} style={styles.newsCardImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.newsCardImage, { backgroundColor: colors.borderLight }]} />
                  )}
                  <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.8)']}
                    style={styles.newsCardGradient}
                  >
                    <View style={[styles.newsCategoryPill, { backgroundColor: PRIMARY }]}>
                      <Text style={styles.newsCategoryText}>{article.category}</Text>
                    </View>
                    <Text style={styles.newsCardTitle} numberOfLines={2}>{article.title}</Text>
                    <Text style={styles.newsCardTime}>{article.publishedAt}</Text>
                  </LinearGradient>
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
        >
          <Text style={[styles.helpText, { color: PRIMARY }]}>{t('fantasy.helpRules')}</Text>
          <Ionicons name="chevron-forward" size={16} color={PRIMARY} />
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
    backgroundColor: PRIMARY,
    paddingTop: 12,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSide: { width: 36 },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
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
    padding: 16,
  },

  /* No Team CTA */
  ctaCard: {
    margin: 16,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  ctaIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: PRIMARY + '10',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  ctaTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  ctaDesc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'center',
  },
  ctaButton: {
    backgroundColor: PRIMARY,
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
    alignSelf: 'stretch',
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  /* 2. Team Banner */
  teamBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 16,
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
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  teamAvatarText: {
    color: '#FFFFFF',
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
    backgroundColor: SECONDARY_DARK,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  botolaProText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  /* 3. Gameweek Card */
  gwCard: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 16,
  },
  gwHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gwTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PURPLE,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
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
    marginTop: 4,
  },
  gwStatsRow: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  gwStatBox: {
    flex: 1,
    backgroundColor: 'rgba(51,65,85,0.5)',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  gwStatBoxHighlight: {
    backgroundColor: 'rgba(51,65,85,0.5)',
  },
  gwStatBoxPrimary: {
    backgroundColor: PRIMARY,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  gwStatLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  gwStatValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },

  /* 4. Action Grid */
  actionGrid: {
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  /* 5. Leagues & Cups */
  leaguesCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  leagueTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  leagueTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  leagueTabActive: {
    borderBottomColor: PRIMARY,
  },
  leagueTabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  leagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  leagueRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  leagueRowName: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  leagueTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  leagueTypeText: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  leagueRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  leagueRank: {
    fontSize: 14,
    fontWeight: '700',
  },
  viewAllLeaguesRow: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  viewAllLeaguesText: {
    fontSize: 13,
    fontWeight: '600',
  },
  cupsEmpty: {
    padding: 24,
    alignItems: 'center',
  },
  cupsEmptyText: {
    fontSize: 13,
  },

  /* 6. News & Tips */
  newsSection: {
    marginTop: 20,
    paddingTop: 4,
  },
  newsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  newsHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  newsHeaderLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  newsScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  newsCard: {
    width: 200,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  newsCardImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  newsCardGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 40,
  },
  newsCategoryPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  newsCategoryText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  newsCardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  newsCardTime: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    marginTop: 2,
  },

  /* 7. Help */
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 8,
  },
  helpText: {
    fontSize: 14,
    fontWeight: '600',
  },

  bottomSpacer: { height: 40 },
});

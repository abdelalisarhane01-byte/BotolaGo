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
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ArticleCard } from '../../components/news/ArticleCard';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useFixtures } from '../../hooks/useFootballData';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { getCurrentGameweek, getTransferDeadline } from '../../services/gameweekProcessor';
import { BOTOLA_SEASON_ID } from '../../config/env';
import { BOTOLA_TEAMS } from '../../data/teams';
import type { FantasyPlayer } from '../../data/mockFantasyData';
import type { Article } from '../../data/mockData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'FantasyHub'>;

/* ─── Chip definitions per spec ─── */
const CHIP_DEFS = [
  { type: 'wildcard', nameKey: 'chips.wildcard', icon: '\u{1F0CF}', color: '#3498DB' },
  { type: 'free_hit', nameKey: 'chips.freeHit', icon: '\u26A1', color: '#2ECC71' },
  { type: 'bench_boost', nameKey: 'chips.benchBoost', icon: '\u{1F4C8}', color: '#E67E22' },
  { type: 'triple_captain', nameKey: 'chips.tripleCaptain', icon: '\u{1F451}', color: '#9B59B6' },
];

/* ─── Action Button Grid definitions (exact order from spec) ─── */
interface ActionButton {
  labelKey: string;
  icon: string;
  onPress: (nav: any, hasTeam: boolean) => void;
  disabledWhenNoTeam?: boolean;
}

const ACTION_BUTTONS: ActionButton[] = [
  {
    labelKey: 'fantasy.pickTeam',
    icon: 'trophy',
    onPress: (nav) => nav.navigate('CreateTeam'),
  },
  {
    labelKey: 'fantasy.transfers',
    icon: 'swap-horizontal',
    onPress: (nav) => nav.navigate('Transfers'),
    disabledWhenNoTeam: true,
  },
  {
    labelKey: 'fantasy.fixtures',
    icon: 'calendar',
    onPress: (nav) => nav.getParent()?.navigate('Botola', { screen: 'Fixtures' }),
  },
  {
    labelKey: 'fantasy.fixtureDifficulty',
    icon: 'bar-chart',
    onPress: (nav) => nav.navigate('FixtureDifficulty'),
  },
  {
    labelKey: 'fantasy.playerStats',
    icon: 'person',
    onPress: (nav) => nav.getParent()?.navigate('Botola', { screen: 'PlayerSearch' }),
  },
  {
    labelKey: 'fantasy.botolaGoRatings',
    icon: 'star',
    onPress: (nav) => nav.getParent()?.navigate('Stats', { screen: 'Ratings' }),
  },
];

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
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { players: allFantasyPlayers } = useFantasyPlayers();
  const { fixtures } = useFixtures();

  const [teamData, setTeamData] = useState<FantasyTeamData | null>(null);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Chip usage counts
  const [chipUsage, setChipUsage] = useState<Record<string, number>>({});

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

  const hasTeam = teamData !== null && teamData.player_ids && teamData.player_ids.length > 0;

  /* ─── Squad resolution ─── */
  const squadPlayers = useMemo(() => {
    if (!teamData?.player_ids || allFantasyPlayers.length === 0) return [];
    return teamData.player_ids
      .map((id) => allFantasyPlayers.find((p) => p.id === String(id)))
      .filter(Boolean) as FantasyPlayer[];
  }, [teamData, allFantasyPlayers]);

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

      const gw = team?.current_gameweek || (await getCurrentGameweek()) || 1;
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

      // 3. Check live fixtures
      if (fixtures && fixtures.length > 0) {
        const liveStatuses = ['LIVE', 'HT', '1H', '2H', 'ET', 'PEN'];
        const liveMatches = fixtures.filter(
          (f: any) => f.gameweek === gw && liveStatuses.includes(f.status),
        );
        setIsLive(liveMatches.length > 0);
        setLivePts(team?.gw_points || team?.gameweek_points || 0);
      }

      // 4. Load chip usages
      const { data: chipRecords } = await supabase
        .from('fantasy_chips')
        .select('chip_type')
        .eq('user_id', user.id)
        .eq('season_id', BOTOLA_SEASON_ID);
      const counts: Record<string, number> = {};
      for (const rec of chipRecords || []) {
        counts[rec.chip_type] = (counts[rec.chip_type] || 0) + 1;
      }
      setChipUsage(counts);

      // 5. Load user's leagues
      const { data: memberships } = await supabase
        .from('fantasy_league_members')
        .select('league_id')
        .eq('user_id', user.id);
      if (memberships && memberships.length > 0) {
        const leagueIds = memberships.map((m: any) => m.league_id);
        const { data: leagues } = await supabase
          .from('fantasy_leagues')
          .select('id, name')
          .in('id', leagueIds);
        setUserLeagues(
          (leagues || []).map((l: any) => ({ id: l.id, name: l.name })),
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
        .limit(3);
      if (articleData && articleData.length > 0) {
        setArticles(
          articleData.map((a: any) => ({
            id: a.id,
            title: a.title,
            subtitle: a.subtitle || '',
            category: a.category,
            imageColor: '#003399',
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

  /* ─── Formation-based squad grouping for mini pitch ─── */
  const formationGroups = useMemo(() => {
    const gk = squadPlayers.filter((p) => p.position === 'GKP');
    const def = squadPlayers.filter((p) => p.position === 'DEF');
    const mid = squadPlayers.filter((p) => p.position === 'MID');
    const fwd = squadPlayers.filter((p) => p.position === 'FWD');
    return { gk, def, mid, fwd };
  }, [squadPlayers]);

  /* ─── Loading State ─── */
  if (loadingTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <LinearGradient colors={['#00BCD4', '#4CAF50']} style={styles.gradientHeader}>
          <View style={styles.headerRow}>
            <Ionicons name="trophy" size={24} color="#FFFFFF" />
            <Text style={styles.headerTitle}>{t('fantasy.title')}</Text>
          </View>
        </LinearGradient>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="90%" height={60} radius={borderRadius.md} />
          <SkeletonLoader width="90%" height={80} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
          <SkeletonLoader width="90%" height={120} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryAccent}
            colors={[colors.primaryAccent]}
          />
        }
      >
        {/* ─── TOP SECTION: Gradient Header ─── */}
        <LinearGradient colors={['#00BCD4', '#4CAF50']} style={styles.gradientHeader}>
          <View style={styles.headerRow}>
            <Ionicons name="trophy" size={24} color="#FFFFFF" />
            <Text style={styles.headerTitle}>{t('fantasy.title')}</Text>
          </View>
        </LinearGradient>

        {/* ─── Team Name Card ─── */}
        <TouchableOpacity
          style={[styles.teamNameCard, { backgroundColor: colors.surface }]}
          onPress={() => navigation.navigate('CreateTeam')}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.teamNameText,
              { color: hasTeam ? colors.text : colors.primaryAccent },
            ]}
          >
            {hasTeam
              ? `${teamData?.team_name} \u2192`
              : `${t('fantasy.createYourTeam')} \u2192`}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={hasTeam ? colors.text : colors.primaryAccent}
          />
        </TouchableOpacity>

        {/* ─── Gameweek Card ─── */}
        <View style={[styles.gwCard, { backgroundColor: colors.surface }]}>
          <View style={styles.gwPillRow}>
            <View style={styles.gwPill}>
              <Text style={styles.gwPillText}>
                {t('fantasy.gameweek')} {currentGameweek}
              </Text>
            </View>
            {isLive && (
              <View style={styles.liveRow}>
                <LiveDot />
                <Text style={styles.liveText}>{t('fantasy.live')}</Text>
              </View>
            )}
          </View>
          {deadlineText ? (
            <Text style={[styles.gwDeadline, { color: colors.textSecondary || colors.text }]}>
              {deadlineText}
            </Text>
          ) : null}
          {isLive && (
            <Text style={[styles.livePtsText, { color: colors.text }]}>
              {livePts} {t('fantasy.ptsSoFar')}
            </Text>
          )}
        </View>

        {/* ─── Action Button Grid (3×2) ─── */}
        <View style={styles.actionGrid}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={styles.actionRow}>
              {ACTION_BUTTONS.slice(row * 2, row * 2 + 2).map((btn) => {
                const disabled = btn.disabledWhenNoTeam && !hasTeam;
                return (
                  <TouchableOpacity
                    key={btn.labelKey}
                    style={[
                      styles.actionCard,
                      {
                        backgroundColor: colors.surface,
                        ...Platform.select({
                          ios: {
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 1 },
                            shadowOpacity: 0.1,
                            shadowRadius: 2,
                          },
                          android: { elevation: 2 },
                        }),
                      },
                      disabled && { opacity: 0.5 },
                    ]}
                    onPress={() => !disabled && btn.onPress(navigation, hasTeam)}
                    activeOpacity={disabled ? 1 : 0.7}
                    accessibilityLabel={t(btn.labelKey)}
                  >
                    <Ionicons
                      name={btn.icon as any}
                      size={24}
                      color={colors.primaryAccent}
                    />
                    <Text style={[styles.actionLabel, { color: colors.text }]}>
                      {t(btn.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        {/* ─── Chips Status (Horizontal ScrollView) ─── */}
        {hasTeam && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('fantasy.chips')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}
            >
              {CHIP_DEFS.map((chip) => {
                const used = chipUsage[chip.type] || 0;
                const remaining = 2 - used;
                const exhausted = remaining <= 0;
                return (
                  <TouchableOpacity
                    key={chip.type}
                    style={[
                      styles.chipCard,
                      { backgroundColor: colors.surface, borderColor: chip.color },
                      exhausted && { opacity: 0.4 },
                    ]}
                    onPress={() => navigation.navigate('Chips')}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.chipIcon}>{chip.icon}</Text>
                    <Text
                      style={[styles.chipName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {t(chip.nameKey)}
                    </Text>
                    <Text style={[styles.chipRemaining, { color: chip.color }]}>
                      {remaining}/2 {t('chips.remaining')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}

        {/* ─── Leagues & Cups Section ─── */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('fantasy.leaguesAndCups')}
        </Text>

        {/* League/Cup Tabs */}
        <View style={[styles.leagueTabBar, { borderColor: colors.borderLight }]}>
          <TouchableOpacity
            style={[
              styles.leagueTabBtn,
              leagueTab === 'leagues' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 },
            ]}
            onPress={() => setLeagueTab('leagues')}
          >
            <Text
              style={[
                styles.leagueTabText,
                { color: colors.text },
                leagueTab === 'leagues' && { color: colors.primaryAccent, opacity: 1 },
              ]}
            >
              {t('leagues.title')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.leagueTabBtn,
              leagueTab === 'cups' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 },
            ]}
            onPress={() => setLeagueTab('cups')}
          >
            <Text
              style={[
                styles.leagueTabText,
                { color: colors.text },
                leagueTab === 'cups' && { color: colors.primaryAccent, opacity: 1 },
              ]}
            >
              {t('leagues.cups')}
            </Text>
          </TouchableOpacity>
        </View>

        {leagueTab === 'leagues' ? (
          <View style={[styles.leagueContent, { backgroundColor: colors.surface }]}>
            {userLeagues.length > 0 ? (
              userLeagues.map((league, idx) => (
                <View
                  key={league.id}
                  style={[
                    styles.leagueRow,
                    idx < userLeagues.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
                  ]}
                >
                  <Text style={[styles.leagueRank, { color: colors.primaryAccent }]}>
                    {league.rank || idx + 1}
                  </Text>
                  <Text style={[styles.leagueName, { color: colors.text }]}>
                    {league.name}
                  </Text>
                </View>
              ))
            ) : (
              <EmptyState
                icon="people-outline"
                title={t('fantasy.joinLeagueCompete')}
                actionLabel={t('leagues.joinLeague')}
                onAction={() => navigation.navigate('Leagues')}
              />
            )}
          </View>
        ) : (
          <View style={[styles.leagueContent, { backgroundColor: colors.surface }]}>
            <EmptyState
              icon="trophy-outline"
              title={t('common.comingSoon')}
            />
          </View>
        )}

        {/* Action buttons below leagues */}
        <View style={styles.leagueActions}>
          <TouchableOpacity
            style={[styles.leagueActionBtn, { backgroundColor: colors.primaryAccent }]}
            onPress={() => navigation.navigate('Leagues')}
            activeOpacity={0.7}
          >
            <Text style={styles.leagueActionBtnText}>
              + {t('leagues.joinLeague')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.leagueActionBtn,
              {
                backgroundColor: 'transparent',
                borderWidth: 1,
                borderColor: colors.primaryAccent,
              },
            ]}
            onPress={() => navigation.navigate('Leagues')}
            activeOpacity={0.7}
          >
            <Text style={[styles.leagueActionBtnText, { color: colors.primaryAccent }]}>
              {'\u2699'} {t('fantasy.configure')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ─── Squad Overview ─── */}
        {hasTeam ? (
          <>
            <View style={styles.miniPitch}>
              {/* Simplified pitch lines */}
              <View style={styles.pitchCenter} />
              <View style={styles.pitchCircle} />

              {/* Formation rows */}
              <View style={styles.formationRow}>
                {formationGroups.gk.map((p) => (
                  <Text key={p.id} style={styles.pitchPlayerName} numberOfLines={1}>
                    {p.lastName}
                  </Text>
                ))}
              </View>
              <View style={styles.formationRow}>
                {formationGroups.def.map((p) => (
                  <Text key={p.id} style={styles.pitchPlayerName} numberOfLines={1}>
                    {p.lastName}
                  </Text>
                ))}
              </View>
              <View style={styles.formationRow}>
                {formationGroups.mid.map((p) => (
                  <Text key={p.id} style={styles.pitchPlayerName} numberOfLines={1}>
                    {p.lastName}
                  </Text>
                ))}
              </View>
              <View style={styles.formationRow}>
                {formationGroups.fwd.map((p) => (
                  <Text key={p.id} style={styles.pitchPlayerName} numberOfLines={1}>
                    {p.lastName}
                  </Text>
                ))}
              </View>
            </View>

            {/* Stat boxes */}
            <View style={styles.statBoxRow}>
              <View style={[styles.statBox, { backgroundColor: colors.surface }]}>
                <Text style={[styles.statBoxValue, { color: colors.primaryAccent }]}>
                  {teamData?.total_points || 0}
                </Text>
                <Text style={[styles.statBoxLabel, { color: colors.text }]}>
                  {t('fantasy.totalPts')}
                </Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.surface }]}>
                <Text style={[styles.statBoxValue, { color: colors.primaryAccent }]}>
                  {teamData?.gw_points || teamData?.gameweek_points || 0}
                </Text>
                <Text style={[styles.statBoxLabel, { color: colors.text }]}>
                  {t('fantasy.gwPts')}
                </Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: colors.surface }]}>
                <Text style={[styles.statBoxValue, { color: colors.primaryAccent }]}>
                  {teamData?.overall_rank || '-'}
                </Text>
                <Text style={[styles.statBoxLabel, { color: colors.text }]}>
                  {t('fantasy.overallRank')}
                </Text>
              </View>
            </View>
          </>
        ) : (
          /* No team CTA */
          <View style={[styles.noTeamCTA, { backgroundColor: colors.surface }]}>
            <TouchableOpacity
              style={[styles.createTeamBtn, { backgroundColor: colors.primaryAccent }]}
              onPress={() => navigation.navigate('TeamName')}
              activeOpacity={0.8}
            >
              <Text style={styles.createTeamBtnText}>
                {t('fantasy.createYourTeam')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ─── News Section ─── */}
        {articles.length > 0 && (
          <>
            <View style={styles.newsHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                {t('fantasy.fantasyNews')}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  (navigation as any).getParent()?.navigate('Latest')
                }
              >
                <Text style={[styles.viewAllLink, { color: colors.primaryAccent }]}>
                  {t('common.viewAll')} {'\u2192'}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.newsScroll}
            >
              {articles.map((article) => (
                <View key={article.id} style={styles.newsCardWrap}>
                  <ArticleCard article={article} />
                </View>
              ))}
            </ScrollView>
          </>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Gradient Header */
  gradientHeader: {
    height: 120,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Loading */
  loadingContainer: {
    padding: spacing.md,
    gap: spacing.md,
  },

  /* Team Name Card */
  teamNameCard: {
    marginHorizontal: spacing.md,
    marginTop: -spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
      android: { elevation: 3 },
    }),
  },
  teamNameText: {
    ...typography.label,
    fontSize: 16,
    flex: 1,
  },

  /* Gameweek Card */
  gwCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    padding: 12,
  },
  gwPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  gwPill: {
    backgroundColor: '#6C5CE7',
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  gwPillText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  gwDeadline: {
    ...typography.bodySmall,
    marginTop: spacing.sm,
    fontSize: 13,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF0000',
  },
  liveText: {
    color: '#FF0000',
    fontWeight: '700',
    fontSize: 12,
  },
  livePtsText: {
    ...typography.bodySmall,
    marginTop: spacing.xs,
    fontSize: 13,
  },

  /* Action Grid */
  actionGrid: {
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
    gap: spacing.sm,
  },
  actionLabel: {
    ...typography.body,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },

  /* Section Title */
  sectionTitle: {
    ...typography.headlineSmall,
    fontSize: 16,
    fontWeight: '700',
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },

  /* Chips */
  chipsScroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  chipCard: {
    width: 100,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    marginRight: spacing.sm,
  },
  chipIcon: {
    fontSize: 24,
  },
  chipName: {
    ...typography.labelSmall,
    fontSize: 11,
    textTransform: 'none',
    marginTop: 4,
    textAlign: 'center',
  },
  chipRemaining: {
    ...typography.bodySmall,
    fontSize: 10,
    marginTop: 2,
  },

  /* Leagues & Cups */
  leagueTabBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  leagueTabBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  leagueTabText: {
    ...typography.label,
    fontSize: 14,
    opacity: 0.5,
  },
  leagueContent: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  leagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  leagueRank: {
    ...typography.label,
    fontSize: 16,
    width: 30,
    textAlign: 'center',
  },
  leagueName: {
    ...typography.body,
    flex: 1,
  },
  leagueActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  leagueActionBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leagueActionBtnText: {
    ...typography.label,
    fontSize: 14,
    color: '#FFFFFF',
  },

  /* Mini Pitch */
  miniPitch: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    height: 180,
    backgroundColor: '#2E7D32',
    borderRadius: borderRadius.md,
    justifyContent: 'space-evenly',
    paddingVertical: spacing.sm,
    overflow: 'hidden',
  },
  pitchCenter: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  pitchCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 40,
    height: 40,
    marginLeft: -20,
    marginTop: -20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  formationRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  pitchPlayerName: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    maxWidth: 60,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 3,
    overflow: 'hidden',
  },

  /* Stat Boxes */
  statBoxRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  statBox: {
    flex: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  statBoxValue: {
    ...typography.headline,
    fontSize: 18,
  },
  statBoxLabel: {
    ...typography.bodySmall,
    fontSize: 11,
    opacity: 0.6,
    marginTop: 2,
  },

  /* No Team CTA */
  noTeamCTA: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    alignItems: 'center',
  },
  createTeamBtn: {
    width: '100%',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  createTeamBtnText: {
    ...typography.label,
    fontSize: 16,
    color: '#FFFFFF',
  },

  /* News */
  newsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
  },
  viewAllLink: {
    ...typography.label,
    fontSize: 13,
  },
  newsScroll: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  newsCardWrap: {
    width: 200,
    marginRight: spacing.sm,
  },

  bottomSpacer: { height: spacing.xxl },
});

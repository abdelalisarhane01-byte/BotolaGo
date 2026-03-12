import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { TeamLogo } from '../../components/league/TeamLogo';
import { spacing, borderRadius, typography } from '../../core/theme';
import { usePlayerDetail, useFixtures } from '../../hooks/useFootballData';
import { getRatingTier } from '../../services/ratingService';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'PlayerProfile'>;

/* ── Helpers ─────────────────────────────────────────────────────────── */

/** Convert 0-100 rating → display string (e.g. 78 → "7.8") */
function fmtRating(r: number): string {
  if (!r || r <= 0) return '-';
  return (r / 10).toFixed(1);
}

/** Rating-tier circle color (data-driven, allowed per rules) */
function ratingBg(rating: number): string {
  if (rating >= 70) return '#16a34a';
  if (rating >= 60) return '#eab308';
  if (rating > 0) return '#ef4444';
  return '#9ca3af';
}

/** FDR difficulty bar color (data-driven, allowed per rules) */
function fdrColor(d: number): string {
  if (d <= 2) return '#16a34a';
  if (d === 3) return '#eab308';
  return '#ef4444';
}

/* ── Sub-components ──────────────────────────────────────────────────── */

function StatRow({ label, value, cardIcon, colors }: {
  label: string;
  value: string | number;
  cardIcon?: 'yellow' | 'red';
  colors: any;
}) {
  return (
    <View style={[st.statRow, { borderBottomColor: colors.borderLight }]}>
      <Text style={[st.statLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={st.statRowRight}>
        {cardIcon === 'yellow' && <View style={[st.cardRect, { backgroundColor: '#facc15' }]} />}
        {cardIcon === 'red' && <View style={[st.cardRect, { backgroundColor: '#ef4444' }]} />}
        <Text style={[st.statVal, { color: colors.text }]}>{value}</Text>
      </View>
    </View>
  );
}

function Bone({ w, h, r, color }: { w: number | string; h: number; r?: number; color: string }) {
  return (
    <View
      style={{
        width: w as any,
        height: h,
        borderRadius: r ?? borderRadius.sm,
        backgroundColor: color,
        opacity: 0.35,
      }}
    />
  );
}

/* ── Main Screen ─────────────────────────────────────────────────────── */

export function PlayerProfileScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { player, loading, error, refresh } = usePlayerDetail(route.params.playerId);
  const { fixtures } = useFixtures();

  const [fantasyPrice, setFantasyPrice] = useState<number | null>(null);
  const [fantasyPts, setFantasyPts] = useState<number>(0);
  const [ownership, setOwnership] = useState<number>(0);
  const [isInSquad, setIsInSquad] = useState(false);
  const [currentGW, setCurrentGW] = useState(0);
  const [form, setForm] = useState<{ gw: number; rating: number }[]>([]);
  const [upcoming, setUpcoming] = useState<
    { label: string; opp: string; home: boolean; fdr: number }[]
  >([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadExtra = useCallback(async () => {
    if (!player) return;
    const pid = Number(route.params.playerId);

    try {
      const { data: pRow } = await supabase
        .from('players').select('fantasy_price').eq('id', pid).maybeSingle();
      setFantasyPrice(pRow?.fantasy_price ?? null);

      const { data: allTeams } = await supabase
        .from('fantasy_teams').select('player_ids').eq('season_id', BOTOLA_SEASON_ID);
      if (allTeams && allTeams.length > 0) {
        const cnt = allTeams.filter(
          (ft: any) => (ft.player_ids || []).includes(pid),
        ).length;
        setOwnership(Math.round((cnt / allTeams.length) * 100));
      }

      if (user) {
        const { data: myTeam } = await supabase
          .from('fantasy_teams').select('player_ids')
          .eq('user_id', user.id).eq('season_id', BOTOLA_SEASON_ID).maybeSingle();
        setIsInSquad(myTeam ? (myTeam.player_ids || []).includes(pid) : false);
      }
    } catch { /* non-critical */ }

    try {
      const { data: ratings } = await supabase
        .from('player_ratings').select('gameweek, rating')
        .eq('player_id', pid).order('gameweek', { ascending: false }).limit(6);
      if (ratings && ratings.length > 0) {
        setForm(
          ratings.reverse().map((r: any) => ({
            gw: r.gameweek || 0,
            rating: Math.round(r.rating || 0),
          })),
        );
        setCurrentGW(Math.max(...ratings.map((r: any) => r.gameweek || 0)));
      }
    } catch { /* non-critical */ }

    if (fixtures && player.team) {
      const tid = player.team.id;
      const now = new Date();
      const up = fixtures
        .filter(
          (f) =>
            new Date(f.date) > now &&
            (f.homeTeam?.id === tid || f.awayTeam?.id === tid),
        )
        .slice(0, 3)
        .map((f, i) => {
          const home = f.homeTeam?.id === tid;
          return {
            label: `GW ${(f as any).matchweek || currentGW + i + 1}`,
            opp: home
              ? f.awayTeam?.shortName || '?'
              : f.homeTeam?.shortName || '?',
            home,
            fdr: home ? 2 : 4,
          };
        });
      setUpcoming(up);
    }
  }, [player, user, fixtures, route.params.playerId, currentGW]);

  useEffect(() => {
    loadExtra();
  }, [loadExtra]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    await loadExtra();
    setRefreshing(false);
  }, [refresh, loadExtra]);

  const headerPadTop = insets.top + spacing.xs;

  /* ── Skeleton loading ── */
  if (loading && !player) {
    return (
      <View style={[st.root, { backgroundColor: colors.background }]}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={[st.hero, { paddingTop: headerPadTop }]}
        >
          <View style={st.headerRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={st.headerBtn}
              accessibilityLabel={t('common.back', { defaultValue: 'Go back' })}
            >
              <Ionicons name="chevron-back" size={24} color={colors.textWhite} />
            </Pressable>
            <View />
          </View>
          <View style={{ alignItems: 'center', gap: spacing.sm }}>
            <Bone w={96} h={96} r={48} color="rgba(255,255,255,0.2)" />
            <Bone w={180} h={24} r={6} color="rgba(255,255,255,0.2)" />
            <Bone w={100} h={14} r={6} color="rgba(255,255,255,0.15)" />
          </View>
        </LinearGradient>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Bone w="100%" h={76} r={borderRadius.md} color={colors.border} />
          <Bone w="100%" h={170} r={borderRadius.md} color={colors.border} />
          <Bone w="100%" h={56} r={borderRadius.md} color={colors.border} />
          <Bone w="100%" h={280} r={borderRadius.md} color={colors.border} />
        </View>
      </View>
    );
  }

  /* ── Error state ── */
  if (error || !player) {
    return (
      <View style={[st.root, { backgroundColor: colors.background }]}>
        <View style={[st.headerRow, { paddingTop: headerPadTop, paddingHorizontal: spacing.md }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={[st.headerBtn, { backgroundColor: colors.borderLight }]}
            accessibilityLabel={t('common.back', { defaultValue: 'Go back' })}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <View />
        </View>
        <View style={st.centered}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[st.errorTxt, { color: colors.textSecondary }]}>
            {error || t('player.notFound', { defaultValue: 'Player not found' })}
          </Text>
          <Pressable
            style={[st.retryBtn, { backgroundColor: colors.primary }]}
            onPress={refresh}
            accessibilityLabel={t('common.retry', { defaultValue: 'Retry' })}
          >
            <Ionicons name="refresh" size={18} color={colors.textWhite} />
            <Text style={st.retryTxt}>
              {t('common.retry', { defaultValue: 'Retry' })}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const stats = player.stats;
  const tier = getRatingTier(player.rating);
  const gwTag = currentGW > 0 ? `GW ${currentGW}` : '';
  const hdrBg = isDark ? 'rgba(30,41,59,0.5)' : 'rgba(248,250,252,0.5)';

  return (
    <View style={[st.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* ── 1. Hero ── */}
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={[st.hero, { paddingTop: headerPadTop }]}
        >
          <View style={st.headerRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={st.headerBtn}
              accessibilityLabel={t('common.back', { defaultValue: 'Go back' })}
            >
              <Ionicons name="chevron-back" size={24} color={colors.textWhite} />
            </Pressable>
            <Pressable
              style={st.headerBtn}
              accessibilityLabel={t('common.share', { defaultValue: 'Share' })}
            >
              <Ionicons name="share-outline" size={22} color={colors.textWhite} />
            </Pressable>
          </View>

          {/* Photo ring + team badge */}
          <View style={st.photoWrap}>
            <View style={[st.photoRing, { borderColor: isDark ? colors.surface : colors.textWhite }]}>
              <PlayerPhoto
                imageUrl={player.imagePath || undefined}
                playerName={`${player.firstName} ${player.lastName}`}
                size={96}
                teamColor={player.team?.color}
              />
            </View>
            <View
              style={[
                st.teamBadge,
                { backgroundColor: colors.surface, borderColor: colors.borderLight },
              ]}
            >
              <TeamLogo team={player.team} size={24} />
            </View>
          </View>

          <Text style={st.heroName}>
            {player.firstName} {player.lastName}
          </Text>
          <Text style={st.heroTeam}>{player.team.name}</Text>

          <View style={st.pills}>
            <View style={st.pill}>
              <Text style={st.pillTxt}>{player.position.toUpperCase()}</Text>
            </View>
            {player.nationality ? (
              <View style={st.pill}>
                <Text style={st.pillTxt}>{player.nationality}</Text>
              </View>
            ) : null}
            {player.jerseyNumber ? (
              <View style={st.pill}>
                <Text style={st.pillTxt}>#{player.jerseyNumber}</Text>
              </View>
            ) : null}
          </View>
        </LinearGradient>

        {/* ── Content below hero ── */}
        <View style={st.content}>
          {/* ── 2. Key Stats ── */}
          <View
            style={[
              st.keyStats,
              { backgroundColor: colors.surface, borderColor: colors.borderLight },
            ]}
          >
            {[
              { lbl: t('player.apps'), val: String(stats.appearances), accent: false },
              { lbl: t('player.goals'), val: String(stats.goals), accent: false },
              { lbl: t('player.assists'), val: String(stats.assists), accent: false },
              { lbl: t('player.rating'), val: fmtRating(player.rating), accent: true },
            ].map((item, i, arr) => (
              <React.Fragment key={item.lbl}>
                <View style={st.keyStatCol}>
                  <Text style={[st.keyStatLbl, { color: colors.textSecondary }]}>
                    {item.lbl.toUpperCase()}
                  </Text>
                  {item.accent ? (
                    <View style={[st.ratingChip, { backgroundColor: tier.color + '20' }]}>
                      <Text style={[st.keyStatNum, { color: tier.color }]}>
                        {item.val}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[st.keyStatNum, { color: colors.text }]}>
                      {item.val}
                    </Text>
                  )}
                </View>
                {i < arr.length - 1 && (
                  <View style={[st.divider, { backgroundColor: colors.borderLight }]} />
                )}
              </React.Fragment>
            ))}
          </View>

          {/* ── 3. Fantasy Card ── */}
          <View
            style={[
              st.card,
              { backgroundColor: colors.surface, borderColor: colors.borderLight },
            ]}
          >
            <View
              style={[
                st.cardHdr,
                { borderBottomColor: colors.borderLight, backgroundColor: hdrBg },
              ]}
            >
              <View style={st.cardHdrLeft}>
                <Ionicons name="people" size={18} color={colors.primary} />
                <Text style={[st.cardHdrTitle, { color: colors.text }]}>
                  {t('player.fantasy', { defaultValue: 'Fantasy' })}
                </Text>
              </View>
              {gwTag ? (
                <View style={[st.gwChip, { backgroundColor: colors.primary + '15' }]}>
                  <Text style={[st.gwChipTxt, { color: colors.primary }]}>{gwTag}</Text>
                </View>
              ) : null}
            </View>

            <View style={st.fantasyGrid}>
              <View style={st.fStat}>
                <Text style={[st.fStatLbl, { color: colors.textSecondary }]}>
                  {t('player.price')}
                </Text>
                <Text style={[st.fStatVal, { color: colors.text }]}>
                  {fantasyPrice != null ? `${fantasyPrice.toFixed(1)}M` : '---'}
                </Text>
              </View>
              <View style={st.fStat}>
                <Text style={[st.fStatLbl, { color: colors.textSecondary }]}>
                  {t('player.owned')}
                </Text>
                <Text style={[st.fStatVal, { color: colors.text }]}>{ownership}%</Text>
              </View>
              <View style={st.fStat}>
                <Text style={[st.fStatLbl, { color: colors.textSecondary }]}>
                  {t('common.pts', { defaultValue: 'Points' })}
                </Text>
                <Text style={[st.fStatVal, { color: colors.primary }]}>{fantasyPts}</Text>
              </View>
            </View>

            {!isInSquad && (
              <Pressable
                style={[st.addBtn, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
                onPress={() => {
                  if (!user) {
                    crossPlatformAlert(
                      t('common.error'),
                      t('player.signInRequired', {
                        defaultValue: 'Sign in to manage your squad',
                      }),
                    );
                    return;
                  }
                  (navigation as any).navigate('FantasyHub');
                }}
                accessibilityLabel={t('player.addToSquad')}
              >
                <Ionicons name="add-circle" size={20} color={colors.textWhite} />
                <Text style={st.addBtnTxt}>{t('player.addToSquad')}</Text>
              </Pressable>
            )}
          </View>

          {/* ── 4. Form Guide ── */}
          <View>
            <Text style={[st.secTitle, { color: colors.text }]}>
              {t('player.formGuide')}
            </Text>
            {form.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={st.hScroll}
              >
                {form.map((e) => (
                  <View key={e.gw} style={st.formItem}>
                    <Text style={[st.formGw, { color: colors.textSecondary }]}>
                      GW{e.gw}
                    </Text>
                    <View
                      style={[
                        st.formCircle,
                        {
                          backgroundColor: ratingBg(e.rating),
                          borderColor: isDark ? colors.surface : colors.textWhite,
                        },
                      ]}
                    >
                      <Text style={st.formVal}>{fmtRating(e.rating)}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text style={[st.emptyTxt, { color: colors.textSecondary }]}>
                {t('player.noDataYet', { defaultValue: 'No rating data yet' })}
              </Text>
            )}
          </View>

          {/* ── 5. Upcoming Fixtures ── */}
          <View>
            <Text style={[st.secTitle, { color: colors.text }]}>
              {t('player.upcomingFixtures')}
            </Text>
            {upcoming.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={st.hScroll}
              >
                {upcoming.map((fx, i) => (
                  <View
                    key={i}
                    style={[
                      st.fixCard,
                      { backgroundColor: colors.surface, borderColor: colors.borderLight },
                    ]}
                  >
                    <Text style={[st.fixGw, { color: colors.textSecondary }]}>
                      {fx.label}
                    </Text>
                    <View style={st.fixRow}>
                      <Text style={[st.fixOpp, { color: colors.text }]}>{fx.opp}</Text>
                      <View style={[st.haBadge, { backgroundColor: colors.borderLight }]}>
                        <Text style={[st.haTxt, { color: colors.textSecondary }]}>
                          {fx.home ? 'H' : 'A'}
                        </Text>
                      </View>
                    </View>
                    <View style={[st.fdrBar, { backgroundColor: colors.borderLight }]}>
                      <View
                        style={[
                          st.fdrFill,
                          {
                            backgroundColor: fdrColor(fx.fdr),
                            width: `${Math.min(fx.fdr * 20, 100)}%` as any,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text style={[st.emptyTxt, { color: colors.textSecondary }]}>
                {t('player.noUpcoming', { defaultValue: 'No upcoming fixtures' })}
              </Text>
            )}
          </View>

          {/* ── 6. Season Stats ── */}
          <View
            style={[
              st.card,
              { backgroundColor: colors.surface, borderColor: colors.borderLight },
            ]}
          >
            <View
              style={[
                st.cardHdr,
                { borderBottomColor: colors.borderLight, backgroundColor: hdrBg },
              ]}
            >
              <View style={st.cardHdrLeft}>
                <Ionicons name="bar-chart" size={18} color={colors.textSecondary} />
                <Text style={[st.cardHdrTitle, { color: colors.text }]}>
                  {t('player.seasonStats')}
                </Text>
              </View>
            </View>
            <StatRow label={t('player.appearances')} value={stats.appearances} colors={colors} />
            <StatRow label={t('player.goals')} value={stats.goals} colors={colors} />
            <StatRow label={t('player.assists')} value={stats.assists} colors={colors} />
            <StatRow
              label={t('player.yellowCards')}
              value={stats.yellowCards}
              cardIcon="yellow"
              colors={colors}
            />
            <StatRow
              label={t('player.redCards')}
              value={stats.redCards}
              cardIcon="red"
              colors={colors}
            />
            <StatRow
              label={t('player.minutesPlayed')}
              value={`${stats.minutesPlayed.toLocaleString()}'`}
              colors={colors}
            />
            <StatRow
              label={t('player.shotsOnTarget')}
              value={stats.shotsOnTarget}
              colors={colors}
            />
          </View>
        </View>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </View>
  );
}

/* ── Styles ───────────────────────────────────────────────────────────── */

const SHADOW_SM = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 2,
  elevation: 1,
} as const;

const st = StyleSheet.create({
  root: { flex: 1 },

  /* Hero */
  hero: {
    paddingBottom: spacing.xl + spacing.sm,
    alignItems: 'center',
    borderBottomLeftRadius: borderRadius.lg,
    borderBottomRightRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  headerBtn: {
    width: spacing.xxl,
    height: spacing.xxl,
    borderRadius: spacing.lg,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoWrap: { marginBottom: spacing.md },
  photoRing: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...SHADOW_SM,
  },
  teamBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    borderRadius: borderRadius.full,
    padding: 3,
    borderWidth: 2,
    ...SHADOW_SM,
  },
  heroName: {
    ...typography.headline,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  heroTeam: {
    ...typography.bodySmall,
    color: '#93c5fd', // blue-300 — always on dark gradient
    fontWeight: '500',
    marginBottom: spacing.sm,
  },
  pills: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: spacing.smd,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  pillTxt: {
    ...typography.labelSmall,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  /* Content below hero */
  content: {
    marginTop: -spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },

  /* Key Stats */
  keyStats: {
    flexDirection: 'row',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    ...SHADOW_SM,
  },
  keyStatCol: { flex: 1, alignItems: 'center', gap: spacing.xs },
  keyStatLbl: { ...typography.overline, letterSpacing: 0.5 },
  keyStatNum: { ...typography.headlineSmall },
  divider: { width: 1, height: spacing.xl },
  ratingChip: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: borderRadius.sm },

  /* Card (shared) */
  card: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    ...SHADOW_SM,
  },
  cardHdr: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
  },
  cardHdrLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardHdrTitle: { ...typography.label, fontSize: 16 },
  gwChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: spacing.xs,
  },
  gwChipTxt: { ...typography.labelSmall, textTransform: 'none' as const },

  /* Fantasy grid */
  fantasyGrid: { flexDirection: 'row', padding: spacing.md },
  fStat: { flex: 1, alignItems: 'center' },
  fStatLbl: { ...typography.caption, marginBottom: spacing.xs },
  fStatVal: { ...typography.label, fontSize: 16 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: spacing.xxl,
    borderRadius: borderRadius.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  addBtnTxt: { ...typography.label, color: '#FFFFFF', fontSize: 15 },

  /* Section */
  secTitle: {
    ...typography.label,
    fontSize: 16,
    marginBottom: spacing.sm,
    paddingHorizontal: 2,
  },
  emptyTxt: { ...typography.bodySmall, fontSize: 13, paddingVertical: spacing.sm },

  /* Horizontal scrolls */
  hScroll: { gap: spacing.smd, paddingHorizontal: 2, paddingBottom: spacing.sm },

  /* Form guide */
  formItem: { alignItems: 'center', gap: spacing.xs, minWidth: spacing.xxl },
  formGw: { ...typography.overline, textTransform: 'uppercase' },
  formCircle: {
    width: spacing.xxl,
    height: spacing.xxl,
    borderRadius: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    ...SHADOW_SM,
  },
  formVal: { ...typography.label, color: '#FFFFFF', fontSize: 13 },

  /* Fixture cards */
  fixCard: {
    minWidth: 100,
    padding: spacing.smd,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  fixGw: { ...typography.overline, fontWeight: '700', textTransform: 'uppercase' },
  fixRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fixOpp: { ...typography.label },
  haBadge: { paddingHorizontal: spacing.xs, paddingVertical: 1, borderRadius: 3 },
  haTxt: { ...typography.overline },
  fdrBar: { width: '100%', height: 4, borderRadius: 2 },
  fdrFill: { height: 4, borderRadius: 2 },

  /* Stats table */
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  statRowRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardRect: { width: spacing.smd, height: spacing.md, borderRadius: 2 },
  statLabel: { ...typography.bodySmall, fontWeight: '500' },
  statVal: { ...typography.label },

  /* Error / centered */
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorTxt: { ...typography.bodySmall, textAlign: 'center' },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.smd,
    borderRadius: borderRadius.sm,
  },
  retryTxt: { ...typography.label, color: '#FFFFFF' },
});

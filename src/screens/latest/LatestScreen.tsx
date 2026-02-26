/**
 * LatestScreen — "Botola Go News Feed"
 * Layout rebuilt from Stitch HTML screen 2b47199a095c454fa70f25fda0ca3990.
 * Uses app theme system (useAppTheme) and shared components (TeamLogo, PlayerPhoto).
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
  FlatList,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from '../../components/league/TeamLogo';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { useLatestFeed } from '../../hooks/useLatestFeed';
import type { TopRatedPlayer } from '../../hooks/useLatestFeed';
import type { Article, Fixture } from '../../data/mockData';
import type { FullStanding } from '../../data/mockTableData';
import type { LatestStackParamList } from '../../core/LatestStack';

type Props = NativeStackScreenProps<LatestStackParamList, 'LatestHome'>;

/* Stitch shadow-sm — used on cards/rows throughout the design */
const SHADOW_SM = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 } as const,
  shadowOpacity: 0.05,
  shadowRadius: 2,
  elevation: 1,
};

/* ─── Ring wrapper for TeamLogo (Stitch: ring-1 ring-slate-100) ───────── */
function RingedTeamLogo({ team, size, borderColor }: { team: Fixture['homeTeam']; size: number; borderColor: string }) {
  return (
    <View style={{ width: size + 2, height: size + 2, borderRadius: (size + 2) / 2, borderWidth: 1, borderColor, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <TeamLogo team={team} size={size} />
    </View>
  );
}

/* ─── Ring-offset wrapper for PlayerPhoto (Stitch: ring-2 ring-offset-2) ─ */
function RingedPlayerPhoto({ player, ringColor, colors }: { player: TopRatedPlayer; ringColor: string; colors: any }) {
  const photoSize = 56;
  const ringWidth = 2;
  const offsetGap = 3;
  const outerSize = photoSize + (offsetGap + ringWidth) * 2;

  return (
    <View style={{ width: outerSize, height: outerSize, borderRadius: outerSize / 2, borderWidth: ringWidth, borderColor: ringColor, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: outerSize - ringWidth * 2, height: outerSize - ringWidth * 2, borderRadius: (outerSize - ringWidth * 2) / 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        <PlayerPhoto
          imageUrl={player.photo_url || undefined}
          playerName={player.player_name}
          size={photoSize}
          teamColor={player.team_color}
        />
      </View>
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   MAIN SCREEN
   ══════════════════════════════════════════════════════════════════════════════ */
export function LatestScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { articles, fixtures, standings, topRated, loading, error, refresh } = useLatestFeed();

  const parentNav = navigation.getParent();
  const goTo = (screen?: string, params?: any) => {
    if (parentNav) parentNav.navigate('Botola', screen ? { screen, params } : undefined);
  };
  const openArticle = (id: number) => navigation.navigate('ArticleDetail', { articleId: id });

  const hero = articles[0] ?? null;
  const news = articles.slice(1, 4);
  const mw = standings.length > 0 ? Math.max(...standings.map((s) => s.played || 0)) : null;

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  return (
    <SafeAreaView style={[$.root, { backgroundColor: colors.background }]} edges={['top']}>

      {/* ═══════════════════ 1. HEADER ═══════════════════
          Stitch: sticky, bg-white/90 backdrop-blur-md, px-4 py-3, border-b slate-100
          LEFT: [B] box 32px rounded bg-primary + "BOTOLA GO" text-xl bold
          RIGHT: search 40px rounded-full bg-slate-50 */}
      <View style={[$.header, { backgroundColor: colors.surface + 'E6', borderBottomColor: colors.borderLight }]}>
        <View style={$.headerLeft}>
          <View style={[$.logoBox, { backgroundColor: colors.primary }]}>
            <Text style={[$.logoLetter, { color: colors.textWhite }]}>B</Text>
          </View>
          <Text style={[$.logoTitle, { color: colors.text }]}>BOTOLA GO</Text>
        </View>
        <Pressable
          style={[$.searchBtn, { backgroundColor: colors.background }]}
          accessibilityLabel={t('common.search')}
          accessibilityRole="button"
        >
          <Ionicons name="search" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        {loading && !refreshing ? (
          <SkeletonPlaceholder colors={colors} />
        ) : error && !refreshing ? (
          /* ═══════════════════ ERROR STATE ═══════════════════ */
          <View style={$.errorWrap} accessibilityLabel="Error loading feed">
            <Ionicons name="alert-circle-outline" size={40} color={colors.error} />
            <Text style={[$.errorText, { color: colors.error }]}>{error}</Text>
            <Pressable
              style={[$.retryBtn, { borderColor: colors.error }]}
              onPress={onRefresh}
              accessibilityLabel={t('common.retry')}
              accessibilityRole="button"
            >
              <Ionicons name="refresh-outline" size={16} color={colors.error} />
              <Text style={[$.retryText, { color: colors.error }]}>{t('common.retry')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* ═══════════════════ 2. HERO ARTICLE ═══════════════════
                Stitch: p-4 pb-2 wrapper. Card: h-220, rounded-xl, overflow-hidden.
                Gradient: from-transparent via-black/40 to-black/90.
                Pill: rounded-full bg-primary, text-xs semibold.
                Title: text-xl bold white. Date: text-xs slate-300 medium. */}
            <View style={$.heroPad}>
              {hero ? (
                <Pressable
                  onPress={() => openArticle(hero.id)}
                  style={[$.heroCard, { backgroundColor: colors.border }]}
                  accessibilityLabel={hero.title}
                  accessibilityRole="button"
                >
                  {hero.imageUrl ? (
                    <Image source={{ uri: hero.imageUrl }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                  ) : (
                    <View style={[StyleSheet.absoluteFillObject, { backgroundColor: hero.imageColor || colors.primaryDark }]} />
                  )}
                  <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.9)']}
                    style={StyleSheet.absoluteFillObject}
                  />
                  <View style={$.heroBottom}>
                    <View style={[$.heroPill, { backgroundColor: colors.primary }]}>
                      <Text style={[$.heroPillText, { color: colors.textWhite }]}>{hero.category}</Text>
                    </View>
                    <Text style={[$.heroTitle, { color: colors.textWhite }]} numberOfLines={2}>{hero.title}</Text>
                    <Text style={[$.heroDate, { color: colors.textWhite, opacity: 0.7 }]}>{hero.publishedAt}</Text>
                  </View>
                </Pressable>
              ) : (
                <View style={[$.heroCard, { backgroundColor: colors.primary, justifyContent: 'flex-end', padding: spacing.md }]}>
                  <Text style={{ color: colors.textWhite, fontSize: 28, fontWeight: '800', letterSpacing: 4, opacity: 0.8 }}>BOTOLA GO</Text>
                </View>
              )}
            </View>

            {/* ═══════════════════ 3. MATCHWEEK HEADER ═══════════════════
                Stitch: flex between, px-4 pt-4 pb-2.
                Title: text-lg bold. Link: text-sm medium text-primary. */}
            <View style={$.mwHeader}>
              <Text style={[$.mwTitle, { color: colors.text }]}>
                {mw ? `${t('latest.matchweek')} ${mw}` : t('latest.fixtures')}
              </Text>
              <Pressable
                onPress={() => goTo('Fixtures')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel={t('common.viewAll')}
                accessibilityRole="button"
              >
                <Text style={[$.mwLink, { color: colors.primary }]}>{t('common.viewAll')}</Text>
              </Pressable>
            </View>

            {/* ═══════════════════ 4. FIXTURES LIST ═══════════════════
                Stitch: px-4 flex-col gap-2. Row: h-52, rounded-lg, bg-white,
                px-3, shadow-sm, border slate-100.
                Home: flex-1 gap-3, logo 24px with ring-1, name text-sm medium.
                Center: w-60 rounded border bg-slate-50 py-1, text-xs bold.
                Away: mirrored. */}
            <View style={$.fixtureList}>
              {fixtures.length === 0 ? (
                <Text style={[$.emptyText, { color: colors.textSecondary }]}>{t('latest.noFixtures')}</Text>
              ) : (
                fixtures.map((f) => (
                  <Pressable
                    key={f.id}
                    style={[$.fixtureRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                    onPress={() => goTo('MatchDetail', { matchId: f.id })}
                    accessibilityLabel={`${f.homeTeam.shortName} vs ${f.awayTeam.shortName}`}
                    accessibilityRole="button"
                  >
                    {/* Home side */}
                    <View style={$.fxSide}>
                      <RingedTeamLogo team={f.homeTeam} size={24} borderColor={colors.borderLight} />
                      <Text style={[$.fxName, { color: colors.text }]} numberOfLines={1}>{f.homeTeam.shortName}</Text>
                    </View>
                    {/* Center time box */}
                    <View style={[$.fxCenter, { borderColor: colors.border, backgroundColor: colors.background }]}>
                      <Text style={[$.fxTime, { color: colors.text }]}>
                        {f.status === 'finished' ? `${f.homeScore}-${f.awayScore}` : f.kickoffTime}
                      </Text>
                    </View>
                    {/* Away side */}
                    <View style={[$.fxSide, { justifyContent: 'flex-end' }]}>
                      <Text style={[$.fxName, { color: colors.text, textAlign: 'right' }]} numberOfLines={1}>{f.awayTeam.shortName}</Text>
                      <RingedTeamLogo team={f.awayTeam} size={24} borderColor={colors.borderLight} />
                    </View>
                  </Pressable>
                ))
              )}
            </View>

            {/* ═══════════════════ 5. LEAGUE TABLE ═══════════════════
                Stitch: mt-6 px-4. Card: rounded-xl, border, shadow-sm, overflow-hidden.
                Banner: gradient primary→blue-600, px-4 py-2.
                Thead: bg-slate-50, border-b. #, Team, PL, GD, PTS.
                Tbody rows: divide-y. pos border-l-4 transparent,
                team (logo 20px + name), PL, GD, PTS (bold right). */}
            <View style={$.tableWrap}>
              <View style={[$.tableCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {/* Banner */}
                <Pressable
                  onPress={() => goTo('Tables')}
                  accessibilityLabel={t('latest.leagueTable')}
                  accessibilityRole="button"
                >
                  <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={$.tableBanner}>
                    <Text style={[$.tableBannerText, { color: colors.textWhite }]}>{t('latest.leagueTable').toUpperCase()}</Text>
                    <Ionicons name="arrow-forward" size={16} color={colors.textWhite} />
                  </LinearGradient>
                </Pressable>

                {/* Thead */}
                <View style={[$.tHead, { backgroundColor: colors.background, borderBottomColor: colors.borderLight }]}>
                  <Text style={[$.th, $.thPos, { color: colors.textSecondary }]}>#</Text>
                  <Text style={[$.th, $.thTeam, { color: colors.textSecondary }]}>{t('standings.team')}</Text>
                  <Text style={[$.th, $.thStat, { color: colors.textSecondary }]}>PL</Text>
                  <Text style={[$.th, $.thStat, { color: colors.textSecondary }]}>GD</Text>
                  <Text style={[$.th, $.thPts, { color: colors.text }]}>PTS</Text>
                </View>

                {/* Tbody */}
                {standings.length === 0 ? (
                  <Text style={[$.emptyText, { color: colors.textSecondary, padding: spacing.md }]}>{t('latest.noStandings')}</Text>
                ) : (
                  standings.map((s, idx) => (
                    <View key={s.position} style={[$.tRow, idx < standings.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.borderLight }]}>
                      <View style={$.tRowPosCell}>
                        <Text style={[$.tRowPos, { color: colors.textSecondary }]}>{s.position}</Text>
                      </View>
                      <View style={$.tRowTeamCell}>
                        <RingedTeamLogo team={s.team} size={20} borderColor={colors.borderLight} />
                        <Text style={[$.tRowTeamName, { color: colors.text }]} numberOfLines={1}>{s.team.shortName}</Text>
                      </View>
                      <Text style={[$.tRowStat, { color: colors.textSecondary }]}>{s.played}</Text>
                      <Text style={[$.tRowStat, { color: colors.textSecondary }]}>
                        {s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}
                      </Text>
                      <Text style={[$.tRowPts, { color: colors.text }]}>{s.points}</Text>
                    </View>
                  ))
                )}
              </View>
            </View>

            {/* ═══════════════════ 6. TOP RATED THIS WEEK ═══════════════════
                Stitch: mt-8. Title: px-4 text-lg bold mb-3.
                Scroll: px-4 pb-4 gap-3.
                Card: w-100 rounded-lg bg-white p-3 shadow-sm border.
                Photo: ring-2 ring-offset-2 (primary for #1, border for rest).
                Badge: absolute, rounded-full, border-white, text-[10px].
                Name: text-xs bold. Team: text-[10px] textSecondary. */}
            {topRated.length > 0 && (
              <View style={$.topSection}>
                <Text style={[$.topTitle, { color: colors.text }]}>
                  {t('latest.topRatedThisWeek')}
                </Text>
                <FlatList
                  data={topRated}
                  keyExtractor={(p) => String(p.player_id)}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={$.topScroll}
                  renderItem={({ item, index }) => {
                    const isFirst = index === 0;
                    return (
                      <Pressable
                        style={[$.topCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                        onPress={() => goTo('PlayerProfile', { playerId: String(item.player_id) })}
                        accessibilityLabel={item.player_name}
                        accessibilityRole="button"
                      >
                        <View style={$.topPhotoWrap}>
                          <RingedPlayerPhoto
                            player={item}
                            ringColor={isFirst ? colors.primary : colors.border}
                            colors={colors}
                          />
                          <View style={[$.topBadge, { backgroundColor: isFirst ? colors.primary : colors.card, borderColor: colors.surface }]}>
                            <Text style={[$.topBadgeText, { color: colors.textWhite }]}>{item.rating}</Text>
                          </View>
                        </View>
                        <Text style={[$.topName, { color: colors.text }]} numberOfLines={1}>{item.player_name}</Text>
                        <Text style={[$.topTeam, { color: colors.textSecondary }]} numberOfLines={1}>{item.team_short}</Text>
                      </Pressable>
                    );
                  }}
                />
              </View>
            )}

            {/* ═══════════════════ 7. LATEST NEWS ═══════════════════
                Stitch: mt-4 px-4 flex-col gap-4.
                Title: text-lg bold.
                Row: flex gap-4 items-start.
                Thumb: 80×80 rounded-lg. Info: h-80 justify-between py-0.5.
                Category: text-xs semibold text-primary (NO bg).
                Title: text-sm bold leading-snug line-clamp-2.
                Time: text-xs textSecondary. Divider: h-px borderLight. */}
            {news.length > 0 && (
              <View style={$.newsSection}>
                <Text style={[$.newsHeading, { color: colors.text }]}>
                  {t('latest.latestNews')}
                </Text>
                {news.map((a, idx) => (
                  <React.Fragment key={a.id}>
                    <Pressable
                      style={$.newsRow}
                      onPress={() => openArticle(a.id)}
                      accessibilityLabel={a.title}
                      accessibilityRole="button"
                    >
                      {a.imageUrl ? (
                        <Image source={{ uri: a.imageUrl }} style={$.newsThumb} resizeMode="cover" />
                      ) : (
                        <View style={[$.newsThumb, { backgroundColor: a.imageColor || colors.primaryDark }]} />
                      )}
                      <View style={$.newsBody}>
                        <Text style={[$.newsCat, { color: colors.primary }]}>{a.category}</Text>
                        <Text style={[$.newsTitle, { color: colors.text }]} numberOfLines={2}>{a.title}</Text>
                        <Text style={[$.newsTime, { color: colors.textSecondary }]}>{a.publishedAt}</Text>
                      </View>
                    </Pressable>
                    {idx < news.length - 1 && (
                      <View style={[$.newsDivider, { backgroundColor: colors.borderLight }]} />
                    )}
                  </React.Fragment>
                ))}
              </View>
            )}

            <View style={{ height: insets.bottom + spacing.xl }} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ─── Skeleton loader ─────────────────────────────────────────────────────── */
function SkeletonPlaceholder({ colors }: { colors: any }) {
  const bone = colors.border;
  return (
    <View>
      <View style={$.heroPad}>
        <View style={[$.heroCard, { backgroundColor: bone }]} />
      </View>
      <View style={$.fixtureList}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={[$.fixtureRow, { backgroundColor: bone, borderColor: bone }]} />
        ))}
      </View>
      <View style={$.tableWrap}>
        <View style={{ height: 240, borderRadius: borderRadius.md, backgroundColor: bone }} />
      </View>
      <View style={{ marginTop: spacing.xl }}>
        <View style={{ width: 200, height: 20, borderRadius: 4, backgroundColor: bone, marginLeft: spacing.md, marginBottom: spacing.sm }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={$.topScroll}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={[$.topCard, { backgroundColor: bone, borderColor: bone }]} />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   STYLES — Stitch layout with theme-compatible values
   Hardcoded values only where no theme equivalent exists.
   ══════════════════════════════════════════════════════════════════════════════ */
const $ = StyleSheet.create({
  root: { flex: 1 },

  /* ── 1. Header ── */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,   // px-4
    paddingVertical: 12,             // py-3 (no exact theme match)
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logoBox: {
    width: 32,                       // h-8 w-8
    height: 32,
    borderRadius: 6,                 // Stitch: rounded (0.25rem)
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: { fontSize: 18, fontWeight: '700' },
  logoTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  searchBtn: {
    width: 40,                       // h-10 w-10
    height: 40,
    borderRadius: 20,                // rounded-full
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── 2. Hero ── */
  heroPad: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.sm },
  heroCard: {
    width: '100%',
    height: 220,                     // h-[220px]
    borderRadius: borderRadius.md,   // rounded-xl (12px)
    overflow: 'hidden',
    position: 'relative',
  },
  heroBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,             // p-4
    gap: spacing.sm,                 // gap-2
  },
  heroPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,           // px-2.5
    paddingVertical: 2,              // py-0.5
    borderRadius: borderRadius.full, // rounded-full
  },
  heroPillText: { fontSize: 12, fontWeight: '600' },
  heroTitle: { fontSize: 20, fontWeight: '700', lineHeight: 26 },
  heroDate: { fontSize: 12, fontWeight: '500', marginTop: spacing.xs },

  /* ── 3. Matchweek header ── */
  mwHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  mwTitle: { fontSize: 18, fontWeight: '700' },
  mwLink: { fontSize: 14, fontWeight: '500' },

  /* ── 4. Fixtures ── */
  fixtureList: { paddingHorizontal: spacing.md, gap: spacing.sm },
  fixtureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,                      // h-[52px]
    borderRadius: borderRadius.sm,   // rounded-lg (8px)
    paddingHorizontal: 12,           // px-3
    borderWidth: 1,
    ...SHADOW_SM,
  },
  fxSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  fxName: { fontSize: 14, fontWeight: '500' },
  fxCenter: {
    width: 60,                       // w-[60px]
    marginHorizontal: spacing.sm,    // mx-2
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,                 // rounded
    borderWidth: 1,
    paddingVertical: spacing.xs,     // py-1
  },
  fxTime: { fontSize: 12, fontWeight: '700' },

  /* ── 5. League Table ── */
  tableWrap: { marginTop: spacing.lg, paddingHorizontal: spacing.md },
  tableCard: {
    borderRadius: borderRadius.md,   // rounded-xl
    overflow: 'hidden',
    borderWidth: 1,
    ...SHADOW_SM,
  },
  tableBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,   // px-4
    paddingVertical: spacing.sm,     // py-2
  },
  tableBannerText: { fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  tHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  th: { fontSize: 12, fontWeight: '600' },
  thPos: { width: 32, textAlign: 'center', paddingLeft: spacing.sm },
  thTeam: { flex: 1, paddingHorizontal: spacing.sm },
  thStat: { width: 36, textAlign: 'center' },
  thPts: { width: 44, textAlign: 'right', paddingRight: spacing.md, fontWeight: '700' },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,             // py-2.5 (no exact theme match)
  },
  tRowPosCell: {
    width: 32,
    paddingLeft: 12,
    borderLeftWidth: 4,              // border-l-4 (Stitch hover indicator)
    borderLeftColor: 'transparent',
  },
  tRowPos: { fontSize: 13 },
  tRowTeamCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  tRowTeamName: { fontSize: 13, fontWeight: '500' },
  tRowStat: { width: 36, fontSize: 13, textAlign: 'center' },
  tRowPts: { width: 44, fontSize: 13, fontWeight: '700', textAlign: 'right', paddingRight: spacing.md },

  /* ── 6. Top Rated ── */
  topSection: { marginTop: spacing.xl },
  topTitle: { paddingHorizontal: spacing.md, fontSize: 18, fontWeight: '700', marginBottom: 12 },
  topScroll: { paddingHorizontal: spacing.md, gap: 12, paddingBottom: spacing.md },
  topCard: {
    width: 100,                      // w-[100px]
    borderRadius: borderRadius.sm,   // rounded-lg
    padding: 12,                     // p-3
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    ...SHADOW_SM,
  },
  topPhotoWrap: { position: 'relative' },
  topBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    paddingHorizontal: 6,            // px-1.5
    paddingVertical: 2,              // py-0.5
    borderRadius: borderRadius.full,
    borderWidth: 2,
  },
  topBadgeText: { fontSize: 10, fontWeight: '700' },
  topName: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  topTeam: { fontSize: 10, textAlign: 'center' },

  /* ── 7. Latest News ── */
  newsSection: { marginTop: spacing.md, paddingHorizontal: spacing.md, gap: spacing.md },
  newsHeading: { fontSize: 18, fontWeight: '700' },
  newsRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  newsThumb: { width: 80, height: 80, borderRadius: borderRadius.sm },
  newsBody: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 2,              // py-0.5
    height: 80,                      // h-20
  },
  newsCat: { fontSize: 12, fontWeight: '600' },
  newsTitle: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  newsTime: { fontSize: 12 },
  newsDivider: { height: 1, width: '100%' },

  /* ── Error state ── */
  errorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  errorText: { fontSize: 14, textAlign: 'center' },
  retryBtn: {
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
  retryText: { fontSize: 14, fontWeight: '600' },

  /* ── Misc ── */
  emptyText: { fontSize: 13, textAlign: 'center', paddingVertical: 12 },
});

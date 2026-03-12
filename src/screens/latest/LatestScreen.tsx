/**
 * LatestScreen — "Botola Go News Feed"
 * Redesigned to match FPL app's "Latest" tab density and polish.
 * Layout: Header → Hero → 2-col grid → text rows → fixtures → table → top rated.
 * Architecture: theme colors, t(), Pressable+a11y, error+retry, skeleton, pull-to-refresh, safe area.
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
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { TeamLogo } from '../../components/league/TeamLogo';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { useLatestFeed } from '../../hooks/useLatestFeed';
import type { TopRatedPlayer } from '../../hooks/useLatestFeed';
import type { Article } from '../../data/mockData';
import type { LatestStackParamList } from '../../core/LatestStack';

type Props = NativeStackScreenProps<LatestStackParamList, 'LatestHome'>;

const H_PAD = spacing.md;
const GRID_GAP = spacing.smd;

/* ══════════════════════════════════════════════════════════════════════════════
   MOVEMENT INDICATOR — ▲ ▼ • (FPL Tables 91350 style)
   ══════════════════════════════════════════════════════════════════════════════ */
function MovementArrow({ movement, colors }: { movement: 'up' | 'down' | 'same'; colors: any }) {
  if (movement === 'up') return <Text style={{ fontSize: 9, color: colors.success }}>▲</Text>;
  if (movement === 'down') return <Text style={{ fontSize: 9, color: colors.error }}>▼</Text>;
  return <Text style={{ fontSize: 8, color: colors.textSecondary }}>•</Text>;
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
  const gridArticles = articles.slice(1, 3);
  const listArticles = articles.slice(3, 6);
  const mw = standings.length > 0 ? Math.max(...standings.map((s) => s.played || 0)) : null;

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  return (
    <SafeAreaView style={[$.root, { backgroundColor: colors.background }]} edges={['top']}>

      {/* ═══════ HEADER — centered brand (FPL: "Premier League 🦁") ═══════ */}
      <View style={[$.header, { borderBottomColor: colors.borderLight }]}>
        <View style={[$.brandBox, { backgroundColor: colors.primary }]}>
          <Text style={[$.brandLetter, { color: colors.textWhite }]}>B</Text>
        </View>
        <Text style={[$.brandTitle, { color: colors.text }]}>BOTOLA GO</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        }
      >
        {loading && !refreshing ? (
          <SkeletonPlaceholder colors={colors} />
        ) : error && !refreshing ? (
          /* ═══════ ERROR STATE ═══════ */
          <View style={$.errorWrap} accessibilityLabel={t('common.error')}>
            <Ionicons name="cloud-offline-outline" size={48} color={colors.error} />
            <Text style={[$.errorTitle, { color: colors.text }]}>{t('common.error')}</Text>
            <Text style={[$.errorDesc, { color: colors.textSecondary }]}>{error}</Text>
            <Pressable
              style={[$.retryBtn, { backgroundColor: colors.primary }]}
              onPress={onRefresh}
              accessibilityLabel={t('common.retry')}
              accessibilityRole="button"
            >
              <Text style={[$.retryText, { color: colors.textWhite }]}>{t('common.retry')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* ═══════ 1. HERO ARTICLE (FPL: image above, text below) ═══════ */}
            {hero && (
              <Pressable
                onPress={() => openArticle(hero.id)}
                accessibilityLabel={hero.title}
                accessibilityRole="button"
                style={$.heroWrap}
              >
                <View style={[$.heroImg, { backgroundColor: colors.border }]}>
                  {hero.imageUrl ? (
                    <Image source={{ uri: hero.imageUrl }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                  ) : (
                    <View style={[StyleSheet.absoluteFillObject, { backgroundColor: hero.imageColor || colors.primaryDark }]} />
                  )}
                </View>
                <Text style={[$.heroCat, { color: colors.primary }]}>{hero.category}</Text>
                <Text style={[$.heroTitle, { color: colors.text }]} numberOfLines={3}>{hero.title}</Text>
                {hero.subtitle ? (
                  <Text style={[$.heroSub, { color: colors.textSecondary }]} numberOfLines={2}>{hero.subtitle}</Text>
                ) : null}
              </Pressable>
            )}

            {/* ═══════ 2. TWO-COLUMN GRID (FPL: side-by-side cards) ═══════ */}
            {gridArticles.length > 0 && (
              <View style={$.gridRow}>
                {gridArticles.map((a: Article) => (
                  <Pressable
                    key={a.id}
                    onPress={() => openArticle(a.id)}
                    accessibilityLabel={a.title}
                    accessibilityRole="button"
                    style={$.gridCard}
                  >
                    <View style={[$.gridImg, { backgroundColor: colors.border }]}>
                      {a.imageUrl ? (
                        <Image source={{ uri: a.imageUrl }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                      ) : (
                        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: a.imageColor || colors.primaryDark }]} />
                      )}
                    </View>
                    <Text style={[$.gridCat, { color: colors.primary }]}>{a.category}</Text>
                    <Text style={[$.gridTitle, { color: colors.text }]} numberOfLines={3}>{a.title}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {/* ═══════ 3. ARTICLE LIST ROWS (FPL: icon + title) ═══════ */}
            {listArticles.length > 0 && (
              <View style={[$.listWrap, { borderTopColor: colors.borderLight }]}>
                {listArticles.map((a: Article, idx: number) => (
                  <React.Fragment key={a.id}>
                    <Pressable
                      onPress={() => openArticle(a.id)}
                      accessibilityLabel={a.title}
                      accessibilityRole="button"
                      style={$.listRow}
                    >
                      <Ionicons name="newspaper-outline" size={20} color={colors.primary} />
                      <Text style={[$.listText, { color: colors.text }]} numberOfLines={2}>{a.title}</Text>
                    </Pressable>
                    {idx < listArticles.length - 1 && (
                      <View style={[$.hairline, { backgroundColor: colors.borderLight }]} />
                    )}
                  </React.Fragment>
                ))}
              </View>
            )}

            {/* ═══════ THICK DIVIDER ═══════ */}
            <View style={[$.thickDivider, { backgroundColor: colors.borderLight }]} />

            {/* ═══════ 4. MATCHWEEK FIXTURES (FPL 91365 style) ═══════ */}
            <View style={$.section}>
              <View style={$.sectionHead}>
                <Text style={[$.sectionTitle, { color: colors.text }]}>
                  {mw ? `${t('latest.matchweek')} ${mw}` : t('latest.fixtures')}
                </Text>
                <Pressable
                  onPress={() => goTo('Fixtures')}
                  hitSlop={8}
                  accessibilityLabel={t('common.viewAll')}
                  accessibilityRole="button"
                >
                  <Text style={[$.sectionLink, { color: colors.primary }]}>{t('common.viewAll')}</Text>
                </Pressable>
              </View>

              {fixtures.length === 0 ? (
                <Text style={[$.emptyText, { color: colors.textSecondary }]}>{t('latest.noFixtures')}</Text>
              ) : (
                fixtures.map((f, idx) => (
                  <React.Fragment key={f.id}>
                    <Pressable
                      onPress={() => goTo('MatchDetail', { matchId: f.id })}
                      accessibilityLabel={`${f.homeTeam.shortName} vs ${f.awayTeam.shortName}`}
                      accessibilityRole="button"
                      style={$.fxRow}
                    >
                      <Text style={[$.fxName, { color: colors.text }]} numberOfLines={1}>{f.homeTeam.shortName}</Text>
                      <TeamLogo team={f.homeTeam} size={28} />
                      <View style={[$.fxTime, { backgroundColor: isDark ? colors.card : colors.background, borderColor: colors.border }]}>
                        <Text style={[$.fxTimeText, { color: colors.text }]}>
                          {f.status === 'finished' ? `${f.homeScore}-${f.awayScore}` : f.kickoffTime}
                        </Text>
                      </View>
                      <TeamLogo team={f.awayTeam} size={28} />
                      <Text style={[$.fxName, { color: colors.text, textAlign: 'right' }]} numberOfLines={1}>{f.awayTeam.shortName}</Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
                    </Pressable>
                    {idx < fixtures.length - 1 && (
                      <View style={[$.hairline, { backgroundColor: colors.borderLight }]} />
                    )}
                  </React.Fragment>
                ))
              )}
            </View>

            {/* ═══════ THICK DIVIDER ═══════ */}
            <View style={[$.thickDivider, { backgroundColor: colors.borderLight }]} />

            {/* ═══════ 5. LEAGUE TABLE (FPL 91350 style: Pos ▲▼• Club PL GD Pts) ═══════ */}
            <View style={$.section}>
              <Pressable
                onPress={() => goTo('Tables')}
                accessibilityLabel={t('latest.leagueTable')}
                accessibilityRole="button"
                style={$.sectionHead}
              >
                <Text style={[$.sectionTitle, { color: colors.text }]}>{t('latest.leagueTable')}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </Pressable>

              {standings.length === 0 ? (
                <Text style={[$.emptyText, { color: colors.textSecondary }]}>{t('latest.noStandings')}</Text>
              ) : (
                <>
                  {/* Table header */}
                  <View style={[$.tHead, { borderBottomColor: colors.border }]}>
                    <Text style={[$.th, $.thPos, { color: colors.textSecondary }]}>Pos</Text>
                    <Text style={[$.th, { flex: 1, paddingLeft: 8 }, { color: colors.textSecondary }]}>Club</Text>
                    <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>PL</Text>
                    <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>GD</Text>
                    <Text style={[$.th, $.thPts, { color: colors.textSecondary }]}>Pts</Text>
                  </View>

                  {/* Table rows */}
                  {standings.map((s, idx) => (
                    <View
                      key={s.position}
                      style={[
                        $.tRow,
                        idx < standings.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight },
                      ]}
                    >
                      <View style={$.tPosCell}>
                        <Text style={[$.tPosNum, { color: colors.text }]}>{s.position}</Text>
                        <MovementArrow movement={s.movement} colors={colors} />
                      </View>
                      <View style={$.tClub}>
                        <TeamLogo team={s.team} size={22} />
                        <Text style={[$.tClubName, { color: colors.text }]} numberOfLines={1}>{s.team.shortName}</Text>
                      </View>
                      <Text style={[$.tNum, { color: colors.textSecondary }]}>{s.played}</Text>
                      <Text style={[$.tNum, { color: colors.textSecondary }]}>
                        {s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}
                      </Text>
                      <Text style={[$.tPts, { color: colors.text }]}>{s.points}</Text>
                    </View>
                  ))}
                </>
              )}
            </View>

            {/* ═══════ THICK DIVIDER ═══════ */}
            <View style={[$.thickDivider, { backgroundColor: colors.borderLight }]} />

            {/* ═══════ 6. TOP RATED THIS WEEK ═══════ */}
            {topRated.length > 0 && (
              <View style={$.topWrap}>
                <Text style={[$.sectionTitle, { color: colors.text, paddingHorizontal: H_PAD }]}>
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
                        onPress={() => goTo('PlayerProfile', { playerId: String(item.player_id) })}
                        accessibilityLabel={item.player_name}
                        accessibilityRole="button"
                        style={[$.topCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                      >
                        <View style={$.topPhotoWrap}>
                          <PlayerPhoto
                            imageUrl={item.photo_url || undefined}
                            playerName={item.player_name}
                            size={48}
                            teamColor={item.team_color}
                          />
                          <View style={[$.topBadge, { backgroundColor: isFirst ? colors.primary : colors.card, borderColor: colors.surface }]}>
                            <Text style={[$.topBadgeNum, { color: colors.textWhite }]}>{item.rating}</Text>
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

            <View style={{ height: insets.bottom + spacing.lg }} />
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
    <View style={{ padding: H_PAD }}>
      {/* Hero skeleton */}
      <View style={[$.heroImg, { backgroundColor: bone, marginBottom: 12 }]} />
      <View style={{ width: 60, height: 14, borderRadius: 3, backgroundColor: bone, marginBottom: 8 }} />
      <View style={{ width: '90%', height: 22, borderRadius: 4, backgroundColor: bone, marginBottom: 6 }} />
      <View style={{ width: '70%', height: 16, borderRadius: 3, backgroundColor: bone, marginBottom: 24 }} />

      {/* Grid skeleton */}
      <View style={{ flexDirection: 'row', gap: GRID_GAP }}>
        {[1, 2].map((i) => (
          <View key={i} style={{ flex: 1 }}>
            <View style={{ width: '100%', height: 100, borderRadius: borderRadius.sm, backgroundColor: bone, marginBottom: 8 }} />
            <View style={{ width: '40%', height: 12, borderRadius: 3, backgroundColor: bone, marginBottom: 6 }} />
            <View style={{ width: '80%', height: 14, borderRadius: 3, backgroundColor: bone }} />
          </View>
        ))}
      </View>

      {/* List rows skeleton */}
      <View style={{ marginTop: 24 }}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}>
            <View style={{ width: 20, height: 20, borderRadius: 4, backgroundColor: bone }} />
            <View style={{ flex: 1, height: 16, borderRadius: 3, backgroundColor: bone }} />
          </View>
        ))}
      </View>

      {/* Fixture skeleton */}
      <View style={{ height: 8, backgroundColor: bone, marginVertical: 16 }} />
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ height: 48, borderRadius: 4, backgroundColor: bone, marginBottom: 8 }} />
      ))}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   STYLES — FPL-density layout, no hardcoded colors
   ══════════════════════════════════════════════════════════════════════════════ */
const $ = StyleSheet.create({
  root: { flex: 1 },

  /* ── Header ── */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.smd,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  brandBox: {
    width: 26,
    height: 26,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: { ...typography.body, fontFamily: fontFamily.displayExtraBold, fontWeight: '800' },
  brandTitle: { ...typography.body, fontFamily: fontFamily.displayExtraBold, fontWeight: '800', fontSize: 17, letterSpacing: 0.5 },

  /* ── Hero ── */
  heroWrap: { paddingHorizontal: H_PAD, paddingTop: spacing.md, paddingBottom: spacing.xs, gap: spacing.sm },
  heroImg: {
    width: '100%',
    height: 200,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  heroCat: { ...typography.bodySmall, fontFamily: fontFamily.bodyBold, fontWeight: '700', fontSize: 13, marginTop: spacing.xs },
  heroTitle: { ...typography.headline, fontFamily: fontFamily.displayExtraBold, fontWeight: '800', fontSize: 22, lineHeight: 27 },
  heroSub: { ...typography.bodySmall },

  /* ── Grid ── */
  gridRow: {
    flexDirection: 'row',
    paddingHorizontal: H_PAD,
    gap: GRID_GAP,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  gridCard: { flex: 1 },
  gridImg: {
    width: '100%',
    height: 100,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  gridCat: { ...typography.caption, fontFamily: fontFamily.bodyBold, fontWeight: '700', marginBottom: 2 },
  gridTitle: { ...typography.label, fontFamily: fontFamily.bodyBold, fontWeight: '700', lineHeight: 19 },

  /* ── Article list rows ── */
  listWrap: { paddingHorizontal: H_PAD, paddingTop: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.smd,
    paddingVertical: spacing.smd,
  },
  listText: { flex: 1, ...typography.bodySmall, fontFamily: fontFamily.bodyMedium, fontWeight: '500' },

  /* ── Thick divider between sections ── */
  thickDivider: { height: spacing.sm, marginTop: spacing.sm },

  /* ── Shared section ── */
  section: { paddingHorizontal: H_PAD, paddingTop: spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.smd,
  },
  sectionTitle: { ...typography.score, fontFamily: fontFamily.displayExtraBold, fontWeight: '800' },
  sectionLink: { ...typography.label },

  /* ── Fixtures ── */
  fxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    gap: spacing.sm,
  },
  fxName: { flex: 1, ...typography.label },
  fxTime: {
    paddingHorizontal: spacing.smd,
    paddingVertical: spacing.xs,
    borderRadius: spacing.xs,
    borderWidth: 1,
    minWidth: 56,
    alignItems: 'center',
  },
  fxTimeText: { ...typography.bodySmall, fontFamily: fontFamily.bodyBold, fontWeight: '700', fontSize: 13 },

  /* ── League table ── */
  tHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  th: { ...typography.caption, fontFamily: fontFamily.bodySemiBold, fontWeight: '600' },
  thPos: { width: 36, textAlign: 'center' },
  thNum: { width: 32, textAlign: 'center' },
  thPts: { width: 36, textAlign: 'center', fontWeight: '700' },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  tPosCell: {
    width: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  tPosNum: { ...typography.bodySmall, fontFamily: fontFamily.bodyBold, fontWeight: '700', fontSize: 13 },
  tClub: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.xs },
  tClubName: { ...typography.bodySmall, fontFamily: fontFamily.bodyMedium, fontWeight: '500', fontSize: 13 },
  tNum: { width: 32, textAlign: 'center', ...typography.bodySmall, fontSize: 13 },
  tPts: { width: 36, textAlign: 'center', ...typography.bodySmall, fontFamily: fontFamily.displayExtraBold, fontWeight: '800', fontSize: 13 },

  /* ── Top Rated ── */
  topWrap: { paddingTop: spacing.md, gap: spacing.smd },
  topScroll: { paddingHorizontal: H_PAD, gap: spacing.smd, paddingBottom: spacing.xs },
  topCard: {
    width: 92,
    borderRadius: borderRadius.sm,
    padding: spacing.smd,
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
  },
  topPhotoWrap: { position: 'relative' },
  topBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: borderRadius.full,
    borderWidth: 2,
  },
  topBadgeNum: { ...typography.overline, fontFamily: fontFamily.bodyBold, fontWeight: '700', textTransform: 'none', letterSpacing: 0 },
  topName: { ...typography.caption, fontFamily: fontFamily.bodyBold, fontWeight: '700', fontSize: 11, textAlign: 'center' },
  topTeam: { ...typography.overline, textAlign: 'center', textTransform: 'none', letterSpacing: 0 },

  /* ── Error state ── */
  errorWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  errorTitle: { ...typography.score, marginTop: spacing.sm },
  errorDesc: { ...typography.bodySmall, textAlign: 'center' },
  retryBtn: {
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.sm,
    marginTop: spacing.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { ...typography.body, fontFamily: fontFamily.bodyBold, fontWeight: '700' },

  /* ── Misc ── */
  hairline: { height: StyleSheet.hairlineWidth },
  emptyText: { ...typography.bodySmall, fontSize: 13, textAlign: 'center', paddingVertical: H_PAD },
});

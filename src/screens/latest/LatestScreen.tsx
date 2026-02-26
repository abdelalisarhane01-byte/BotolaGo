import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from '../../components/league/TeamLogo';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { SkeletonCard, SkeletonFixtureRow, SkeletonStandingsRow } from '../../components/common/SkeletonLoader';
import { useLatestFeed } from '../../hooks/useLatestFeed';
import type { TopRatedPlayer } from '../../hooks/useLatestFeed';
import type { Article, Fixture } from '../../data/mockData';
import type { FullStanding } from '../../data/mockTableData';
import type { LatestStackParamList } from '../../core/LatestStack';

type Props = NativeStackScreenProps<LatestStackParamList, 'LatestHome'>;

const PRIMARY = '#0055FF';

/* ─── Section Header ─── */
function SectionHeader({ title, onViewAll, colors }: { title: string; onViewAll?: () => void; colors: any }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {onViewAll && (
        <TouchableOpacity onPress={onViewAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.viewAllLink, { color: PRIMARY }]}>View all {'\u2192'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/* ─── Section 1: Hero Article ─── */
function HeroArticle({ article, onPress, colors }: { article: Article; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.hero}>
      {article.imageUrl ? (
        <Image source={{ uri: article.imageUrl }} style={styles.heroImage} resizeMode="cover" />
      ) : (
        <View style={[styles.heroImage, { backgroundColor: article.imageColor || colors.primaryDark }]} />
      )}
      <LinearGradient
        colors={['rgba(0,0,0,0.9)', 'rgba(0,0,0,0.4)', 'transparent']}
        start={{ x: 0, y: 1 }}
        end={{ x: 0, y: 0 }}
        style={styles.heroGradient}
      >
        <View style={[styles.categoryPill, { backgroundColor: PRIMARY }]}>
          <Text style={styles.categoryText}>{article.category}</Text>
        </View>
        <Text style={styles.heroTitle} numberOfLines={2}>{article.title}</Text>
        <Text style={styles.heroDate}>{article.publishedAt}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

/* ─── Section 2: Fixture Row ─── */
function FixtureRow({ fixture, onPress, colors }: { fixture: Fixture; onPress: () => void; colors: any }) {
  const isFinished = fixture.status === 'finished';
  return (
    <TouchableOpacity
      style={[styles.fixtureRow, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <TeamLogo team={fixture.homeTeam} size={24} />
      <Text style={[styles.fixtureTeamName, styles.fixtureHomeTeam, { color: colors.text }]} numberOfLines={1}>
        {fixture.homeTeam.shortName}
      </Text>
      <View style={[styles.fixtureCenter, { borderColor: colors.borderLight }]}>
        {isFinished ? (
          <Text style={[styles.fixtureScore, { color: colors.text }]}>{fixture.homeScore}-{fixture.awayScore}</Text>
        ) : (
          <Text style={[styles.fixtureKickoff, { color: PRIMARY }]}>{fixture.kickoffTime}</Text>
        )}
      </View>
      <Text style={[styles.fixtureTeamName, styles.fixtureAwayTeam, { color: colors.text }]} numberOfLines={1}>
        {fixture.awayTeam.shortName}
      </Text>
      <TeamLogo team={fixture.awayTeam} size={24} />
    </TouchableOpacity>
  );
}

/* ─── Section 3: Mini Table Row ─── */
function MiniTableRow({ standing, colors }: { standing: FullStanding; colors: any }) {
  const movementIcon = standing.movement === 'up' ? '\u25B2' : standing.movement === 'down' ? '\u25BC' : '\u2022';
  const movementColor = standing.movement === 'up' ? colors.success : standing.movement === 'down' ? colors.error : colors.border;

  return (
    <View style={[styles.tableRow, { borderBottomColor: colors.borderLight }]}>
      <Text style={[styles.tablePos, { color: colors.text }]}>{standing.position}</Text>
      <Text style={[styles.tableMovement, { color: movementColor }]}>{movementIcon}</Text>
      <TeamLogo team={standing.team} size={20} />
      <Text style={[styles.tableTeamName, { color: colors.text }]} numberOfLines={1}>{standing.team.shortName}</Text>
      <Text style={[styles.tableStat, { color: colors.textSecondary }]}>{standing.played}</Text>
      <Text style={[styles.tableStat, { color: colors.textSecondary }]}>
        {standing.goalDifference > 0 ? `+${standing.goalDifference}` : standing.goalDifference}
      </Text>
      <Text style={[styles.tableStat, styles.tablePts, { color: colors.text }]}>{standing.points}</Text>
    </View>
  );
}

/* ─── Section 4: Top Rated Card ─── */
function TopRatedCard({ player, index, onPress, colors }: { player: TopRatedPlayer; index: number; onPress: () => void; colors: any }) {
  const ratingColor = player.rating >= 81 ? colors.ratingExcellent
    : player.rating >= 61 ? colors.ratingGood
    : player.rating >= 41 ? colors.ratingMedium
    : colors.ratingLow;

  return (
    <TouchableOpacity style={[styles.ratedCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.ratedPhotoWrap}>
        <PlayerPhoto
          imageUrl={player.photo_url || undefined}
          playerName={player.player_name}
          size={64}
          teamColor={player.team_color}
        />
        <View style={[styles.ratingBadge, { backgroundColor: index === 0 ? PRIMARY : ratingColor }]}>
          <Text style={styles.ratingText}>{player.rating}</Text>
        </View>
      </View>
      <Text style={[styles.ratedName, { color: colors.text }]} numberOfLines={1}>{player.player_name}</Text>
      <Text style={[styles.ratedTeam, { color: colors.textSecondary }]}>{player.team_short}</Text>
    </TouchableOpacity>
  );
}

/* ─── Section 5: News Card ─── */
function NewsCard({ article, onPress, colors }: { article: Article; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity style={[styles.newsCard, { borderBottomColor: colors.borderLight }]} onPress={onPress} activeOpacity={0.7}>
      {article.imageUrl ? (
        <Image source={{ uri: article.imageUrl }} style={styles.newsImage} resizeMode="cover" />
      ) : (
        <View style={[styles.newsImage, { backgroundColor: article.imageColor || colors.primaryDark }]} />
      )}
      <View style={styles.newsInfo}>
        <View style={[styles.newsCategoryTag, { backgroundColor: PRIMARY + '15' }]}>
          <Text style={[styles.newsCategoryTagText, { color: PRIMARY }]}>{article.category}</Text>
        </View>
        <Text style={[styles.newsTitle, { color: colors.text }]} numberOfLines={2}>{article.title}</Text>
        <Text style={[styles.newsMeta, { color: colors.textSecondary }]}>{article.publishedAt}</Text>
      </View>
    </TouchableOpacity>
  );
}

/* ─── Skeleton Loading ─── */
function FeedSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <View style={[styles.hero, { backgroundColor: '#E0E0E0' }]} />
      <View style={styles.skeletonSection}>
        <SkeletonFixtureRow />
        <SkeletonFixtureRow />
        <SkeletonFixtureRow />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonStandingsRow />
        <SkeletonStandingsRow />
        <SkeletonStandingsRow />
        <SkeletonStandingsRow />
        <SkeletonStandingsRow />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ratedScroll}>
        {[1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={[styles.ratedCard, { backgroundColor: '#E0E0E0', borderColor: '#E0E0E0' }]}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#D0D0D0' }} />
          </View>
        ))}
      </ScrollView>
      <View style={styles.skeletonSection}>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </View>
    </View>
  );
}

/* ─── Main Screen ─── */
export function LatestScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { articles, fixtures, standings, topRated, loading, refresh } = useLatestFeed();

  const parentNav = navigation.getParent();
  const goToBotolaTab = (screen?: string, params?: any) => {
    if (parentNav) {
      parentNav.navigate('Botola', screen ? { screen, params } : undefined);
    }
  };
  const openArticle = (articleId: number) => navigation.navigate('ArticleDetail', { articleId });

  const heroArticle = articles.length > 0 ? articles[0] : null;
  const newsArticles = articles.length > 1 ? articles.slice(1, 4) : [];

  const matchweek = standings.length > 0
    ? Math.max(...standings.map((s) => s.played || 0))
    : null;

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* 1. Header */}
      <View style={[styles.header, { backgroundColor: colors.surface + 'E6', borderBottomColor: colors.borderLight }]}>
        <View style={styles.headerLeft}>
          <View style={styles.logoSquare}>
            <Text style={styles.logoSquareText}>B</Text>
          </View>
          <Text style={[styles.logoText, { color: colors.text }]}>BOTOLA GO</Text>
        </View>
        <TouchableOpacity style={[styles.searchCircle, { backgroundColor: colors.background }]}>
          <Ionicons name="search" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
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
        {loading && !refreshing ? (
          <FeedSkeleton />
        ) : (
          <>
            {/* 2. Hero Article */}
            {heroArticle ? (
              <View style={styles.heroPad}>
                <HeroArticle article={heroArticle} onPress={() => openArticle(heroArticle.id)} colors={colors} />
              </View>
            ) : (
              <View style={[styles.hero, styles.heroPad, { backgroundColor: colors.primaryDark, borderRadius: 12 }]}>
                <Text style={styles.heroBrandText}>BOTOLA GO</Text>
              </View>
            )}

            {/* 3. Matchweek */}
            <SectionHeader
              title={matchweek ? `${t('latest.matchweek')} ${matchweek}` : t('latest.fixtures')}
              onViewAll={() => goToBotolaTab('Fixtures')}
              colors={colors}
            />
            {fixtures.length === 0 ? (
              <View style={styles.padH}>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t('latest.noFixtures')}</Text>
              </View>
            ) : (
              <View style={styles.padH}>
                {fixtures.map((f) => (
                  <FixtureRow
                    key={f.id}
                    fixture={f}
                    onPress={() => goToBotolaTab('MatchDetail', { matchId: f.id })}
                    colors={colors}
                  />
                ))}
              </View>
            )}

            {/* 4. League Table */}
            <SectionHeader
              title={t('latest.leagueTable')}
              onViewAll={() => goToBotolaTab('Tables')}
              colors={colors}
            />
            <View style={styles.padH}>
              <View style={[styles.tableCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <LinearGradient
                  colors={[PRIMARY, '#2563EB']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.tableBanner}
                >
                  <Text style={styles.tableBannerText}>{t('latest.leagueTable').toUpperCase()}</Text>
                </LinearGradient>

                {/* Table header */}
                <View style={[styles.tableHeaderRow, { borderBottomColor: colors.borderLight }]}>
                  <Text style={[styles.tableHeaderText, { color: colors.textSecondary, width: 24 }]}>#</Text>
                  <Text style={[styles.tableHeaderText, { color: colors.textSecondary, flex: 1, textAlign: 'left' }]}>{t('standings.team')}</Text>
                  <Text style={[styles.tableHeaderText, { color: colors.textSecondary }]}>PL</Text>
                  <Text style={[styles.tableHeaderText, { color: colors.textSecondary, width: 36 }]}>GD</Text>
                  <Text style={[styles.tableHeaderText, { color: colors.textSecondary }]}>PTS</Text>
                </View>

                {standings.length === 0 ? (
                  <Text style={[styles.emptyText, { color: colors.textSecondary, padding: 16 }]}>{t('latest.noStandings')}</Text>
                ) : (
                  standings.slice(0, 5).map((s) => (
                    <MiniTableRow key={s.position} standing={s} colors={colors} />
                  ))
                )}

                <TouchableOpacity style={styles.viewFullTableBtn} onPress={() => goToBotolaTab('Tables')}>
                  <Text style={[styles.viewAllLink, { color: PRIMARY }]}>{t('common.viewFullTable')} {'\u2192'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 5. Top Rated This Week */}
            {topRated.length > 0 && (
              <>
                <SectionHeader title={t('latest.topRatedThisWeek')} colors={colors} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.ratedScroll}
                >
                  {topRated.map((p, idx) => (
                    <TopRatedCard
                      key={p.player_id}
                      player={p}
                      index={idx}
                      onPress={() => goToBotolaTab('PlayerProfile', { playerId: String(p.player_id) })}
                      colors={colors}
                    />
                  ))}
                </ScrollView>
              </>
            )}

            {/* 6. Latest News */}
            {newsArticles.length > 0 && (
              <>
                <SectionHeader
                  title={t('latest.latestNews')}
                  onViewAll={() => goToBotolaTab('BotolaHome')}
                  colors={colors}
                />
                <View style={styles.padH}>
                  {newsArticles.map((a) => (
                    <NewsCard key={a.id} article={a} onPress={() => openArticle(a.id)} colors={colors} />
                  ))}
                </View>
              </>
            )}

            <View style={styles.bottomSpacer} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* 1. Header */
  header: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoSquare: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoSquareText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  logoText: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  searchCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scroll: { flex: 1 },
  scrollContent: {},
  padH: { paddingHorizontal: 16 },

  /* Section Header */
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  viewAllLink: { fontSize: 13, fontWeight: '600' },

  /* 2. Hero */
  heroPad: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  hero: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    position: 'absolute',
    top: 0,
    left: 0,
  },
  heroGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 60,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 8,
  },
  categoryText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  heroTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', lineHeight: 26 },
  heroDate: { color: 'rgba(203,213,225,1)', fontSize: 12, marginTop: 4 },
  heroBrandText: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 4,
    opacity: 0.8,
  },

  /* 3. Fixtures */
  fixtureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  fixtureTeamName: { fontSize: 12, fontWeight: '600', width: 48 },
  fixtureHomeTeam: { textAlign: 'right', marginRight: 8 },
  fixtureAwayTeam: { textAlign: 'left', marginLeft: 8 },
  fixtureCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  fixtureScore: { fontSize: 14, fontWeight: '700' },
  fixtureKickoff: { fontSize: 14, fontWeight: '600' },

  /* 4. Table */
  tableCard: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
  },
  tableBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  tableBannerText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  tableHeaderText: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', width: 30, textAlign: 'center' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  tablePos: { width: 24, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  tableMovement: { width: 20, fontSize: 10, textAlign: 'center' },
  tableTeamName: { flex: 1, fontSize: 13, fontWeight: '600', marginLeft: 8 },
  tableStat: { width: 30, fontSize: 13, textAlign: 'center' },
  tablePts: { fontWeight: '700' },
  viewFullTableBtn: { paddingVertical: 12, alignItems: 'center' },

  /* 5. Top Rated */
  ratedScroll: { paddingHorizontal: 16, gap: 10 },
  ratedCard: {
    width: 100,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  ratedPhotoWrap: {
    position: 'relative',
  },
  ratedName: { fontSize: 12, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  ratedTeam: { fontSize: 10, marginTop: 2 },
  ratingBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  /* 6. Latest News */
  newsCard: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    minHeight: 90,
  },
  newsImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 12,
  },
  newsInfo: { flex: 1, justifyContent: 'center' },
  newsCategoryTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  newsCategoryTagText: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  newsTitle: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  newsMeta: { fontSize: 12, marginTop: 4 },

  /* Skeleton */
  skeletonWrap: { padding: 16 },
  skeletonSection: { marginTop: 24 },

  /* Misc */
  emptyText: { fontSize: 13, textAlign: 'center', paddingVertical: 12 },
  bottomSpacer: { height: 32 },
});

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { colors as staticColors, typography, spacing, borderRadius } from '../../core/theme';
import { FeaturedArticle } from '../../components/news/FeaturedArticle';
import { ArticleCard } from '../../components/news/ArticleCard';
import { ArticleListItem } from '../../components/news/ArticleListItem';
import { FixtureCard } from '../../components/league/FixtureCard';
import { LeagueTableRow, LeagueTableHeader } from '../../components/league/LeagueTableRow';
import { EmptyState } from '../../components/common/EmptyState';
import { useFixtures, useStandings, useArticles } from '../../hooks/useFootballData';
import { BOTOLA_LEAGUE_LABEL, BOTOLA_SEASON_LABEL } from '../../config/env';
import type { LatestStackParamList } from '../../core/LatestStack';

type Props = NativeStackScreenProps<LatestStackParamList, 'LatestHome'>;

function SectionHeader({ title, onViewAll, viewAllLabel }: { title: string; onViewAll?: () => void; viewAllLabel?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {onViewAll ? (
        <TouchableOpacity onPress={onViewAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.viewAll, { color: colors.primaryAccent }]}>{viewAllLabel ?? title} &rarr;</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function LatestScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const parentNav = navigation.getParent();
  const goToBotolaTab = (screen?: string) => {
    if (parentNav) {
      parentNav.navigate('Botola', screen ? { screen } : undefined);
    }
  };
  const openArticle = (articleId: string) => navigation.navigate('ArticleDetail', { articleId });
  const { fixtures, loading: fixturesLoading, refresh: refreshFixtures } = useFixtures();
  const { standings, loading: standingsLoading, refresh: refreshStandings } = useStandings();
  const { articles, loading: articlesLoading, refresh: refreshArticles } = useArticles(7);
  const topStandings = standings.slice(0, 5);

  // Split articles from API — no mock data fallback
  const featured = articles.length > 0 ? articles[0] : null;
  const gridItems = articles.length >= 3 ? articles.slice(1, 3) : [];
  const listItems = articles.length >= 4 ? articles.slice(3, 7) : [];
  const hasArticles = articles.length > 0;

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshFixtures(), refreshStandings(), refreshArticles()]);
    setRefreshing(false);
  }, [refreshFixtures, refreshStandings, refreshArticles]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <Text style={[styles.logoText, { color: colors.primaryDark }]}>{t('latest.title')}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
      >
        {/* Articles Section */}
        {articlesLoading ? (
          <ActivityIndicator style={{ padding: spacing.lg }} color={colors.primaryAccent} />
        ) : !hasArticles ? (
          <View style={styles.padH}>
            <EmptyState
              icon="newspaper-outline"
              title={t('latest.noArticles')}
              message={t('latest.noArticlesMessage')}
              actionLabel={t('common.refresh')}
              onAction={onRefresh}
            />
          </View>
        ) : (
          <>
            {/* Featured Article */}
            {featured && (
              <View style={styles.padH}>
                <FeaturedArticle article={featured} onPress={() => openArticle(featured.id)} />
              </View>
            )}

            {/* Two-Column Article Grid */}
            {gridItems.length > 0 && (
              <View style={styles.padH}>
                <View style={styles.gridRow}>
                  {gridItems.map((article) => (
                    <ArticleCard key={article.id} article={article} onPress={() => openArticle(article.id)} />
                  ))}
                </View>
              </View>
            )}

            {/* Article List Items */}
            {listItems.length > 0 && (
              <View style={styles.padH}>
                {listItems.map((article) => (
                  <ArticleListItem key={article.id} article={article} onPress={() => openArticle(article.id)} />
                ))}
              </View>
            )}
          </>
        )}

        {/* Horizontal Fixtures Scroll */}
        <SectionHeader title={t('latest.fixtures')} onViewAll={() => goToBotolaTab('Fixtures')} viewAllLabel={t('common.viewAll')} />
        {fixturesLoading ? (
          <ActivityIndicator style={{ padding: spacing.md }} color={colors.primaryAccent} />
        ) : fixtures.length === 0 ? (
          <View style={styles.padH}>
            <EmptyState
              icon="calendar-outline"
              title={t('latest.noFixtures')}
              message={t('latest.noFixturesMessage')}
            />
          </View>
        ) : (
          <FlatList
            data={fixtures}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.fixturesScroll}
            renderItem={({ item }) => <FixtureCard fixture={item} />}
          />
        )}

        {/* League Table Preview */}
        <SectionHeader title={t('latest.leagueTable')} onViewAll={() => goToBotolaTab('Tables')} viewAllLabel={t('common.viewAll')} />
        <View style={styles.padH}>
          <View style={[styles.tableCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <LinearGradient
              colors={[colors.primaryDark, colors.primaryAccent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.tableGradient}
            >
              <Ionicons name="football" size={18} color={colors.textWhite} />
              <Text style={[styles.tableGradientText, { color: colors.textWhite }]}>{`${BOTOLA_LEAGUE_LABEL} ${BOTOLA_SEASON_LABEL}`}</Text>
            </LinearGradient>
            {standingsLoading ? (
              <ActivityIndicator style={{ padding: spacing.md }} color={colors.primaryAccent} />
            ) : topStandings.length === 0 ? (
              <EmptyState
                icon="trophy-outline"
                title={t('latest.noStandings')}
                message={t('latest.noStandingsMessage')}
              />
            ) : (
              <>
                <LeagueTableHeader />
                {topStandings.map((s) => (
                  <LeagueTableRow key={s.position} standing={s} />
                ))}
              </>
            )}
            <TouchableOpacity style={styles.viewFullTable} onPress={() => goToBotolaTab('Tables')}>
              <Text style={[styles.viewAll, { color: colors.primaryAccent }]}>{t('common.viewFullTable')} &rarr;</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  logoText: {
    ...typography.headline,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.md,
  },
  padH: {
    paddingHorizontal: spacing.md,
  },

  // Two-column grid
  gridRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },

  // Section headers
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.headlineSmall,
  },
  viewAll: {
    ...typography.label,
    fontSize: 13,
  },

  // Fixtures horizontal scroll
  fixturesScroll: {
    paddingHorizontal: spacing.md,
  },

  // League Table
  tableCard: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
  },
  tableGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  tableGradientText: {
    ...typography.label,
  },
  viewFullTable: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },

  bottomSpacer: {
    height: spacing.xxl,
  },
});

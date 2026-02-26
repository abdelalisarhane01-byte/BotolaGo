import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { EmptyState } from '../../components/common/EmptyState';
import { SkeletonCard } from '../../components/common/SkeletonLoader';
import { spacing, borderRadius } from '../../core/theme';
import { supabase } from '../../services/supabase';
import type { Article } from '../../data/mockData';
import type { LatestStackParamList } from '../../core/LatestStack';

type Props = NativeStackScreenProps<LatestStackParamList, 'ArticleDetail'>;

const CATEGORY_GRADIENTS: Record<string, [string, string]> = {
  'Match Report': ['#1A1A2E', '#0044CC'],
  'Fantasy Botola Go': ['#2D1B69', '#7C3AED'],
  'Fantasy': ['#2D1B69', '#7C3AED'],
  'Transfers': ['#92400E', '#F59E0B'],
  'Preview': ['#064E3B', '#10B981'],
  'Match Preview': ['#064E3B', '#10B981'],
  'Interview': ['#134E4A', '#0D9488'],
  'Feature': ['#1E1B4B', '#6366F1'],
  'News': ['#0044CC', '#0055FF'],
};

function getCategoryGradient(category: string): [string, string] {
  return CATEGORY_GRADIENTS[category] || ['#0044CC', '#0055FF'];
}

export function ArticleDetailScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadArticle = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('articles')
        .select('*')
        .eq('id', route.params.articleId)
        .single();
      if (fetchError) throw fetchError;
      if (data) {
        setArticle({
          id: data.id,
          title: data.title,
          subtitle: data.subtitle || undefined,
          category: data.category || 'News',
          imageColor: data.image_color || '#0055FF',
          imageUrl: data.image_url || undefined,
          publishedAt: data.published_at
            ? new Date(data.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
            : '',
          content: data.content || undefined,
        });
      }
    } catch (err) {
      console.error('[ArticleDetail] fetch error:', err);
      setError('Could not load article');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArticle();
  }, [route.params.articleId]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.news')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <SkeletonCard />
          <View style={{ padding: spacing.md, gap: 12 }}>
            <View style={{ width: '80%', height: 24, backgroundColor: colors.border, borderRadius: 4 }} />
            <View style={{ width: '60%', height: 16, backgroundColor: colors.border, borderRadius: 4 }} />
            <View style={{ width: '100%', height: 14, backgroundColor: colors.border, borderRadius: 4 }} />
            <View style={{ width: '100%', height: 14, backgroundColor: colors.border, borderRadius: 4 }} />
            <View style={{ width: '90%', height: 14, backgroundColor: colors.border, borderRadius: 4 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.news')} showBack onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle-outline"
          title={error}
          message="Pull down to try again"
          actionLabel="Try Again"
          onAction={loadArticle}
        />
      </SafeAreaView>
    );
  }

  if (!article) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.news')} showBack onBack={() => navigation.goBack()} />
        <EmptyState
          icon="newspaper-outline"
          title="Article not found"
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  const paragraphs = (article.content || 'Full article content coming soon.').split('\n').filter(Boolean);
  const gradientColors = getCategoryGradient(article.category);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={article.category} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero Image with gradient overlay */}
        <LinearGradient colors={gradientColors} style={styles.heroImage}>
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.5)']}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={[styles.badge, { backgroundColor: colors.primaryAccent }]}>
            <Text style={styles.badgeText}>{article.category}</Text>
          </View>
        </LinearGradient>

        {/* Article Content */}
        <View style={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>{article.title}</Text>

          {article.subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{article.subtitle}</Text>
          ) : null}

          <View style={styles.meta}>
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>{article.publishedAt}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {paragraphs.map((p, i) => (
            <Text key={i} style={[styles.paragraph, { color: colors.text }]}>{p}</Text>
          ))}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: {
    flex: 1,
    padding: spacing.md,
  },
  heroImage: {
    height: 200,
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  content: {
    padding: spacing.md,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '400',
    marginTop: spacing.sm,
    lineHeight: 24,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    marginVertical: spacing.md,
  },
  paragraph: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 26,
    marginBottom: spacing.md,
  },
  bottomSpacer: { height: spacing.xxl },
});

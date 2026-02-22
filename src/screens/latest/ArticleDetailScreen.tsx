import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { colors as staticColors, typography, spacing, borderRadius } from '../../core/theme';
import { supabase } from '../../services/supabase';
import type { Article } from '../../data/mockData';
import type { LatestStackParamList } from '../../core/LatestStack';

type Props = NativeStackScreenProps<LatestStackParamList, 'ArticleDetail'>;

const CATEGORY_GRADIENTS: Record<string, [string, string]> = {
  'Match Report': ['#1a1a2e', '#003366'],
  'Fantasy Botola Go': ['#2d1b69', '#6a3093'],
  'Fantasy': ['#2d1b69', '#6a3093'],
  'Transfers': ['#c0392b', '#e67e22'],
  'Preview': ['#1b5e20', '#43a047'],
  'Match Preview': ['#1b5e20', '#43a047'],
  'Interview': ['#004d40', '#009688'],
  'Feature': ['#1a237e', '#3f51b5'],
  'News': ['#003399', '#0066FF'],
};

function getCategoryGradient(category: string): [string, string] {
  return CATEGORY_GRADIENTS[category] || ['#003399', '#0066FF'];
}

export function ArticleDetailScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadArticle() {
      try {
        const { data, error } = await supabase
          .from('articles')
          .select('*')
          .eq('id', route.params.articleId)
          .single();
        if (data) {
          setArticle({
            id: String(data.id),
            title: data.title,
            subtitle: data.subtitle || undefined,
            category: data.category || 'News',
            imageColor: data.image_color || '#003399',
            imageUrl: data.image_url || undefined,
            publishedAt: data.published_at
              ? new Date(data.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
              : '',
            content: data.content || undefined,
          });
        }
      } catch {
        // Article not found
      } finally {
        setLoading(false);
      }
    }
    loadArticle();
  }, [route.params.articleId]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.news')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!article) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.news')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <Text style={[styles.errorText, { color: colors.text }]}>Article not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const paragraphs = (article.content || 'Full article content coming soon.').split('\n').filter(Boolean);
  const gradientColors = getCategoryGradient(article.category);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={article.category} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero Image with gradient */}
        <LinearGradient colors={gradientColors} style={styles.heroImage}>
          <View style={styles.heroOverlay} />
          <View style={[styles.badge, { backgroundColor: colors.primaryAccent }]}>
            <Text style={[styles.badgeText, { color: colors.textWhite }]}>{article.category}</Text>
          </View>
        </LinearGradient>

        {/* Article Content */}
        <View style={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>{article.title}</Text>

          {article.subtitle ? (
            <Text style={[styles.subtitle, { color: colors.text }]}>{article.subtitle}</Text>
          ) : null}

          <View style={styles.meta}>
            <Text style={[styles.metaText, { color: colors.text }]}>{article.publishedAt}</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />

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
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    ...typography.body,
    opacity: 0.5,
  },
  heroImage: {
    height: 200,
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  badgeText: {
    ...typography.labelSmall,
  },
  content: {
    padding: spacing.md,
  },
  title: {
    ...typography.headline,
    lineHeight: 30,
  },
  subtitle: {
    ...typography.body,
    opacity: 0.7,
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  metaText: {
    ...typography.labelSmall,
    opacity: 0.4,
    textTransform: 'none',
  },
  divider: {
    height: 1,
    marginVertical: spacing.md,
  },
  paragraph: {
    ...typography.body,
    lineHeight: 26,
    marginBottom: spacing.md,
  },
  bottomSpacer: { height: spacing.xxl },
});

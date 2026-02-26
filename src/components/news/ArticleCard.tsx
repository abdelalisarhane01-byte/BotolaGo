import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import type { Article } from '../../data/mockData';

/** Category badge colors — spec: blue=match report, orange=transfer, green=preview, purple=fantasy */
const CATEGORY_BADGE_COLORS: Record<string, string> = {
  'match report': '#0055FF',
  'fantasy': '#7C3AED',
  'transfer': '#F59E0B',
  'preview': '#10B981',
  'interview': '#0D9488',
};

function getCategoryBadgeColor(category: string): string {
  const lower = category.toLowerCase();
  for (const [key, color] of Object.entries(CATEGORY_BADGE_COLORS)) {
    if (lower.includes(key)) return color;
  }
  return '#0055FF';
}

function getCategoryGradient(category: string): [string, string] {
  const lower = category.toLowerCase();
  if (lower.includes('match report')) return ['#1A1A2E', '#0044CC'];
  if (lower.includes('fantasy')) return ['#2D1B69', '#7C3AED'];
  if (lower.includes('transfer')) return ['#92400E', '#F59E0B'];
  if (lower.includes('preview')) return ['#064E3B', '#10B981'];
  if (lower.includes('interview')) return ['#134E4A', '#0D9488'];
  return ['#0044CC', '#0055FF'];
}

interface Props {
  article: Article;
  onPress?: () => void;
}

export function ArticleCard({ article, onPress }: Props) {
  const { colors } = useAppTheme();
  const gradientColors = getCategoryGradient(article.category);
  const badgeColor = getCategoryBadgeColor(article.category);
  const hasImage = !!article.imageUrl;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={`${article.category}: ${article.title}`}
    >
      <View style={styles.imageWrap}>
        {hasImage ? (
          <Image source={{ uri: article.imageUrl, cache: 'force-cache' }} style={styles.image} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.image}
          />
        )}
        <View style={styles.badgeOverlay}>
          <View style={[styles.badgeWrap, { backgroundColor: badgeColor }]}>
            <Text style={styles.badge}>{article.category}</Text>
          </View>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {article.title}
        </Text>
        <Text style={[styles.time, { color: colors.textSecondary }]}>{article.publishedAt}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
  },
  imageWrap: {
    height: 100,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badgeOverlay: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
  },
  badgeWrap: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  badge: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  body: {
    padding: spacing.sm,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  time: {
    fontSize: 11,
    fontWeight: '400',
  },
});

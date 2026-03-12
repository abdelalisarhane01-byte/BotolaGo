import React from 'react';
import { View, Text, Image, StyleSheet, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography } from '../../core/theme';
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

export function FeaturedArticle({ article, onPress }: Props) {
  const { colors } = useAppTheme();
  const gradientColors = getCategoryGradient(article.category);
  const badgeColor = getCategoryBadgeColor(article.category);
  const hasImage = !!article.imageUrl;

  return (
    <Pressable
      onPress={onPress}
      style={styles.container}
      accessibilityRole="button"
      accessibilityLabel={`Featured: ${article.category}, ${article.title}`}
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
        {/* Gradient overlay on image for readability */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.7)']}
          style={styles.overlay}
        />
        <View style={styles.content}>
          <View style={[styles.badge, { backgroundColor: badgeColor }]}>
            <Text style={[styles.badgeText, { color: colors.textWhite }]}>{article.category}</Text>
          </View>
          <Text style={[styles.title, { color: colors.textWhite }]} numberOfLines={2}>
            {article.title}
          </Text>
          {article.subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textWhite }]} numberOfLines={2}>
              {article.subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  imageWrap: {
    height: 220,
    justifyContent: 'flex-end',
    position: 'relative',
  },
  image: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    padding: spacing.md,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
  },
  badgeText: {
    ...typography.labelSmall,
  },
  title: {
    ...typography.headline,
  },
  subtitle: {
    ...typography.bodySmall,
    opacity: 0.9,
    marginTop: spacing.xs,
  },
});

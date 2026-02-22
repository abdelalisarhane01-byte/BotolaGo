import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { Article } from '../../data/mockData';

/** Category-specific gradient colors for featured article backgrounds */
function getCategoryGradient(category: string): [string, string] {
  const lower = category.toLowerCase();
  if (lower.includes('match report')) return ['#1a1a2e', '#003366'];
  if (lower.includes('fantasy')) return ['#2d1b69', '#6a3093'];
  if (lower.includes('transfer')) return ['#c0392b', '#e67e22'];
  if (lower.includes('preview')) return ['#1b5e20', '#43a047'];
  if (lower.includes('interview')) return ['#004d40', '#009688'];
  return ['#003399', '#0066FF'];
}

/** Category-specific badge background color */
function getCategoryBadgeColor(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes('match report')) return '#1a1a2e';
  if (lower.includes('fantasy')) return '#6a3093';
  if (lower.includes('transfer')) return '#e67e22';
  if (lower.includes('preview')) return '#1b5e20';
  if (lower.includes('interview')) return '#004d40';
  return colors.primaryAccent;
}

interface Props {
  article: Article;
  onPress?: () => void;
}

export function FeaturedArticle({ article, onPress }: Props) {
  const gradientColors = getCategoryGradient(article.category);
  const badgeColor = getCategoryBadgeColor(article.category);
  const hasImage = !!article.imageUrl;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.container}>
      <View style={styles.imageWrap}>
        {hasImage ? (
          <Image source={{ uri: article.imageUrl }} style={styles.image} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.image}
          />
        )}
        <View style={styles.overlay} />
        <View style={styles.content}>
          <View style={[styles.badge, { backgroundColor: badgeColor }]}>
            <Text style={styles.badgeText}>{article.category}</Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {article.title}
          </Text>
          {article.subtitle ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {article.subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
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
    backgroundColor: 'rgba(0,0,0,0.35)',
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
    color: colors.textWhite,
    textTransform: 'uppercase',
  },
  title: {
    ...typography.headline,
    color: colors.textWhite,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textWhite,
    opacity: 0.9,
    marginTop: spacing.xs,
  },
});

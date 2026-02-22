import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { Article } from '../../data/mockData';

/** Category-specific gradient colors for article card backgrounds */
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

export function ArticleCard({ article, onPress }: Props) {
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
        <View style={styles.badgeOverlay}>
          <View style={[styles.badgeWrap, { backgroundColor: badgeColor }]}>
            <Text style={styles.badge}>{article.category}</Text>
          </View>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {article.title}
        </Text>
        <Text style={styles.time}>{article.publishedAt}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surfaceWhite,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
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
    ...typography.labelSmall,
    color: colors.textWhite,
    fontSize: 10,
  },
  body: {
    padding: spacing.sm,
  },
  title: {
    ...typography.label,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  time: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 10,
    textTransform: 'none',
  },
});

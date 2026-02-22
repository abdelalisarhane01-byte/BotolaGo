import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '../../core/theme';
import type { Article } from '../../data/mockData';

interface Props {
  article: Article;
  onPress?: () => void;
}

export function ArticleListItem({ article, onPress }: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.container}
    >
      <Ionicons name="document-text-outline" size={20} color={colors.primaryAccent} />
      <Text style={styles.title} numberOfLines={2}>
        {article.title}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.border} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: spacing.sm,
  },
  title: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    flex: 1,
  },
});

import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography } from '../../core/theme';
import type { Article } from '../../data/mockData';

interface Props {
  article: Article;
  onPress?: () => void;
}

export function ArticleListItem({ article, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={[styles.container, { borderBottomColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={article.title}
    >
      <Ionicons name="document-text-outline" size={20} color={colors.primaryAccent} />
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
        {article.title}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
    minHeight: 48,
  },
  title: {
    ...typography.bodySmall,
    flex: 1,
  },
});

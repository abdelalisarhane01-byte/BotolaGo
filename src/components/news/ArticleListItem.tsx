import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing } from '../../core/theme';
import type { Article } from '../../data/mockData';

interface Props {
  article: Article;
  onPress?: () => void;
}

export function ArticleListItem({ article, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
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
    </TouchableOpacity>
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
    fontSize: 14,
    fontWeight: '400',
    flex: 1,
  },
});

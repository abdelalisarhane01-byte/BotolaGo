import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  result: Fixture;
  onPress?: () => void;
}

export function ResultRow({ result, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={`${result.homeTeam.shortName} ${result.homeScore} - ${result.awayScore} ${result.awayTeam.shortName}`}
    >
      <View style={styles.teamSide}>
        <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>{result.homeTeam.shortName}</Text>
        <TeamLogo team={result.homeTeam} size={28} />
      </View>

      <View style={styles.center}>
        <View style={[styles.scoreBadge, { backgroundColor: colors.scoreBadge }]}>
          <Text style={styles.scoreText}>
            {result.homeScore} - {result.awayScore}
          </Text>
        </View>
      </View>

      <View style={[styles.teamSide, styles.awaySide]}>
        <TeamLogo team={result.awayTeam} size={28} />
        <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>{result.awayTeam.shortName}</Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} style={styles.chevron} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderBottomWidth: 1,
    minHeight: 48,
  },
  teamSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  awaySide: {
    justifyContent: 'flex-start',
  },
  teamName: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  center: {
    marginHorizontal: spacing.sm,
  },
  scoreBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    minWidth: 52,
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  chevron: {
    marginLeft: spacing.xs,
  },
});

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  result: Fixture;
  onPress?: () => void;
}

export function ResultRow({ result, onPress }: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.container}
    >
      <View style={styles.teamSide}>
        <Text style={styles.teamName} numberOfLines={1}>{result.homeTeam.name}</Text>
        <TeamLogo team={result.homeTeam} size={28} />
      </View>

      <View style={styles.center}>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>
            {result.homeScore} - {result.awayScore}
          </Text>
        </View>
      </View>

      <View style={[styles.teamSide, styles.awaySide]}>
        <TeamLogo team={result.awayTeam} size={28} />
        <Text style={styles.teamName} numberOfLines={1}>{result.awayTeam.name}</Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={colors.border} style={styles.chevron} />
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
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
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
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: '500',
    flexShrink: 1,
  },
  center: {
    marginHorizontal: spacing.sm,
  },
  scoreBadge: {
    backgroundColor: colors.scoreBadge,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    minWidth: 52,
    alignItems: 'center',
  },
  scoreText: {
    ...typography.score,
    color: colors.textWhite,
    fontSize: 14,
  },
  chevron: {
    marginLeft: spacing.xs,
  },
});

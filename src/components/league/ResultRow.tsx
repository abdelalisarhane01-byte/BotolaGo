/**
 * ResultRow — FPL Results style.
 * TeamName Logo | Score Badge | Logo TeamName →
 */
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  result: Fixture;
  onPress?: () => void;
}

export function ResultRow({ result, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={[$.row, { borderBottomColor: colors.borderLight }]}
      accessibilityRole="button"
      accessibilityLabel={`${result.homeTeam.shortName} ${result.homeScore} - ${result.awayScore} ${result.awayTeam.shortName}`}
    >
      <Text style={[$.name, { color: colors.text }]} numberOfLines={1}>{result.homeTeam.shortName}</Text>
      <TeamLogo team={result.homeTeam} size={28} />
      <View style={[$.scoreBadge, { backgroundColor: colors.scoreBadge }]}>
        <Text style={[$.scoreText, { color: colors.textWhite }]}>
          {result.homeScore} - {result.awayScore}
        </Text>
      </View>
      <TeamLogo team={result.awayTeam} size={28} />
      <Text style={[$.name, { color: colors.text, textAlign: 'right' }]} numberOfLines={1}>{result.awayTeam.shortName}</Text>
      <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
    </Pressable>
  );
}

const $ = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flex: 1, ...typography.label },
  scoreBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    minWidth: 52,
    alignItems: 'center',
  },
  scoreText: { ...typography.bodySmall, fontWeight: '700', fontFamily: fontFamily.displayExtraBold },
});

/**
 * ResultRow — FPL Results style.
 * TeamName Logo | Score Badge | Logo TeamName →
 */
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flex: 1, fontSize: 14, fontWeight: '600' },
  scoreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 52,
    alignItems: 'center',
  },
  scoreText: { fontSize: 13, fontWeight: '700' },
});

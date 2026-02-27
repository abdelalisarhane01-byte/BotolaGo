/**
 * FixtureRow — FPL Fixtures (91365) style.
 * TeamName Logo | Time | Logo TeamName →
 */
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  fixture: Fixture;
  onPress?: () => void;
}

export function FixtureRow({ fixture, onPress }: Props) {
  const { colors, isDark } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={[$.row, { borderBottomColor: colors.borderLight }]}
      accessibilityRole="button"
      accessibilityLabel={`${fixture.homeTeam.shortName} vs ${fixture.awayTeam.shortName}, ${fixture.kickoffTime}`}
    >
      <Text style={[$.name, { color: colors.text }]} numberOfLines={1}>{fixture.homeTeam.shortName}</Text>
      <TeamLogo team={fixture.homeTeam} size={28} />
      <View style={[$.timeBox, { backgroundColor: isDark ? colors.card : colors.background, borderColor: colors.border }]}>
        <Text style={[$.time, { color: colors.text }]}>{fixture.kickoffTime}</Text>
      </View>
      <TeamLogo team={fixture.awayTeam} size={28} />
      <Text style={[$.name, { color: colors.text, textAlign: 'right' }]} numberOfLines={1}>{fixture.awayTeam.shortName}</Text>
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
  timeBox: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    minWidth: 56,
    alignItems: 'center',
  },
  time: { fontSize: 13, fontWeight: '700' },
});

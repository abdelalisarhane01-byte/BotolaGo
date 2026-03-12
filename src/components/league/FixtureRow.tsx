/**
 * FixtureRow — FPL Fixtures (91365) style.
 * TeamName Logo | Time | Logo TeamName →
 */
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography, fontFamily } from '../../core/theme';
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
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flex: 1, ...typography.label },
  timeBox: {
    paddingHorizontal: spacing.smd,
    paddingVertical: spacing.xs,
    borderRadius: spacing.xs,
    borderWidth: 1,
    minWidth: 56,
    alignItems: 'center',
  },
  time: { ...typography.bodySmall, fontWeight: '700', fontFamily: fontFamily.displayBold },
});

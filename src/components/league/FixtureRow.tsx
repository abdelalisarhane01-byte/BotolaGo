import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  fixture: Fixture;
  onPress?: () => void;
}

export function FixtureRow({ fixture, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={`${fixture.homeTeam.name} vs ${fixture.awayTeam.name}, ${fixture.kickoffTime}`}
    >
      <View style={styles.teamSide}>
        <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>{fixture.homeTeam.shortName}</Text>
        <TeamLogo team={fixture.homeTeam} size={28} />
      </View>

      <View style={styles.center}>
        <Text style={[styles.time, { color: colors.primaryAccent }]}>{fixture.kickoffTime}</Text>
      </View>

      <View style={[styles.teamSide, styles.awaySide]}>
        <TeamLogo team={fixture.awayTeam} size={28} />
        <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={1}>{fixture.awayTeam.shortName}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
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
    fontWeight: '500',
    flexShrink: 1,
  },
  center: {
    width: 60,
    alignItems: 'center',
    marginHorizontal: spacing.sm,
  },
  time: {
    fontSize: 14,
    fontWeight: '700',
  },
});

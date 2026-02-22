import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, typography, spacing } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  fixture: Fixture;
  onPress?: () => void;
}

export function FixtureRow({ fixture, onPress }: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.container}
    >
      <View style={styles.teamSide}>
        <Text style={styles.teamName} numberOfLines={1}>{fixture.homeTeam.name}</Text>
        <TeamLogo team={fixture.homeTeam} size={28} />
      </View>

      <View style={styles.center}>
        <Text style={styles.time}>{fixture.kickoffTime}</Text>
      </View>

      <View style={[styles.teamSide, styles.awaySide]}>
        <TeamLogo team={fixture.awayTeam} size={28} />
        <Text style={styles.teamName} numberOfLines={1}>{fixture.awayTeam.name}</Text>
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
    width: 60,
    alignItems: 'center',
    marginHorizontal: spacing.sm,
  },
  time: {
    ...typography.label,
    color: colors.textPrimary,
  },
});

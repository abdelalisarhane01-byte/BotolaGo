import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  fixture: Fixture;
  onPress?: () => void;
}

export function FixtureCard({ fixture, onPress }: Props) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={styles.container}>
      <Text style={styles.date}>{fixture.date}</Text>

      <View style={styles.matchRow}>
        <View style={styles.teamCol}>
          <TeamLogo team={fixture.homeTeam} size={32} />
          <Text style={styles.teamAbbr} numberOfLines={1}>{fixture.homeTeam.shortName}</Text>
        </View>

        <View style={styles.center}>
          {fixture.status === 'finished' ? (
            <View style={styles.scoreBadge}>
              <Text style={styles.scoreText}>{fixture.homeScore} - {fixture.awayScore}</Text>
            </View>
          ) : (
            <Text style={styles.kickoff}>{fixture.kickoffTime}</Text>
          )}
        </View>

        <View style={styles.teamCol}>
          <TeamLogo team={fixture.awayTeam} size={32} />
          <Text style={styles.teamAbbr} numberOfLines={1}>{fixture.awayTeam.shortName}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 150,
    backgroundColor: colors.surfaceWhite,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.sm,
    marginRight: spacing.sm,
    alignItems: 'center',
  },
  date: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 10,
    marginBottom: spacing.sm,
    textTransform: 'none',
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  teamCol: {
    alignItems: 'center',
    width: 44,
  },
  teamAbbr: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    fontSize: 10,
    marginTop: spacing.xs,
    textTransform: 'none',
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  scoreBadge: {
    backgroundColor: colors.scoreBadge,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  scoreText: {
    ...typography.score,
    color: colors.textWhite,
    fontSize: 14,
  },
  kickoff: {
    ...typography.label,
    color: colors.textPrimary,
  },
});

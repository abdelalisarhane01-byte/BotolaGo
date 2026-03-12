import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Fixture } from '../../data/mockData';

interface Props {
  fixture: Fixture;
  onPress?: () => void;
}

export function FixtureCard({ fixture, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={`${fixture.homeTeam.shortName} vs ${fixture.awayTeam.shortName}`}
    >
      <Text style={[styles.date, { color: colors.textSecondary }]}>{fixture.date}</Text>

      <View style={styles.matchRow}>
        <View style={styles.teamCol}>
          <TeamLogo team={fixture.homeTeam} size={32} />
          <Text style={[styles.teamAbbr, { color: colors.text }]} numberOfLines={1}>{fixture.homeTeam.shortName}</Text>
        </View>

        <View style={styles.center}>
          {fixture.status === 'finished' ? (
            <View style={[styles.scoreBadge, { backgroundColor: colors.scoreBadge }]}>
              <Text style={[styles.scoreText, { color: colors.textWhite }]}>{fixture.homeScore} - {fixture.awayScore}</Text>
            </View>
          ) : (
            <Text style={[styles.kickoff, { color: colors.primaryAccent }]}>{fixture.kickoffTime}</Text>
          )}
        </View>

        <View style={styles.teamCol}>
          <TeamLogo team={fixture.awayTeam} size={32} />
          <Text style={[styles.teamAbbr, { color: colors.text }]} numberOfLines={1}>{fixture.awayTeam.shortName}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 150,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: spacing.sm,
    marginRight: spacing.sm,
    alignItems: 'center',
  },
  date: {
    ...typography.overline,
    fontWeight: '600',
    marginBottom: spacing.sm,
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
    ...typography.overline,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  scoreBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  scoreText: {
    ...typography.label,
    fontWeight: '700',
    fontFamily: fontFamily.displayExtraBold,
  },
  kickoff: {
    ...typography.label,
  },
});

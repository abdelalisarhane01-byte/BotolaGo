import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from '../league/TeamLogo';
import type { MatchDetail } from '../../data/mockMatchData';

interface Props {
  match: MatchDetail;
}

export function ScoreCard({ match }: Props) {
  const statusLabel = match.status === 'finished' ? 'FT' : match.status === 'live' ? 'LIVE' : match.kickoffTime;

  return (
    <View style={styles.container}>
      <View style={styles.status}>
        <Text style={[styles.statusText, match.status === 'live' && styles.statusLive]}>
          {statusLabel}
        </Text>
      </View>

      <View style={styles.matchRow}>
        <View style={styles.teamCol}>
          <TeamLogo team={match.homeTeam} size={48} />
          <Text style={styles.teamAbbr}>{match.homeTeam.shortName}</Text>
        </View>

        <View style={styles.scoreCol}>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>
              {match.homeScore} - {match.awayScore}
            </Text>
          </View>
          <Text style={styles.halfTime}>Half-time: {match.halfTimeScore}</Text>
        </View>

        <View style={styles.teamCol}>
          <TeamLogo team={match.awayTeam} size={48} />
          <Text style={styles.teamAbbr}>{match.awayTeam.shortName}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surfaceWhite,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  status: {
    marginBottom: spacing.sm,
  },
  statusText: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.6,
  },
  statusLive: {
    color: colors.error,
    opacity: 1,
    fontWeight: '700',
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  teamCol: {
    flex: 1,
    alignItems: 'center',
  },
  teamAbbr: {
    ...typography.label,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  scoreCol: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  scoreBadge: {
    backgroundColor: colors.scoreBadge,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  scoreText: {
    ...typography.score,
    color: colors.textWhite,
    fontSize: 22,
  },
  halfTime: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    marginTop: spacing.xs,
    fontSize: 11,
    textTransform: 'none',
  },
});

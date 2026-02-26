import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import { TeamLogo } from '../league/TeamLogo';
import type { MatchDetail } from '../../data/mockMatchData';

interface Props {
  match: MatchDetail;
}

export function ScoreCard({ match }: Props) {
  const { colors } = useAppTheme();
  const statusLabel = match.status === 'finished' ? 'FT' : match.status === 'live' ? 'LIVE' : match.kickoffTime;

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.status}>
        <Text style={[styles.statusText, { color: colors.textSecondary }, match.status === 'live' && { color: colors.error, opacity: 1, fontWeight: '700' }]}>
          {statusLabel}
        </Text>
      </View>

      <View style={styles.matchRow}>
        <View style={styles.teamCol}>
          <TeamLogo team={match.homeTeam} size={48} />
          <Text style={[styles.teamAbbr, { color: colors.text }]}>{match.homeTeam.shortName}</Text>
        </View>

        <View style={styles.scoreCol}>
          <View style={[styles.scoreBadge, { backgroundColor: colors.scoreBadge }]}>
            <Text style={styles.scoreText}>
              {match.homeScore} - {match.awayScore}
            </Text>
          </View>
          <Text style={[styles.halfTime, { color: colors.textSecondary }]}>Half-time: {match.halfTimeScore}</Text>
        </View>

        <View style={styles.teamCol}>
          <TeamLogo team={match.awayTeam} size={48} />
          <Text style={[styles.teamAbbr, { color: colors.text }]}>{match.awayTeam.shortName}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  status: {
    marginBottom: spacing.sm,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    opacity: 0.6,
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
    fontSize: 14,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  scoreCol: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  scoreBadge: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  scoreText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  halfTime: {
    fontSize: 11,
    fontWeight: '400',
    marginTop: spacing.xs,
  },
});

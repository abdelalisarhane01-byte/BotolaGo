import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, spacing } from '../../core/theme';
import type { MatchStat } from '../../data/mockMatchData';

interface Props {
  stats: MatchStat[];
}

function StatBar({ stat }: { stat: MatchStat }) {
  const total = stat.home + stat.away || 1;
  const homePct = (stat.home / total) * 100;
  const awayPct = (stat.away / total) * 100;

  return (
    <View style={styles.statRow}>
      <Text style={styles.value}>{stat.home}</Text>
      <View style={styles.barContainer}>
        <View style={styles.barBg}>
          <View style={[styles.barHome, { width: `${homePct}%` }]} />
        </View>
        <Text style={styles.label}>{stat.label}</Text>
        <View style={styles.barBg}>
          <View style={[styles.barAway, { width: `${awayPct}%` }]} />
        </View>
      </View>
      <Text style={styles.value}>{stat.away}</Text>
    </View>
  );
}

export function MatchStatsView({ stats }: Props) {
  return (
    <View style={styles.container}>
      {stats.map((stat) => (
        <StatBar key={stat.label} stat={stat} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  value: {
    ...typography.label,
    color: colors.textPrimary,
    width: 36,
    textAlign: 'center',
  },
  barContainer: {
    flex: 1,
    marginHorizontal: spacing.sm,
    alignItems: 'center',
  },
  label: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    marginVertical: spacing.xs,
    fontSize: 12,
  },
  barBg: {
    width: '100%',
    height: 6,
    backgroundColor: colors.borderLight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barHome: {
    height: '100%',
    backgroundColor: colors.primaryAccent,
    borderRadius: 3,
    alignSelf: 'flex-end',
  },
  barAway: {
    height: '100%',
    backgroundColor: colors.primaryDark,
    borderRadius: 3,
  },
});

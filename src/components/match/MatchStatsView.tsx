import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography } from '../../core/theme';
import type { MatchStat } from '../../data/mockMatchData';

interface Props {
  stats: MatchStat[];
}

function StatBar({ stat }: { stat: MatchStat }) {
  const { colors } = useAppTheme();
  const total = stat.home + stat.away || 1;
  const homePct = (stat.home / total) * 100;
  const awayPct = (stat.away / total) * 100;

  return (
    <View style={styles.statRow}>
      <Text style={[styles.value, { color: colors.text }]}>{stat.home}</Text>
      <View style={styles.barContainer}>
        <View style={[styles.barBg, { backgroundColor: colors.borderLight }]}>
          <View style={[styles.barHome, { width: `${homePct}%`, backgroundColor: colors.primaryAccent }]} />
        </View>
        <Text style={[styles.label, { color: colors.text }]}>{stat.label}</Text>
        <View style={[styles.barBg, { backgroundColor: colors.borderLight }]}>
          <View style={[styles.barAway, { width: `${awayPct}%`, backgroundColor: colors.primaryDark }]} />
        </View>
      </View>
      <Text style={[styles.value, { color: colors.text }]}>{stat.away}</Text>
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
    width: 36,
    textAlign: 'center',
  },
  barContainer: {
    flex: 1,
    marginHorizontal: spacing.sm,
    alignItems: 'center',
  },
  label: {
    ...typography.caption,
    marginVertical: spacing.xs,
  },
  barBg: {
    width: '100%',
    height: 6,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  barHome: {
    height: '100%',
    borderRadius: borderRadius.full,
    alignSelf: 'flex-end',
  },
  barAway: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
});

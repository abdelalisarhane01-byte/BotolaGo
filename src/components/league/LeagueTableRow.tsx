import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography, fontFamily } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Standing } from '../../data/mockData';

interface Props {
  standing: Standing;
  isHeader?: boolean;
}

function MovementIcon({ movement }: { movement: Standing['movement'] }) {
  const { colors } = useAppTheme();
  if (movement === 'up') return <Ionicons name="caret-up" size={12} color={colors.success} />;
  if (movement === 'down') return <Ionicons name="caret-down" size={12} color={colors.error} />;
  return <Ionicons name="remove" size={12} color={colors.border} />;
}

export function LeagueTableHeader() {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.pos, styles.headerText, { color: colors.textSecondary }]}>Pos</Text>
      <View style={styles.movementCol} />
      <Text style={[styles.club, styles.headerText, { color: colors.textSecondary }]}>Club</Text>
      <Text style={[styles.stat, styles.headerText, { color: colors.textSecondary }]}>PL</Text>
      <Text style={[styles.stat, styles.headerText, { color: colors.textSecondary }]}>GD</Text>
      <Text style={[styles.stat, styles.headerText, styles.pts, { color: colors.textSecondary }]}>Pts</Text>
    </View>
  );
}

export function LeagueTableRow({ standing }: Props) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.row, { borderBottomColor: colors.borderLight }]}>
      <Text style={[styles.pos, { color: colors.text }]}>{standing.position}</Text>
      <View style={styles.movementCol}>
        <MovementIcon movement={standing.movement} />
      </View>
      <View style={styles.clubWrap}>
        <TeamLogo team={standing.team} size={24} />
        <Text style={[styles.clubName, { color: colors.text }]} numberOfLines={1}>{standing.team.shortName}</Text>
      </View>
      <Text style={[styles.stat, { color: colors.text }]}>{standing.played}</Text>
      <Text style={[styles.stat, { color: colors.text }]}>
        {standing.goalDifference > 0 ? `+${standing.goalDifference}` : standing.goalDifference}
      </Text>
      <Text style={[styles.stat, styles.pts, { color: colors.text }]}>{standing.points}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
  },
  headerText: {
    ...typography.labelSmall,
  },
  pos: {
    width: 28,
    ...typography.label,
    textAlign: 'center',
  },
  movementCol: {
    width: 18,
    alignItems: 'center',
  },
  clubWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  club: {
    flex: 1,
  },
  clubName: {
    ...typography.bodySmall,
    fontFamily: fontFamily.bodySemiBold,
    fontWeight: '600',
  },
  stat: {
    width: 34,
    ...typography.bodySmall,
    textAlign: 'center',
  },
  pts: {
    fontWeight: '700',
    fontFamily: fontFamily.bodyBold,
  },
});

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '../../core/theme';
import { TeamLogo } from './TeamLogo';
import type { Standing } from '../../data/mockData';

interface Props {
  standing: Standing;
  isHeader?: boolean;
}

function MovementIcon({ movement }: { movement: Standing['movement'] }) {
  if (movement === 'up') return <Ionicons name="caret-up" size={12} color={colors.success} />;
  if (movement === 'down') return <Ionicons name="caret-down" size={12} color={colors.error} />;
  return <Ionicons name="remove" size={12} color={colors.border} />;
}

export function LeagueTableHeader() {
  return (
    <View style={[styles.row, styles.headerRow]}>
      <Text style={[styles.pos, styles.headerText]}>Pos</Text>
      <View style={styles.movementCol} />
      <Text style={[styles.club, styles.headerText]}>Club</Text>
      <Text style={[styles.stat, styles.headerText]}>PL</Text>
      <Text style={[styles.stat, styles.headerText]}>GD</Text>
      <Text style={[styles.stat, styles.headerText, styles.pts]}>Pts</Text>
    </View>
  );
}

export function LeagueTableRow({ standing }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.pos}>{standing.position}</Text>
      <View style={styles.movementCol}>
        <MovementIcon movement={standing.movement} />
      </View>
      <View style={styles.clubWrap}>
        <TeamLogo team={standing.team} size={24} />
        <Text style={styles.clubName} numberOfLines={1}>{standing.team.shortName}</Text>
      </View>
      <Text style={styles.stat}>{standing.played}</Text>
      <Text style={styles.stat}>{standing.goalDifference > 0 ? `+${standing.goalDifference}` : standing.goalDifference}</Text>
      <Text style={[styles.stat, styles.pts]}>{standing.points}</Text>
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
    borderBottomColor: colors.borderLight,
  },
  headerRow: {
    borderBottomColor: colors.border,
  },
  headerText: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.6,
    fontSize: 10,
    textTransform: 'none',
  },
  pos: {
    width: 28,
    ...typography.label,
    color: colors.textPrimary,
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
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 13,
  },
  stat: {
    width: 34,
    ...typography.bodySmall,
    color: colors.textPrimary,
    textAlign: 'center',
    fontSize: 13,
  },
  pts: {
    fontWeight: '700',
  },
});

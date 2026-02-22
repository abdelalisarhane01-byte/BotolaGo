import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TeamLogo } from '../league/TeamLogo';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { StatLeader } from '../../data/mockStatsData';

interface Props {
  rank: number;
  leader: StatLeader;
  label?: string;
  onPress?: () => void;
}

export function StatLeaderRow({ rank, leader, label, onPress }: Props) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <Text style={styles.rank}>{rank}</Text>
      <TeamLogo team={leader.team} size={28} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{leader.playerName}</Text>
        <Text style={styles.team} numberOfLines={1}>{leader.team.shortName}</Text>
      </View>
      <View style={styles.valueBadge}>
        <Text style={styles.valueText}>{leader.value}</Text>
      </View>
      {label && <Text style={styles.label}>{label}</Text>}
      <Ionicons name="chevron-forward" size={16} color={colors.border} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: spacing.sm,
  },
  rank: {
    ...typography.label,
    color: colors.textPrimary,
    width: 22,
    textAlign: 'center',
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 14,
  },
  team: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 12,
  },
  valueBadge: {
    backgroundColor: colors.scoreBadge,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
    minWidth: 32,
    alignItems: 'center',
  },
  valueText: {
    ...typography.score,
    color: colors.textWhite,
    fontSize: 14,
  },
  label: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 11,
  },
});

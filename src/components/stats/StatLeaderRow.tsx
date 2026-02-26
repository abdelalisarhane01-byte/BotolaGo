import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PlayerPhoto } from '../player/PlayerPhoto';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { StatLeader } from '../../data/mockStatsData';

interface Props {
  rank: number;
  leader: StatLeader;
  label?: string;
  onPress?: () => void;
}

export function StatLeaderRow({ rank, leader, label, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <Text style={[styles.rank, { color: colors.text }]}>{rank}</Text>
      <PlayerPhoto
        imageUrl={leader.imagePath}
        playerName={leader.playerName}
        size={36}
        teamColor={leader.team.color}
      />
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{leader.playerName}</Text>
        <Text style={[styles.team, { color: colors.textSecondary }]} numberOfLines={1}>{leader.team.shortName}</Text>
      </View>
      <View style={[styles.valueBadge, { backgroundColor: colors.scoreBadge }]}>
        <Text style={styles.valueText}>{leader.value}</Text>
      </View>
      {label && <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>}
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
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  rank: {
    ...typography.label,
    width: 22,
    textAlign: 'center',
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.label,
    fontSize: 14,
  },
  team: {
    ...typography.bodySmall,
    fontSize: 12,
  },
  valueBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
    minWidth: 32,
    alignItems: 'center',
  },
  valueText: {
    ...typography.score,
    color: '#FFFFFF',
    fontSize: 14,
  },
  label: {
    ...typography.bodySmall,
    fontSize: 11,
  },
});

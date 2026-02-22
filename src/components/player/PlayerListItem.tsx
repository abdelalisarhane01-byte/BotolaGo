import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '../../core/theme';
import { TeamLogo } from '../league/TeamLogo';
import { RatingBadge } from '../common/RatingBadge';
import type { Player } from '../../data/mockPlayerData';

interface Props {
  player: Player;
  onPress?: () => void;
}

export function PlayerListItem({ player, onPress }: Props) {
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.container}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {player.firstName[0]}{player.lastName[0]}
        </Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.name}>{player.firstName} <Text style={styles.lastName}>{player.lastName}</Text></Text>
        <View style={styles.metaRow}>
          <TeamLogo team={player.team} size={16} />
          <Text style={styles.meta}>{player.position}</Text>
        </View>
      </View>

      <RatingBadge rating={player.rating} size="sm" />
      <Ionicons name="chevron-forward" size={18} color={colors.border} style={{ marginLeft: 6 }} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  avatarText: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 14,
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.bodySmall,
    color: colors.textPrimary,
  },
  lastName: {
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 2,
  },
  meta: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 11,
    textTransform: 'none',
  },
});

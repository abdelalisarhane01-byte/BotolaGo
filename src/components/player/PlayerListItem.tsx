import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing } from '../../core/theme';
import { TeamLogo } from '../league/TeamLogo';
import { RatingBadge } from '../common/RatingBadge';
import { PlayerPhoto } from './PlayerPhoto';
import type { Player } from '../../data/mockPlayerData';

interface Props {
  player: Player;
  onPress?: () => void;
}

export function PlayerListItem({ player, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
      accessibilityRole="button"
      accessibilityLabel={`${player.firstName} ${player.lastName}, ${player.position}`}
    >
      <View style={styles.avatarWrap}>
        <PlayerPhoto
          imageUrl={player.imagePath}
          playerName={`${player.firstName} ${player.lastName}`}
          size={40}
          teamColor={player.team.color}
        />
      </View>

      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]}>
          {player.firstName} <Text style={styles.lastName}>{player.lastName}</Text>
        </Text>
        <View style={styles.metaRow}>
          <TeamLogo team={player.team} size={16} />
          <Text style={[styles.meta, { color: colors.textSecondary }]}>{player.position}</Text>
        </View>
      </View>

      <RatingBadge rating={player.rating} size="sm" />
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} style={{ marginLeft: 6 }} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    minHeight: 48,
  },
  avatarWrap: {
    marginRight: spacing.sm,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '400',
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
    fontSize: 11,
    fontWeight: '400',
  },
});

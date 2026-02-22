import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import { PlayerJersey } from './PlayerJersey';
import type { FantasyPlayer } from '../../data/mockFantasyData';

interface Props {
  player?: FantasyPlayer;
  onPress?: () => void;
}

export function PlayerSlot({ player, onPress }: Props) {
  if (!player) {
    return (
      <TouchableOpacity style={styles.emptySlot} onPress={onPress} activeOpacity={0.7}>
        <View style={styles.emptyJersey}>
          <Ionicons name="add" size={20} color={colors.primaryAccent} />
        </View>
        <View style={styles.emptyNameBadge}>
          <Text style={styles.emptyText}>Add</Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.slot} onPress={onPress} activeOpacity={0.7}>
      <PlayerJersey
        teamColor={player.team.color}
        number={player.jerseyNumber}
        size={40}
      />
      <View style={styles.nameBadge}>
        <Text style={styles.nameText} numberOfLines={1}>{player.lastName}</Text>
      </View>
      <View style={styles.priceBadge}>
        <Text style={styles.priceText}>{player.price.toFixed(1)}</Text>
      </View>
      <RatingBadge rating={player.rating} size="sm" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  slot: {
    alignItems: 'center',
    width: 62,
  },
  emptySlot: {
    alignItems: 'center',
    width: 62,
  },
  emptyJersey: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.primaryAccent,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
    backgroundColor: colors.surfaceWhite + '80',
  },
  nameBadge: {
    backgroundColor: colors.surfaceWhite,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    marginBottom: 1,
    marginTop: 2,
  },
  nameText: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    fontSize: 9,
    textTransform: 'none',
  },
  emptyNameBadge: {
    backgroundColor: colors.surfaceWhite + '80',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    marginBottom: 1,
  },
  emptyText: {
    ...typography.labelSmall,
    color: colors.primaryAccent,
    fontSize: 9,
    textTransform: 'none',
  },
  priceBadge: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  priceText: {
    ...typography.labelSmall,
    color: colors.textWhite,
    fontSize: 9,
    textTransform: 'none',
  },
});

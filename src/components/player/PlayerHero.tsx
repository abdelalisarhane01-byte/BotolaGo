import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography, spacing } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import type { Player } from '../../data/mockPlayerData';

interface Props {
  player: Player;
}

export function PlayerHero({ player }: Props) {
  return (
    <LinearGradient
      colors={[player.team.color, colors.primaryDark]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.info}>
        <Text style={styles.name}>
          {player.firstName} {player.lastName}
        </Text>
        <Text style={styles.position}>{player.position}</Text>
        <Text style={styles.team}>{player.team.name}</Text>
        <View style={styles.ratingWrap}>
          <RatingBadge rating={player.rating} size="lg" />
        </View>
      </View>

      <View style={styles.numberWrap}>
        <Text style={styles.number}>{player.jerseyNumber}</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    minHeight: 160,
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.headlineLarge,
    color: colors.textWhite,
  },
  position: {
    ...typography.label,
    color: colors.textWhite,
    opacity: 0.8,
    marginTop: spacing.xs,
  },
  team: {
    ...typography.bodySmall,
    color: colors.textWhite,
    opacity: 0.7,
    marginTop: spacing.xs,
  },
  ratingWrap: {
    marginTop: spacing.sm,
  },
  numberWrap: {
    marginLeft: spacing.md,
  },
  number: {
    fontSize: 72,
    fontWeight: '800',
    color: colors.textWhite,
    opacity: 0.25,
    lineHeight: 80,
  },
});

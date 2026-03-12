import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import { PlayerPhoto } from './PlayerPhoto';
import type { Player } from '../../data/mockPlayerData';

interface Props {
  player: Player;
}

export function PlayerHero({ player }: Props) {
  const { colors } = useAppTheme();
  return (
    <LinearGradient
      colors={[player.team.color || '#0044CC', '#0055FF']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.textWhite }]}>
          {player.firstName} {player.lastName}
        </Text>
        <Text style={[styles.position, { color: colors.textWhite }]}>{player.position}</Text>
        <Text style={[styles.team, { color: colors.textWhite }]}>{player.team.name}</Text>
        <View style={styles.ratingWrap}>
          <RatingBadge rating={player.rating} size="lg" />
        </View>
      </View>

      <View style={styles.photoWrap}>
        <PlayerPhoto
          imageUrl={player.imagePath}
          playerName={`${player.firstName} ${player.lastName}`}
          size={80}
          teamColor={player.team.color}
        />
        <Text style={[styles.number, { color: colors.textWhite }]}>{player.jerseyNumber}</Text>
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
  },
  position: {
    ...typography.label,
    opacity: 0.8,
    marginTop: spacing.xs,
  },
  team: {
    ...typography.bodySmall,
    opacity: 0.7,
    marginTop: spacing.xs,
  },
  ratingWrap: {
    marginTop: spacing.sm,
  },
  photoWrap: {
    alignItems: 'center',
    marginLeft: spacing.md,
  },
  number: {
    ...typography.body,
    fontWeight: '700' as const,
    opacity: 0.6,
    marginTop: spacing.xs,
  },
});

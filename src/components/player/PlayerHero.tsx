import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { spacing } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import { PlayerPhoto } from './PlayerPhoto';
import type { Player } from '../../data/mockPlayerData';

interface Props {
  player: Player;
}

export function PlayerHero({ player }: Props) {
  return (
    <LinearGradient
      colors={[player.team.color || '#0044CC', '#0055FF']}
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

      <View style={styles.photoWrap}>
        <PlayerPhoto
          imageUrl={player.imagePath}
          playerName={`${player.firstName} ${player.lastName}`}
          size={80}
          teamColor={player.team.color}
        />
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
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 34,
  },
  position: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    opacity: 0.8,
    marginTop: spacing.xs,
  },
  team: {
    fontSize: 14,
    fontWeight: '400',
    color: '#FFFFFF',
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
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    opacity: 0.6,
    marginTop: 4,
  },
});

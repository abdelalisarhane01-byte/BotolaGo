import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import { PlayerPhoto } from '../player/PlayerPhoto';
import type { PlayerLineup } from '../../data/mockMatchData';

interface Props {
  players: PlayerLineup[];
  teamName: string;
  teamColor?: string;
}

function PlayerRow({ player, teamColor }: { player: PlayerLineup; teamColor?: string }) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <PlayerPhoto
        imageUrl={player.imagePath}
        playerName={player.name}
        size={28}
        teamColor={teamColor}
      />

      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]}>
          {player.name}
          {player.isCaptain ? ' (C)' : ''}
        </Text>
        <Text style={[styles.nationality, { color: colors.textSecondary }]}>{player.nationality}</Text>
      </View>

      <RatingBadge rating={player.rating} size="sm" />
      <View style={styles.badges}>
        {player.yellowCard ? <View style={[styles.yellowCard, { backgroundColor: colors.warning }]} /> : null}
        {player.redCard ? <View style={[styles.redCard, { backgroundColor: colors.error }]} /> : null}
        {player.substitutedOut != null ? (
          <View style={styles.subBadge}>
            <Ionicons name="arrow-down" size={12} color={colors.error} />
            <Text style={[styles.subMin, { color: colors.textSecondary }]}>{player.substitutedOut}'</Text>
          </View>
        ) : null}
        {player.substitutedIn != null ? (
          <View style={styles.subBadge}>
            <Ionicons name="arrow-up" size={12} color={colors.success} />
            <Text style={[styles.subMin, { color: colors.textSecondary }]}>{player.substitutedIn}'</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const POSITION_ORDER: PlayerLineup['position'][] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];

export function LineupList({ players, teamName, teamColor }: Props) {
  const { colors } = useAppTheme();

  const grouped = POSITION_ORDER.map((pos) => ({
    position: pos,
    players: players.filter((p) => p.position === pos),
  })).filter((g) => g.players.length > 0);

  return (
    <View style={styles.container}>
      <Text style={[styles.teamHeader, { color: colors.text }]}>{teamName}</Text>
      {grouped.map((group) => (
        <View key={group.position}>
          <Text style={[styles.positionHeader, { color: colors.textSecondary }]}>{group.position}s</Text>
          {group.players.map((p) => (
            <PlayerRow key={p.jerseyNumber} player={p} teamColor={teamColor} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
  },
  teamHeader: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  positionHeader: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    minHeight: 48,
    gap: spacing.sm,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
  },
  nationality: {
    fontSize: 11,
    fontWeight: '400',
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  yellowCard: {
    width: 10,
    height: 14,
    borderRadius: 1,
  },
  redCard: {
    width: 10,
    height: 14,
    borderRadius: 1,
  },
  subBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  subMin: {
    fontSize: 10,
  },
});

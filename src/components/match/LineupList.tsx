import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import type { PlayerLineup } from '../../data/mockMatchData';

interface Props {
  players: PlayerLineup[];
  teamName: string;
}

function PlayerRow({ player }: { player: PlayerLineup }) {
  return (
    <View style={styles.row}>
      <View style={styles.numberWrap}>
        <Text style={styles.number}>{player.jerseyNumber}</Text>
      </View>

      <View style={styles.info}>
        <Text style={styles.name}>
          {player.name}
          {player.isCaptain ? ' (C)' : ''}
        </Text>
        <Text style={styles.nationality}>{player.nationality}</Text>
      </View>

      <RatingBadge rating={player.rating} size="sm" />
      <View style={styles.badges}>
        {player.yellowCard ? <View style={styles.yellowCard} /> : null}
        {player.redCard ? <View style={styles.redCard} /> : null}
        {player.substitutedOut != null ? (
          <View style={styles.subBadge}>
            <Ionicons name="arrow-down" size={12} color={colors.error} />
            <Text style={styles.subMin}>{player.substitutedOut}'</Text>
          </View>
        ) : null}
        {player.substitutedIn != null ? (
          <View style={styles.subBadge}>
            <Ionicons name="arrow-up" size={12} color={colors.success} />
            <Text style={styles.subMin}>{player.substitutedIn}'</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const POSITION_ORDER: PlayerLineup['position'][] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];

export function LineupList({ players, teamName }: Props) {
  const grouped = POSITION_ORDER.map((pos) => ({
    position: pos,
    players: players.filter((p) => p.position === pos),
  })).filter((g) => g.players.length > 0);

  return (
    <View style={styles.container}>
      <Text style={styles.teamHeader}>{teamName}</Text>
      {grouped.map((group) => (
        <View key={group.position}>
          <Text style={styles.positionHeader}>{group.position}s</Text>
          {group.players.map((p) => (
            <PlayerRow key={p.jerseyNumber} player={p} />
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
    ...typography.headlineSmall,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  positionHeader: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  numberWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  number: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 13,
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 14,
  },
  nationality: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 11,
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
    backgroundColor: colors.warning,
  },
  redCard: {
    width: 10,
    height: 14,
    borderRadius: 1,
    backgroundColor: colors.error,
  },
  subBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  subMin: {
    fontSize: 10,
    color: colors.textPrimary,
    opacity: 0.5,
  },
});

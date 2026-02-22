import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '../../core/theme';
import type { MatchEvent } from '../../data/mockMatchData';

interface Props {
  event: MatchEvent;
}

function EventIcon({ type }: { type: MatchEvent['type'] }) {
  switch (type) {
    case 'goal':
      return <Ionicons name="football" size={16} color={colors.textPrimary} />;
    case 'yellowCard':
      return <View style={[styles.cardIcon, styles.yellowCard]} />;
    case 'redCard':
      return <View style={[styles.cardIcon, styles.redCard]} />;
    case 'substitution':
      return <Ionicons name="swap-horizontal" size={16} color={colors.primaryAccent} />;
    default:
      return <View style={styles.iconPlaceholder} />;
  }
}

export function MatchEventRow({ event }: Props) {
  if (event.type === 'halfTime' || event.type === 'fullTime' || event.type === 'assist') {
    return null;
  }

  const isHome = event.team === 'home';

  return (
    <View style={[styles.container, isHome ? styles.homeAlign : styles.awayAlign]}>
      {isHome ? (
        <>
          <Text style={styles.minute}>{event.minute}'</Text>
          <EventIcon type={event.type} />
          <View style={styles.textCol}>
            <Text style={styles.playerName}>{event.playerName}</Text>
            {event.secondaryPlayerName ? (
              <Text style={styles.secondary}>{event.secondaryPlayerName}</Text>
            ) : null}
          </View>
        </>
      ) : (
        <>
          <View style={[styles.textCol, styles.awayText]}>
            <Text style={styles.playerName}>{event.playerName}</Text>
            {event.secondaryPlayerName ? (
              <Text style={styles.secondary}>{event.secondaryPlayerName}</Text>
            ) : null}
          </View>
          <EventIcon type={event.type} />
          <Text style={styles.minute}>{event.minute}'</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  homeAlign: {
    justifyContent: 'flex-start',
  },
  awayAlign: {
    justifyContent: 'flex-end',
  },
  minute: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    width: 30,
    textAlign: 'center',
    textTransform: 'none',
  },
  textCol: {
    flexShrink: 1,
  },
  awayText: {
    alignItems: 'flex-end',
  },
  playerName: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 13,
  },
  secondary: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 11,
  },
  cardIcon: {
    width: 12,
    height: 16,
    borderRadius: 2,
  },
  yellowCard: {
    backgroundColor: colors.warning,
  },
  redCard: {
    backgroundColor: colors.error,
  },
  iconPlaceholder: {
    width: 16,
    height: 16,
  },
});

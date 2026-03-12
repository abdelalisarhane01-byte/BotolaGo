import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography, fontFamily } from '../../core/theme';
import type { MatchEvent } from '../../data/mockMatchData';

interface Props {
  event: MatchEvent;
}

function EventIcon({ type }: { type: MatchEvent['type'] }) {
  const { colors } = useAppTheme();
  switch (type) {
    case 'goal':
      return <Ionicons name="football" size={16} color={colors.text} />;
    case 'yellowCard':
      return <View style={[styles.cardIcon, { backgroundColor: colors.warning }]} />;
    case 'redCard':
      return <View style={[styles.cardIcon, { backgroundColor: colors.error }]} />;
    case 'substitution':
      return <Ionicons name="swap-horizontal" size={16} color={colors.primaryAccent} />;
    default:
      return <View style={styles.iconPlaceholder} />;
  }
}

export function MatchEventRow({ event }: Props) {
  const { colors } = useAppTheme();

  if (event.type === 'halfTime' || event.type === 'fullTime' || event.type === 'assist') {
    return null;
  }

  const isHome = event.team === 'home';

  return (
    <View style={[styles.container, isHome ? styles.homeAlign : styles.awayAlign]}>
      {isHome ? (
        <>
          <Text style={[styles.minute, { color: colors.textSecondary }]}>{event.minute}'</Text>
          <EventIcon type={event.type} />
          <View style={styles.textCol}>
            <Text style={[styles.playerName, { color: colors.text }]}>{event.playerName}</Text>
            {event.secondaryPlayerName ? (
              <Text style={[styles.secondary, { color: colors.textSecondary }]}>{event.secondaryPlayerName}</Text>
            ) : null}
          </View>
        </>
      ) : (
        <>
          <View style={[styles.textCol, styles.awayText]}>
            <Text style={[styles.playerName, { color: colors.text }]}>{event.playerName}</Text>
            {event.secondaryPlayerName ? (
              <Text style={[styles.secondary, { color: colors.textSecondary }]}>{event.secondaryPlayerName}</Text>
            ) : null}
          </View>
          <EventIcon type={event.type} />
          <Text style={[styles.minute, { color: colors.textSecondary }]}>{event.minute}'</Text>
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
    width: 30,
    textAlign: 'center',
  },
  textCol: {
    flexShrink: 1,
  },
  awayText: {
    alignItems: 'flex-end',
  },
  playerName: {
    ...typography.bodySmall,
    fontFamily: fontFamily.bodySemiBold,
    fontWeight: '600',
  },
  secondary: {
    ...typography.caption,
    fontSize: 11,
  },
  cardIcon: {
    width: 12,
    height: 16,
    borderRadius: spacing.xs / 2,
  },
  iconPlaceholder: {
    width: 16,
    height: 16,
  },
});

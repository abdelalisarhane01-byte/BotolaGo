import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { RatingBadge } from '../common/RatingBadge';
import { JerseyImage } from '../JerseyImage';
import { TEAM_JERSEYS } from '../../data/teamJerseys';
import type { FantasyPlayer } from '../../data/mockFantasyData';

interface Props {
  player?: FantasyPlayer;
  onPress?: () => void;
}

export function PlayerSlot({ player, onPress }: Props) {
  const { colors } = useAppTheme();

  if (!player) {
    return (
      <Pressable onPress={onPress} style={styles.emptySlot} accessibilityLabel="Add player" accessibilityRole="button">
        <View style={[styles.emptyJersey, { borderColor: colors.primaryAccent }]}>
          <Ionicons name="add" size={20} color={colors.primaryAccent} />
        </View>
        <View style={styles.emptyNameBadge}>
          <Text style={[styles.emptyText, { color: colors.primaryAccent }]}>Add</Text>
        </View>
      </Pressable>
    );
  }

  const teamId = Number(player.team.id);
  const jerseyUrl = TEAM_JERSEYS[teamId];

  return (
    <Pressable onPress={onPress} style={styles.slot} accessibilityLabel={player.lastName} accessibilityRole="button">
      <JerseyImage
        jerseyUrl={jerseyUrl}
        teamName={player.team.shortName || player.team.name}
        teamColor={player.team.color}
        size={48}
      />
      <View style={styles.nameBadge}>
        <Text style={[styles.nameText, { color: colors.text }]} numberOfLines={1}>{player.lastName}</Text>
      </View>
      <View style={[styles.priceBadge, { backgroundColor: colors.primaryDark }]}>
        <Text style={[styles.priceText, { color: colors.textWhite }]}>{player.price.toFixed(1)}</Text>
      </View>
    </Pressable>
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
    borderRadius: borderRadius.full,
    borderWidth: 2,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  nameBadge: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: spacing.xs,
    marginBottom: 1,
    marginTop: spacing.xs,
  },
  nameText: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 9,
    fontWeight: '600' as const,
  },
  emptyNameBadge: {
    backgroundColor: 'rgba(255,255,255,0.5)',
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: spacing.xs,
    marginBottom: 1,
  },
  emptyText: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 9,
    fontWeight: '600' as const,
  },
  priceBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: spacing.xs,
  },
  priceText: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 9,
    fontWeight: '600' as const,
  },
});

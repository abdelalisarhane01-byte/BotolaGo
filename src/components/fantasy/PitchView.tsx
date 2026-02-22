import React from 'react';
import { View, StyleSheet } from 'react-native';
import { PlayerSlot } from './PlayerSlot';
import { spacing } from '../../core/theme';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';

interface Props {
  goalkeepers: (FantasyPlayer | undefined)[];
  defenders: (FantasyPlayer | undefined)[];
  midfielders: (FantasyPlayer | undefined)[];
  forwards: (FantasyPlayer | undefined)[];
  onPlayerPress?: (player: FantasyPlayer) => void;
  onEmptySlotPress?: (position: FantasyPosition) => void;
}

function PitchRow({
  players,
  position,
  onPlayerPress,
  onEmptySlotPress,
}: {
  players: (FantasyPlayer | undefined)[];
  position: FantasyPosition;
  onPlayerPress?: (p: FantasyPlayer) => void;
  onEmptySlotPress?: (pos: FantasyPosition) => void;
}) {
  return (
    <View style={styles.row}>
      {players.map((p, i) => (
        <PlayerSlot
          key={p?.id ?? `empty-${position}-${i}`}
          player={p}
          onPress={() => (p ? onPlayerPress?.(p) : onEmptySlotPress?.(position))}
        />
      ))}
    </View>
  );
}

export function PitchView({ goalkeepers, defenders, midfielders, forwards, onPlayerPress, onEmptySlotPress }: Props) {
  return (
    <View style={styles.pitch}>
      {/* Goal area (top) */}
      <View style={styles.goalLine} />

      {/* Formation rows */}
      <PitchRow players={forwards} position="FWD" onPlayerPress={onPlayerPress} onEmptySlotPress={onEmptySlotPress} />
      <PitchRow players={midfielders} position="MID" onPlayerPress={onPlayerPress} onEmptySlotPress={onEmptySlotPress} />
      <PitchRow players={defenders} position="DEF" onPlayerPress={onPlayerPress} onEmptySlotPress={onEmptySlotPress} />
      <PitchRow players={goalkeepers} position="GKP" onPlayerPress={onPlayerPress} onEmptySlotPress={onEmptySlotPress} />

      {/* Center circle decoration */}
      <View style={styles.centerCircle} />
      <View style={styles.halfwayLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  pitch: {
    backgroundColor: '#2E8B57',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    position: 'relative',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  goalLine: {
    position: 'absolute',
    top: 0,
    left: '30%',
    width: '40%',
    height: 20,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  centerCircle: {
    position: 'absolute',
    top: '46%',
    left: '50%',
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
    marginLeft: -30,
    marginTop: -30,
  },
  halfwayLine: {
    position: 'absolute',
    top: '49%',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
});

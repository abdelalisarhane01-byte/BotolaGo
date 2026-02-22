import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { typography } from '../../core/theme';
import type { FDREntry } from '../../data/mockFantasyData';

interface Props {
  entry: FDREntry;
}

const DIFF_COLORS: Record<number, string> = {
  1: '#00C853',   // very easy — green
  2: '#66BB6A',   // easy — light green
  3: '#9E9E9E',   // medium — gray
  4: '#EF5350',   // hard — red
  5: '#B71C1C',   // very hard — dark red
};

export function DifficultyCell({ entry }: Props) {
  const bg = DIFF_COLORS[entry.difficulty] || '#9E9E9E';
  return (
    <View style={[styles.cell, { backgroundColor: bg }]}>
      <Text style={styles.opponent}>{entry.opponent}</Text>
      <Text style={styles.venue}>{entry.home ? 'H' : 'A'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    width: 52,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.3)',
  },
  opponent: {
    ...typography.labelSmall,
    color: '#FFFFFF',
    fontSize: 10,
    textTransform: 'none',
  },
  venue: {
    ...typography.labelSmall,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 8,
    textTransform: 'none',
  },
});

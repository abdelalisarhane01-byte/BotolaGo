import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { typography, fontFamily } from '../../core/theme';
import type { FDREntry } from '../../data/mockFantasyData';

interface Props {
  entry: FDREntry;
}

const DIFF_COLORS: Record<number, string> = {
  1: '#10B981',   // very easy — green
  2: '#34D399',   // easy — light green
  3: '#9CA3AF',   // medium — gray
  4: '#EF4444',   // hard — red
  5: '#B91C1C',   // very hard — dark red
};

export function DifficultyCell({ entry }: Props) {
  const bg = DIFF_COLORS[entry.difficulty] || '#9CA3AF';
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
    ...typography.overline,
    fontFamily: fontFamily.bodySemiBold,
    color: '#FFFFFF',
  },
  venue: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 8,
    fontWeight: '600' as const,
    color: 'rgba(255,255,255,0.7)',
  },
});

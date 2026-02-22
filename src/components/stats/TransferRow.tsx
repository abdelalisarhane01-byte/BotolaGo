import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { Transfer } from '../../data/mockStatsData';

interface Props {
  transfer: Transfer;
}

const TYPE_COLORS: Record<string, string> = {
  In: '#00C853',
  Out: '#D32F2F',
  'Loan In': '#2196F3',
  'Loan Out': '#FF9800',
  'Loan Recall': '#9C27B0',
  'Free Agent': '#607D8B',
};

function typeIcon(type: string): string {
  if (type.includes('In') || type === 'Loan Recall') return 'arrow-down-circle';
  if (type.includes('Out')) return 'arrow-up-circle';
  return 'swap-horizontal';
}

export function TransferRow({ transfer }: Props) {
  const color = TYPE_COLORS[transfer.type] || colors.textPrimary;
  return (
    <View style={styles.row}>
      <Ionicons name={typeIcon(transfer.type) as any} size={20} color={color} />
      <View style={styles.info}>
        <Text style={styles.name}>{transfer.playerName}</Text>
        <Text style={styles.detail}>
          {transfer.fromTeam ? transfer.fromTeam.shortName : '—'}{' → '}
          {transfer.toTeam ? transfer.toTeam.shortName : '—'}
        </Text>
      </View>
      <View style={[styles.typeBadge, { backgroundColor: color + '18' }]}>
        <Text style={[styles.typeText, { color }]}>{transfer.type}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: spacing.sm,
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 14,
  },
  detail: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    opacity: 0.5,
    fontSize: 12,
  },
  typeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  typeText: {
    ...typography.labelSmall,
    fontSize: 11,
    textTransform: 'none',
  },
});

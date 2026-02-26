import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { Transfer } from '../../data/mockStatsData';

interface Props {
  transfer: Transfer;
}

const TYPE_COLORS: Record<string, string> = {
  In: '#10B981',
  Out: '#EF4444',
  'Loan In': '#3B82F6',
  'Loan Out': '#F59E0B',
  'Loan Recall': '#8B5CF6',
  'Free Agent': '#6B7280',
};

function typeIcon(type: string): string {
  if (type.includes('In') || type === 'Loan Recall') return 'arrow-down-circle';
  if (type.includes('Out')) return 'arrow-up-circle';
  return 'swap-horizontal';
}

export function TransferRow({ transfer }: Props) {
  const { colors } = useAppTheme();
  const color = TYPE_COLORS[transfer.type] || colors.text;
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
      <Ionicons name={typeIcon(transfer.type) as any} size={20} color={color} />
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]}>{transfer.playerName}</Text>
        <Text style={[styles.detail, { color: colors.textSecondary }]}>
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
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  info: {
    flex: 1,
  },
  name: {
    ...typography.label,
    fontSize: 14,
  },
  detail: {
    ...typography.bodySmall,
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

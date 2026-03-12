import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography } from '../../core/theme';

interface Props {
  label: string;
  value: string | number;
  valueColor?: string;
  icon?: string;
}

export function StatRow({ label, value, valueColor, icon }: Props) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.row}>
      <View style={styles.labelWrap}>
        {icon && (
          <Ionicons name={icon as any} size={16} color={colors.textSecondary} style={styles.icon} />
        )}
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.value, { color: valueColor || colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: spacing.sm,
  },
  label: {
    ...typography.bodySmall,
  },
  value: {
    ...typography.label,
  },
});

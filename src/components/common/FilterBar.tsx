import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing } from '../../core/theme';

export interface FilterOption<T extends string = string> {
  key: T;
  label: string;
}

export interface FilterBarProps<T extends string = string> {
  label: string;
  options: FilterOption<T>[];
  value: T;
  onValueChange: (key: T) => void;
  style?: ViewStyle;
}

export function FilterBar<T extends string = string>({
  label,
  options,
  value,
  onValueChange,
  style,
}: FilterBarProps<T>) {
  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.options}>
        {options.map((opt) => {
          const isActive = value === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.option, isActive && styles.optionActive]}
              onPress={() => onValueChange(opt.key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.optionText, isActive && styles.optionTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export interface FilterBarRowProps {
  children: React.ReactNode;
  onReset?: () => void;
  style?: ViewStyle;
}

export function FilterBarRow({ children, onReset, style }: FilterBarRowProps) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.rowContent}>{children}</View>
      {onReset && (
        <TouchableOpacity onPress={onReset} style={styles.resetBtn}>
          <Ionicons name="refresh-outline" size={20} color={colors.primaryAccent} />
          <Text style={styles.resetText}>Reset</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.sm,
  },
  label: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.surfaceLight,
  },
  optionActive: {
    backgroundColor: colors.primaryAccent,
  },
  optionText: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    textTransform: 'none',
  },
  optionTextActive: {
    color: colors.textWhite,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowContent: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  resetText: {
    ...typography.labelSmall,
    color: colors.primaryAccent,
    textTransform: 'none',
  },
});

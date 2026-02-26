import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing } from '../../core/theme';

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
  const { colors } = useAppTheme();

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={styles.options}>
        {options.map((opt) => {
          const isActive = value === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.option, { backgroundColor: isActive ? colors.primaryAccent : colors.background }]}
              onPress={() => onValueChange(opt.key)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
            >
              <Text style={[styles.optionText, { color: isActive ? colors.textWhite : colors.text }]}>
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
  const { colors } = useAppTheme();

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={styles.rowContent}>{children}</View>
      {onReset && (
        <TouchableOpacity
          onPress={onReset}
          style={styles.resetBtn}
          activeOpacity={0.7}
          accessibilityLabel="Reset filters"
          accessibilityRole="button"
        >
          <Ionicons name="refresh-outline" size={20} color={colors.primaryAccent} />
          <Text style={[styles.resetText, { color: colors.primaryAccent }]}>Reset</Text>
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
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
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
  },
  optionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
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
    minWidth: 44,
    minHeight: 44,
  },
  resetText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

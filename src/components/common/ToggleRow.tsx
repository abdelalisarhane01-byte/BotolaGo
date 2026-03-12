import React from 'react';
import { View, Text, StyleSheet, Switch, ViewStyle } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography } from '../../core/theme';

export interface ToggleRowProps {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  subtitle?: string;
  disabled?: boolean;
  style?: ViewStyle;
}

export function ToggleRow({
  label,
  value,
  onValueChange,
  subtitle,
  disabled = false,
  style,
}: ToggleRowProps) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }, style]}>
      <View style={styles.textWrap}>
        <Text style={[styles.label, { color: colors.text }, disabled && styles.labelDisabled]}>{label}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }, disabled && styles.labelDisabled]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{
          false: colors.border,
          true: colors.primaryAccent,
        }}
        thumbColor="#FFFFFF"
        accessibilityLabel={label}
        accessibilityRole="switch"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  textWrap: {
    flex: 1,
    marginRight: spacing.md,
  },
  label: {
    ...typography.body,
    fontWeight: '500',
  },
  subtitle: {
    ...typography.bodySmall,
    marginTop: 2,
  },
  labelDisabled: {
    opacity: 0.5,
  },
});

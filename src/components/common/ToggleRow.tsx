import React from 'react';
import { View, Text, StyleSheet, Switch, ViewStyle } from 'react-native';
import { colors, typography, spacing } from '../../core/theme';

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
  return (
    <View style={[styles.container, style]}>
      <View style={styles.textWrap}>
        <Text style={[styles.label, disabled && styles.labelDisabled]}>{label}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, disabled && styles.labelDisabled]}>{subtitle}</Text>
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
        thumbColor={colors.surfaceWhite}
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
    backgroundColor: colors.surfaceWhite,
    minHeight: 56,
  },
  textWrap: {
    flex: 1,
    marginRight: spacing.md,
  },
  label: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    marginTop: 2,
    opacity: 0.8,
  },
  labelDisabled: {
    opacity: 0.5,
  },
});

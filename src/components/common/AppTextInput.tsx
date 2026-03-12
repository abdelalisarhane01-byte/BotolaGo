import React from 'react';
import {
  TextInput,
  StyleSheet,
  TextInputProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, fontFamily, typography } from '../../core/theme';

export interface AppTextInputProps extends TextInputProps {
  /** Optional override for container style */
  containerStyle?: StyleProp<ViewStyle>;
}

export function AppTextInput({
  style,
  containerStyle,
  placeholderTextColor,
  ...props
}: AppTextInputProps) {
  const { colors } = useAppTheme();

  return (
    <TextInput
      style={[
        styles.input,
        {
          borderColor: colors.border,
          color: colors.text,
          backgroundColor: colors.surface,
          fontFamily: fontFamily.bodyRegular,
        },
        style,
      ]}
      placeholderTextColor={placeholderTextColor ?? colors.textSecondary}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    minHeight: 48,
  },
});

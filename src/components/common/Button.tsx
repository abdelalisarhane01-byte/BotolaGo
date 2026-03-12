import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, fontFamily } from '../../core/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'white' | 'outline';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  fullWidth = true,
  style,
  textStyle,
}: ButtonProps) {
  const { colors } = useAppTheme();

  const variantStyles = {
    primary: {
      container: { backgroundColor: colors.primaryAccent },
      text: { color: colors.textWhite },
    },
    secondary: {
      container: { backgroundColor: colors.primaryDark },
      text: { color: colors.textWhite },
    },
    white: {
      container: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
      text: { color: colors.text },
    },
    outline: {
      container: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.primaryAccent },
      text: { color: colors.primaryAccent },
    },
  };

  const { container: variantContainer, text: variantText } = variantStyles[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.container,
        variantContainer,
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'white' || variant === 'outline' ? colors.primaryAccent : colors.textWhite}
        />
      ) : (
        <Text style={[styles.text, variantText, textStyle]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 16,
    fontWeight: '600',
  },
});

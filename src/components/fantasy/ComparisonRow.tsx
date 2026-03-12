import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, typography } from '../../core/theme';

interface Props {
  label: string;
  leftValue: string | number;
  rightValue: string | number;
}

export function ComparisonRow({ label, leftValue, rightValue }: Props) {
  const { colors } = useAppTheme();

  const leftNum = typeof leftValue === 'number' ? leftValue : parseFloat(leftValue);
  const rightNum = typeof rightValue === 'number' ? rightValue : parseFloat(rightValue);
  const canCompare = !isNaN(leftNum) && !isNaN(rightNum);

  let leftColor = colors.text;
  let rightColor = colors.text;

  if (canCompare && leftNum !== rightNum) {
    leftColor = leftNum > rightNum ? colors.success : colors.textSecondary;
    rightColor = rightNum > leftNum ? colors.success : colors.textSecondary;
  }

  return (
    <View style={styles.row}>
      <Text style={[styles.value, styles.leftValue, { color: leftColor }]}>
        {leftValue}
      </Text>
      <Text style={[styles.label, { color: colors.textSecondary }]}>
        {label}
      </Text>
      <Text style={[styles.value, styles.rightValue, { color: rightColor }]}>
        {rightValue}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  value: {
    flex: 1,
    ...typography.label,
  },
  leftValue: {
    textAlign: 'left',
  },
  rightValue: {
    textAlign: 'right',
  },
  label: {
    flex: 1,
    textAlign: 'center',
    ...typography.caption,
  },
});

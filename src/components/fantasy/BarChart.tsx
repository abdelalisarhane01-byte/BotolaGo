import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography } from '../../core/theme';

interface BarData {
  label: string;
  value: number;
  color?: string;
}

interface Props {
  data: BarData[];
  height?: number;
  barColor?: string;
  showLabels?: boolean;
}

export function BarChart({ data, height = 150, barColor, showLabels = true }: Props) {
  const { colors } = useAppTheme();
  const maxValue = Math.max(...data.map((d) => d.value), 1);
  const defaultBarColor = barColor || colors.primary;
  const barGap = spacing.xs;

  return (
    <View style={[styles.container, { height }]}>
      {/* Max value dashed line */}
      <View style={[styles.maxLine, { borderBottomColor: colors.borderLight }]}>
        <Text style={[styles.maxLabel, { color: colors.textSecondary }]}>{maxValue}</Text>
      </View>

      {/* Bars area */}
      <View style={styles.barsArea}>
        {data.map((item, index) => {
          const barHeight = (item.value / maxValue) * (height - 30);
          const color = item.color || defaultBarColor;

          return (
            <View key={index} style={[styles.barCol, { gap: barGap }]}>
              <View style={styles.barWrapper}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(barHeight, 2),
                      backgroundColor: color,
                      borderRadius: borderRadius.sm / 2,
                    },
                  ]}
                />
              </View>
              {showLabels && (
                <Text style={[styles.barLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.label}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  maxLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  maxLabel: {
    ...typography.caption,
    marginRight: spacing.xs,
    marginTop: -spacing.xs,
  },
  barsArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: spacing.md,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
  },
  barWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  bar: {
    width: '60%',
    minWidth: 8,
    maxWidth: 28,
  },
  barLabel: {
    ...typography.overline,
    textTransform: 'none',
    letterSpacing: 0,
    textAlign: 'center',
  },
});

import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, type ViewStyle } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { borderRadius, spacing } from '../../core/theme';

interface Props {
  width: number | string;
  height: number;
  radius?: number;
  style?: ViewStyle;
}

export function SkeletonLoader({ width, height, radius = borderRadius.sm, style }: Props) {
  const { colors } = useAppTheme();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        { backgroundColor: colors.border, width: width as any, height, borderRadius: radius, opacity },
        style,
      ]}
    />
  );
}

/** Pre-built skeleton for a card row (avatar + two text lines) */
export function SkeletonRow() {
  return (
    <View style={styles.row}>
      <SkeletonLoader width={40} height={40} radius={20} />
      <View style={styles.rowLines}>
        <SkeletonLoader width="70%" height={14} />
        <SkeletonLoader width="40%" height={10} />
      </View>
    </View>
  );
}

/** Pre-built skeleton for a card */
export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <SkeletonLoader width="100%" height={120} radius={borderRadius.md} />
      <View style={styles.cardLines}>
        <SkeletonLoader width="80%" height={14} />
        <SkeletonLoader width="50%" height={10} />
      </View>
    </View>
  );
}

/** Pre-built skeleton for standings rows */
export function SkeletonStandingsRow() {
  return (
    <View style={styles.standingsRow}>
      <SkeletonLoader width={24} height={14} />
      <SkeletonLoader width={24} height={24} radius={12} />
      <SkeletonLoader width="40%" height={14} />
      <SkeletonLoader width={28} height={14} />
      <SkeletonLoader width={28} height={14} />
    </View>
  );
}

/** Pre-built skeleton for fixture rows */
export function SkeletonFixtureRow() {
  return (
    <View style={styles.fixtureRow}>
      <SkeletonLoader width="30%" height={14} />
      <SkeletonLoader width={28} height={28} radius={14} />
      <SkeletonLoader width={50} height={18} radius={8} />
      <SkeletonLoader width={28} height={28} radius={14} />
      <SkeletonLoader width="30%" height={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    gap: spacing.smd,
  },
  rowLines: {
    flex: 1,
    gap: spacing.sm,
  },
  card: {
    gap: spacing.smd,
    paddingBottom: spacing.smd,
  },
  cardLines: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  standingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    gap: spacing.smd,
  },
  fixtureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
});

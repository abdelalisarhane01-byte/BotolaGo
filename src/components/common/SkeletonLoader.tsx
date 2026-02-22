import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, type ViewStyle } from 'react-native';
import { colors, borderRadius } from '../../core/theme';

interface Props {
  width: number | string;
  height: number;
  radius?: number;
  style?: ViewStyle;
}

export function SkeletonLoader({ width, height, radius = borderRadius.sm, style }: Props) {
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
        styles.skeleton,
        { width: width as any, height, borderRadius: radius, opacity },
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

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  rowLines: {
    flex: 1,
    gap: 8,
  },
  card: {
    gap: 10,
    paddingBottom: 12,
  },
  cardLines: {
    gap: 8,
    paddingHorizontal: 4,
  },
});

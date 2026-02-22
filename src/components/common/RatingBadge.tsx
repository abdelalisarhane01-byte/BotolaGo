import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { typography } from '../../core/theme';
import { getRatingTier } from '../../services/ratingService';

interface Props {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
}

export function RatingBadge({ rating, size = 'md' }: Props) {
  const tier = getRatingTier(rating);
  const sizeStyle = SIZE_STYLES[size];

  return (
    <View style={[styles.badge, { backgroundColor: tier.color }, sizeStyle.badge]}>
      <Text style={[styles.text, sizeStyle.text]}>{rating}</Text>
    </View>
  );
}

const SIZE_STYLES = {
  sm: {
    badge: { width: 24, height: 18, borderRadius: 4 },
    text: { fontSize: 9 },
  },
  md: {
    badge: { width: 32, height: 22, borderRadius: 5 },
    text: { fontSize: 11 },
  },
  lg: {
    badge: { width: 42, height: 28, borderRadius: 6 },
    text: { fontSize: 14 },
  },
} as const;

const styles = StyleSheet.create({
  badge: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    ...typography.label,
    color: '#FFFFFF',
  },
});

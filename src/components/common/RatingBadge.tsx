import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { getRatingTier } from '../../services/ratingService';
import { fontFamily, borderRadius } from '../../core/theme';

interface Props {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
}

export function RatingBadge({ rating, size = 'md' }: Props) {
  const { colors } = useAppTheme();
  const sizeStyle = SIZE_STYLES[size];

  if (!rating || rating <= 0) {
    return (
      <View style={[styles.badge, { backgroundColor: colors.textSecondary }, sizeStyle.badge]}>
        <Text style={[styles.text, sizeStyle.text]}>-</Text>
      </View>
    );
  }

  const tier = getRatingTier(rating);

  return (
    <View style={[styles.badge, { backgroundColor: tier.color }, sizeStyle.badge]}>
      <Text style={[styles.text, sizeStyle.text]}>{rating}</Text>
    </View>
  );
}

const SIZE_STYLES = {
  sm: {
    badge: { width: 24, height: 18, borderRadius: 4 },
    text: { fontSize: 10, fontFamily: fontFamily.bodyBold },
  },
  md: {
    badge: { width: 32, height: 22, borderRadius: 6 },
    text: { fontSize: 12, fontFamily: fontFamily.bodyBold },
  },
  lg: {
    badge: { width: 42, height: 28, borderRadius: borderRadius.sm },
    text: { fontSize: 14, fontFamily: fontFamily.bodyBold },
  },
} as const;

const styles = StyleSheet.create({
  badge: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

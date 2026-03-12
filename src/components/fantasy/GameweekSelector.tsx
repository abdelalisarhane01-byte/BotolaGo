import React, { useRef, useEffect } from 'react';
import { ScrollView, Pressable, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography } from '../../core/theme';

interface Props {
  currentGw: number;
  maxGw: number;
  selectedGw: number;
  onSelect: (gw: number) => void;
}

const PILL_WIDTH = 48;
const PILL_GAP = spacing.sm;

export function GameweekSelector({ currentGw, maxGw, selectedGw, onSelect }: Props) {
  const { colors, isDark } = useAppTheme();
  const scrollRef = useRef<ScrollView>(null);

  // Auto-scroll to selected GW on mount
  useEffect(() => {
    const offset = Math.max(0, (selectedGw - 1) * (PILL_WIDTH + PILL_GAP) - PILL_WIDTH);
    scrollRef.current?.scrollTo({ x: offset, animated: false });
  }, []);

  const gws = Array.from({ length: maxGw }, (_, i) => i + 1);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {gws.map((gw) => {
        const isSelected = gw === selectedGw;
        const isCurrent = gw === currentGw;

        return (
          <Pressable
            key={gw}
            style={[
              styles.pill,
              isSelected
                ? { backgroundColor: isDark ? colors.textWhite : colors.text }
                : { backgroundColor: colors.background },
              isCurrent && !isSelected && { borderWidth: 1, borderColor: colors.primary },
            ]}
            onPress={() => onSelect(gw)}
            accessibilityLabel={`Gameweek ${gw}${isCurrent ? ', current' : ''}${isSelected ? ', selected' : ''}`}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.pillText,
                isSelected
                  ? { color: isDark ? colors.text : colors.textWhite, fontWeight: '700' }
                  : isCurrent
                    ? { color: colors.primary }
                    : { color: colors.textSecondary },
              ]}
            >
              {gw}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.md,
    gap: PILL_GAP,
    alignItems: 'center',
  },
  pill: {
    width: PILL_WIDTH,
    height: 32,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    ...typography.labelSmall,
    textTransform: 'none',
  },
});

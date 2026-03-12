import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { typography } from '../../core/theme';

interface Props {
  teamColor: string;
  teamSecondaryColor?: string;
  number?: number;
  size?: number;
}

/**
 * A simplified football jersey / T-shirt silhouette built with Views.
 * Since react-native-svg is not installed, we construct the shape using
 * nested Views: collar, shoulders / sleeves, and body.
 */
export function PlayerJersey({
  teamColor,
  teamSecondaryColor,
  number,
  size = 40,
}: Props) {
  const { colors } = useAppTheme();
  // Derive a darker shade for collar & sleeves when no secondary color given
  const secondaryColor = teamSecondaryColor || darkenHex(teamColor, 0.3);

  const bodyWidth = size;
  const bodyHeight = size * 0.72;
  const sleeveWidth = size * 0.28;
  const sleeveHeight = size * 0.32;
  const collarWidth = size * 0.3;
  const collarHeight = size * 0.12;
  const numberFontSize = size * 0.32;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Collar */}
      <View
        style={[
          styles.collar,
          {
            width: collarWidth,
            height: collarHeight,
            backgroundColor: secondaryColor,
            borderTopLeftRadius: collarWidth * 0.3,
            borderTopRightRadius: collarWidth * 0.3,
          },
        ]}
      />

      {/* Body + Sleeves row */}
      <View style={styles.torsoRow}>
        {/* Left sleeve */}
        <View
          style={[
            styles.sleeve,
            {
              width: sleeveWidth,
              height: sleeveHeight,
              backgroundColor: secondaryColor,
              borderBottomLeftRadius: sleeveWidth * 0.35,
              borderTopLeftRadius: sleeveWidth * 0.15,
            },
          ]}
        />

        {/* Body */}
        <View
          style={[
            styles.body,
            {
              width: bodyWidth,
              height: bodyHeight,
              backgroundColor: teamColor,
              borderBottomLeftRadius: bodyWidth * 0.08,
              borderBottomRightRadius: bodyWidth * 0.08,
            },
          ]}
        >
          {number !== undefined && (
            <Text
              style={[
                styles.number,
                { fontSize: numberFontSize, lineHeight: numberFontSize * 1.2, color: colors.textWhite },
              ]}
              numberOfLines={1}
            >
              {number}
            </Text>
          )}
        </View>

        {/* Right sleeve */}
        <View
          style={[
            styles.sleeve,
            {
              width: sleeveWidth,
              height: sleeveHeight,
              backgroundColor: secondaryColor,
              borderBottomRightRadius: sleeveWidth * 0.35,
              borderTopRightRadius: sleeveWidth * 0.15,
            },
          ]}
        />
      </View>
    </View>
  );
}

/**
 * Darken a hex colour by a given amount (0-1).
 */
function darkenHex(hex: string, amount: number): string {
  const sanitised = hex.replace('#', '');
  const num = parseInt(sanitised, 16);
  const r = Math.max(0, ((num >> 16) & 0xff) * (1 - amount));
  const g = Math.max(0, ((num >> 8) & 0xff) * (1 - amount));
  const b = Math.max(0, (num & 0xff) * (1 - amount));
  return `#${((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b))
    .toString(16)
    .slice(1)}`;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  collar: {
    alignSelf: 'center',
    zIndex: 1,
  },
  torsoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: -1, // overlap collar slightly
  },
  sleeve: {
    marginTop: 0,
  },
  body: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  number: {
    ...typography.label,
    textAlign: 'center',
  },
});

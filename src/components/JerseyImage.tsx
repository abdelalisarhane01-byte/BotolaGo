import React, { useState } from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { fontFamily } from '../core/theme';

interface JerseyImageProps {
  jerseyUrl?: string;
  teamName: string;
  teamColor?: string;
  size?: number;
}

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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.[0] ?? '').toUpperCase();
}

/**
 * Shirt-shaped component that displays either a team logo or initials
 * inside a coloured jersey silhouette (trapezoid: wider at shoulders,
 * narrower at waist).
 */
export function JerseyImage({
  jerseyUrl,
  teamName,
  teamColor = '#666',
  size = 48,
}: JerseyImageProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const secondaryColor = darkenHex(teamColor, 0.3);

  // Shirt proportions — trapezoid body (wider top, narrower bottom)
  const shoulderWidth = size * 0.78;
  const waistWidth = size * 0.62;
  const bodyHeight = size * 0.58;
  const sleeveWidth = size * 0.18;
  const sleeveHeight = size * 0.28;
  const collarWidth = size * 0.26;
  const collarHeight = size * 0.09;
  const logoSize = size * 0.38;
  const fontSize = size * 0.22;

  // Waist inset on each side to create the trapezoid taper
  const inset = (shoulderWidth - waistWidth) / 2;

  const showLogo = jerseyUrl && !logoFailed;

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
            borderTopLeftRadius: collarWidth * 0.35,
            borderTopRightRadius: collarWidth * 0.35,
          },
        ]}
      />

      {/* Torso row: left sleeve + body + right sleeve */}
      <View style={styles.torsoRow}>
        {/* Left sleeve */}
        <View
          style={{
            width: sleeveWidth,
            height: sleeveHeight,
            backgroundColor: secondaryColor,
            borderBottomLeftRadius: sleeveWidth * 0.4,
            borderTopLeftRadius: sleeveWidth * 0.15,
          }}
        />

        {/* Body — trapezoid via two stacked Views */}
        <View style={{ width: shoulderWidth, height: bodyHeight }}>
          {/* Upper body (shoulders) */}
          <View
            style={{
              width: shoulderWidth,
              height: bodyHeight * 0.45,
              backgroundColor: teamColor,
            }}
          />
          {/* Lower body (waist taper) */}
          <View
            style={{
              width: shoulderWidth,
              height: bodyHeight * 0.55,
              backgroundColor: teamColor,
              borderBottomLeftRadius: shoulderWidth * 0.06,
              borderBottomRightRadius: shoulderWidth * 0.06,
              paddingLeft: inset,
              paddingRight: inset,
            }}
          />

          {/* Centered content — logo or initials */}
          <View style={styles.bodyContent}>
            {showLogo ? (
              <Image
                source={{ uri: jerseyUrl, cache: 'force-cache' }}
                style={{
                  width: logoSize,
                  height: logoSize,
                  opacity: 0.9,
                }}
                resizeMode="contain"
                onError={() => setLogoFailed(true)}
                accessibilityLabel={`${teamName} logo`}
              />
            ) : (
              <Text style={[styles.initials, { fontSize }]} numberOfLines={1}>
                {getInitials(teamName)}
              </Text>
            )}
          </View>
        </View>

        {/* Right sleeve */}
        <View
          style={{
            width: sleeveWidth,
            height: sleeveHeight,
            backgroundColor: secondaryColor,
            borderBottomRightRadius: sleeveWidth * 0.4,
            borderTopRightRadius: sleeveWidth * 0.15,
          }}
        />
      </View>
    </View>
  );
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
    marginTop: -1,
  },
  bodyContent: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontFamily: fontFamily.bodyBold,
    fontWeight: '700',
    textAlign: 'center',
  },
});

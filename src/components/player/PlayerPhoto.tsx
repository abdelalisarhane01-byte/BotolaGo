import React from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { colors, typography } from '../../core/theme';

interface Props {
  imageUrl?: string;
  playerName: string;
  size?: number;
  teamColor?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (parts[0]?.[0] ?? '').toUpperCase();
}

export function PlayerPhoto({ imageUrl, playerName, size = 48, teamColor }: Props) {
  const radius = size / 2;
  const fontSize = size * 0.36;

  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius: radius,
          },
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: teamColor || colors.border,
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize }]}>
        {getInitials(playerName)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: colors.surfaceLight,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    ...typography.label,
    color: colors.textWhite,
  },
});

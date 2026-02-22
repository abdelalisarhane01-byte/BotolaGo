import React from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { colors } from '../../core/theme';
import type { Team } from '../../data/teams';

export interface TeamLogoProps {
  team: Team;
  size?: number;
}

export function TeamLogo({ team, size = 48 }: TeamLogoProps) {
  if (team.logoUrl) {
    return (
      <Image
        source={{ uri: team.logoUrl }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="contain"
        defaultSource={undefined}
      />
    );
  }

  // Styled text fallback with team colors — never a grey shield
  const bgColor = team.color || '#003399';
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bgColor }]}>
      <Text style={[styles.initials, { fontSize: size * 0.32 }]} numberOfLines={1}>
        {team.initials || team.shortName?.slice(0, 3) || '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.textWhite,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

import React from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { fontFamily } from '../../core/theme';
import type { Team } from '../../data/teams';

export interface TeamLogoProps {
  team: Team;
  size?: number;
}

export function TeamLogo({ team, size = 48 }: TeamLogoProps) {
  const { colors } = useAppTheme();

  if (team.logoUrl) {
    return (
      <Image
        source={{ uri: team.logoUrl, cache: 'force-cache' }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="contain"
        accessibilityLabel={`${team.shortName || team.name} team logo`}
      />
    );
  }

  const bgColor = team.color || colors.primaryAccent;
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bgColor }]}>
      <Text style={[styles.initials, { fontSize: size * 0.32, color: colors.textWhite }]} numberOfLines={1}>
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
    fontFamily: fontFamily.displayBold,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

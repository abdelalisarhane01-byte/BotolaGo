import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../../context/ThemeContext';
import { fontFamily } from '../../core/theme';
import type { Team } from '../../data/teams';

export interface TeamLogoPlaceholderProps {
  team: Team;
  size?: number;
}

export function TeamLogoPlaceholder({ team, size = 48 }: TeamLogoPlaceholderProps) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: team.color }]}>
      <Text style={[styles.initials, { fontSize: size * 0.36, color: colors.textWhite }]} numberOfLines={1}>
        {team.initials}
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
  },
});

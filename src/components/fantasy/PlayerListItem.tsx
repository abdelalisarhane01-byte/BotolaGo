import React, { type ReactNode } from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography } from '../../core/theme';

const ROW_HEIGHT = 56;

interface PlayerInfo {
  id: number;
  name: string;
  position: string;
  teamShortName: string;
  price: number;
  totalPoints: number;
  photoUrl?: string | null;
}

interface Props {
  player: PlayerInfo;
  onPress?: () => void;
  rightContent?: ReactNode;
}

export function PlayerListItem({ player, onPress, rightContent }: Props) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      style={[styles.row, { borderBottomColor: colors.borderLight }]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityLabel={`${player.name}, ${player.position}, ${player.totalPoints} pts`}
      accessibilityRole="button"
    >
      {/* Avatar */}
      <View style={styles.avatarWrap}>
        {player.photoUrl ? (
          <Image source={{ uri: player.photoUrl }} style={[styles.avatar, { borderColor: colors.border }]} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.borderLight, borderColor: colors.border }]}>
            <Ionicons name="shirt-outline" size={18} color={colors.textSecondary} />
          </View>
        )}
      </View>

      {/* Name + meta */}
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {player.name}
        </Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          {player.teamShortName} {'\u2022'} {player.position}
        </Text>
      </View>

      {/* Price */}
      <Text style={[styles.price, { color: colors.text }]}>
        {'\u20AC'}{player.price.toFixed(1)}m
      </Text>

      {/* Points */}
      <Text style={[styles.points, { color: colors.primary }]}>
        {player.totalPoints}
      </Text>

      {/* Optional right content */}
      {rightContent && <View style={styles.rightSlot}>{rightContent}</View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW_HEIGHT,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  avatarWrap: {
    marginRight: spacing.smd,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  name: {
    ...typography.label,
    fontWeight: '700',
  },
  meta: {
    ...typography.overline,
    marginTop: 1,
  },
  price: {
    width: 60,
    textAlign: 'center',
    ...typography.label,
  },
  points: {
    width: 40,
    textAlign: 'center',
    ...typography.label,
  },
  rightSlot: {
    marginLeft: spacing.sm,
  },
});

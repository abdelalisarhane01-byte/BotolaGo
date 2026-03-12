import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import type { Video } from '../../data/mockData';

interface Props {
  video: Video;
  onPress?: () => void;
}

export function VideoCard({ video, onPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      style={styles.container}
      accessibilityRole="button"
      accessibilityLabel={`Video: ${video.title}`}
    >
      <View style={[styles.thumbnail, { backgroundColor: video.thumbnailColor }]}>
        <View style={styles.playCircle}>
          <Ionicons name="play" size={20} color={colors.textWhite} />
        </View>
        <View style={styles.durationBadge}>
          <Text style={[styles.durationText, { color: colors.textWhite }]}>{video.duration}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={[styles.category, { color: colors.primaryAccent }]}>{video.category}</Text>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {video.title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    minHeight: 48,
  },
  thumbnail: {
    width: 130,
    height: 80,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingLeft: 2,
  },
  durationBadge: {
    position: 'absolute',
    bottom: spacing.xs,
    right: spacing.xs,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: borderRadius.sm,
  },
  durationText: {
    ...typography.overline,
    fontFamily: fontFamily.bodySemiBold,
  },
  body: {
    flex: 1,
    marginLeft: spacing.sm,
    justifyContent: 'center',
  },
  category: {
    ...typography.overline,
    fontFamily: fontFamily.bodySemiBold,
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.label,
  },
});

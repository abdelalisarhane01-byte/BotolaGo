import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { Video } from '../../data/mockData';

interface Props {
  video: Video;
  onPress?: () => void;
}

export function VideoCard({ video, onPress }: Props) {
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.container}>
      <View style={[styles.thumbnail, { backgroundColor: video.thumbnailColor }]}>
        <View style={styles.playCircle}>
          <Ionicons name="play" size={20} color={colors.textWhite} />
        </View>
        <View style={styles.durationBadge}>
          <Text style={styles.durationText}>{video.duration}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.category}>{video.category}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {video.title}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginBottom: spacing.md,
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
    borderRadius: 18,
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
    color: colors.textWhite,
    fontSize: 10,
    fontWeight: '600',
  },
  body: {
    flex: 1,
    marginLeft: spacing.sm,
    justifyContent: 'center',
  },
  category: {
    ...typography.labelSmall,
    color: colors.primaryAccent,
    fontSize: 10,
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.label,
    color: colors.textPrimary,
  },
});

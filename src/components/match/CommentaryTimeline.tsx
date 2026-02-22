import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { CommentaryEntry } from '../../data/mockMatchData';

interface Props {
  entries: CommentaryEntry[];
}

function EntryIcon({ type }: { type: CommentaryEntry['type'] }) {
  switch (type) {
    case 'goal':
      return <Ionicons name="football" size={16} color={colors.textWhite} />;
    case 'card':
      return <View style={styles.cardIconYellow} />;
    case 'substitution':
      return <Ionicons name="swap-horizontal" size={16} color={colors.primaryAccent} />;
    default:
      return <Ionicons name="chatbubble-outline" size={14} color={colors.textPrimary} />;
  }
}

function SpecialEntry({ entry }: { entry: CommentaryEntry }) {
  return (
    <LinearGradient
      colors={['#FF6B35', '#FF2882']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={styles.specialCard}
    >
      <Text style={styles.specialMinute}>{entry.minute}</Text>
      <Text style={styles.specialText}>{entry.text}</Text>
    </LinearGradient>
  );
}

function RegularEntry({ entry }: { entry: CommentaryEntry }) {
  const isGoal = entry.type === 'goal';

  return (
    <View style={[styles.regularRow, isGoal && styles.goalRow]}>
      <View style={styles.minuteCol}>
        <Text style={[styles.minute, isGoal && styles.goalMinute]}>{entry.minute}'</Text>
      </View>
      <View style={styles.iconCol}>
        <EntryIcon type={entry.type} />
      </View>
      <Text style={[styles.text, isGoal && styles.goalText]}>{entry.text}</Text>
    </View>
  );
}

export function CommentaryTimeline({ entries }: Props) {
  return (
    <View style={styles.container}>
      {entries.map((entry, i) => {
        const isSpecial = entry.type === 'kickoff' || entry.type === 'halftime' || entry.type === 'fulltime';
        return (
          <View key={i}>
            {isSpecial ? <SpecialEntry entry={entry} /> : <RegularEntry entry={entry} />}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
  },
  specialCard: {
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  specialMinute: {
    ...typography.label,
    color: colors.textWhite,
    fontWeight: '700',
  },
  specialText: {
    ...typography.bodySmall,
    color: colors.textWhite,
    flex: 1,
  },
  regularRow: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    alignItems: 'flex-start',
  },
  goalRow: {
    backgroundColor: 'rgba(0,102,255,0.05)',
    borderRadius: borderRadius.sm,
    borderBottomWidth: 0,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  minuteCol: {
    width: 36,
    alignItems: 'center',
    paddingTop: 2,
  },
  minute: {
    ...typography.labelSmall,
    color: colors.textPrimary,
    opacity: 0.5,
    textTransform: 'none',
  },
  goalMinute: {
    opacity: 1,
    fontWeight: '700',
  },
  iconCol: {
    width: 24,
    alignItems: 'center',
    paddingTop: 2,
    marginRight: spacing.sm,
  },
  text: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    flex: 1,
  },
  goalText: {
    fontWeight: '600',
  },
  cardIconYellow: {
    width: 10,
    height: 14,
    borderRadius: 1,
    backgroundColor: colors.warning,
  },
});

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import type { CommentaryEntry } from '../../data/mockMatchData';

interface Props {
  entries: CommentaryEntry[];
}

function EntryIcon({ type }: { type: CommentaryEntry['type'] }) {
  const { colors } = useAppTheme();
  switch (type) {
    case 'goal':
      return <Ionicons name="football" size={16} color={colors.textWhite} />;
    case 'card':
      return <View style={[styles.cardIconYellow, { backgroundColor: colors.warning }]} />;
    case 'substitution':
      return <Ionicons name="swap-horizontal" size={16} color={colors.primaryAccent} />;
    default:
      return <Ionicons name="chatbubble-outline" size={14} color={colors.text} />;
  }
}

function SpecialEntry({ entry }: { entry: CommentaryEntry }) {
  const { colors } = useAppTheme();

  return (
    <LinearGradient
      colors={[colors.primaryDark, colors.primaryAccent]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={styles.specialCard}
    >
      <Text style={[styles.specialMinute, { color: colors.textWhite }]}>{entry.minute}</Text>
      <Text style={[styles.specialText, { color: colors.textWhite }]}>{entry.text}</Text>
    </LinearGradient>
  );
}

function RegularEntry({ entry }: { entry: CommentaryEntry }) {
  const { colors } = useAppTheme();
  const isGoal = entry.type === 'goal';

  return (
    <View style={[styles.regularRow, { borderBottomColor: colors.border }, isGoal && { backgroundColor: colors.primaryAccent + '0D', borderBottomWidth: 0, borderRadius: borderRadius.sm, marginBottom: spacing.xs, paddingHorizontal: spacing.sm }]}>
      <View style={styles.minuteCol}>
        <Text style={[styles.minute, { color: colors.textSecondary }, isGoal && { opacity: 1, fontWeight: '700' }]}>{entry.minute}'</Text>
      </View>
      <View style={styles.iconCol}>
        <EntryIcon type={entry.type} />
      </View>
      <Text style={[styles.text, { color: colors.text }, isGoal && { fontWeight: '600' }]}>{entry.text}</Text>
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
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
  },
  specialText: {
    ...typography.bodySmall,
    flex: 1,
  },
  regularRow: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    alignItems: 'flex-start',
  },
  minuteCol: {
    width: 36,
    alignItems: 'center',
    paddingTop: spacing.xs / 2,
  },
  minute: {
    ...typography.labelSmall,
  },
  iconCol: {
    width: 24,
    alignItems: 'center',
    paddingTop: spacing.xs / 2,
    marginRight: spacing.sm,
  },
  text: {
    ...typography.bodySmall,
    flex: 1,
  },
  cardIconYellow: {
    width: 10,
    height: 14,
    borderRadius: 1,
  },
});

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius } from '../../core/theme';
import type { CommentaryEntry } from '../../data/mockMatchData';

interface Props {
  entries: CommentaryEntry[];
}

function EntryIcon({ type }: { type: CommentaryEntry['type'] }) {
  const { colors } = useAppTheme();
  switch (type) {
    case 'goal':
      return <Ionicons name="football" size={16} color="#FFFFFF" />;
    case 'card':
      return <View style={[styles.cardIconYellow, { backgroundColor: colors.warning }]} />;
    case 'substitution':
      return <Ionicons name="swap-horizontal" size={16} color={colors.primaryAccent} />;
    default:
      return <Ionicons name="chatbubble-outline" size={14} color={colors.text} />;
  }
}

function SpecialEntry({ entry }: { entry: CommentaryEntry }) {
  return (
    <LinearGradient
      colors={['#0044CC', '#0055FF']}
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
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  specialText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#FFFFFF',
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
    paddingTop: 2,
  },
  minute: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconCol: {
    width: 24,
    alignItems: 'center',
    paddingTop: 2,
    marginRight: spacing.sm,
  },
  text: {
    fontSize: 14,
    fontWeight: '400',
    flex: 1,
  },
  cardIconYellow: {
    width: 10,
    height: 14,
    borderRadius: 1,
  },
});

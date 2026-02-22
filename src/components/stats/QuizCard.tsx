import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../core/theme';
import type { QuizQuestion } from '../../data/mockStatsData';

interface Props {
  index: number;
  question: QuizQuestion;
  selectedIndex: number | null;
  showAnswer: boolean;
  onSelect: (index: number) => void;
}

export function QuizCard({ index, question, selectedIndex, showAnswer, onSelect }: Props) {
  const answered = selectedIndex !== null;
  const isCorrect = selectedIndex === question.correctIndex;

  return (
    <View style={styles.card}>
      {answered && (
        <View style={[styles.indicator, { backgroundColor: isCorrect ? colors.success : colors.error }]} />
      )}
      <Text style={styles.questionNumber}>Q{index + 1}</Text>
      <Text style={styles.questionText}>{question.question}</Text>

      <View style={styles.options}>
        {question.options.map((opt, i) => {
          const isSelected = selectedIndex === i;
          const isAnswer = i === question.correctIndex;
          let optStyle: StyleProp<ViewStyle> = styles.option;
          let optTextColor: string | undefined;

          if (answered && showAnswer) {
            if (isAnswer) {
              optStyle = [styles.option, styles.optionCorrect];
              optTextColor = colors.success;
            } else if (isSelected && !isCorrect) {
              optStyle = [styles.option, styles.optionWrong];
              optTextColor = colors.error;
            }
          } else if (isSelected) {
            optStyle = [styles.option, styles.optionSelected];
            optTextColor = colors.primaryAccent;
          }

          return (
            <TouchableOpacity
              key={i}
              style={optStyle}
              onPress={() => !answered && onSelect(i)}
              activeOpacity={answered ? 1 : 0.7}
              disabled={answered}
            >
              <Text style={optTextColor ? [styles.optionText, { color: optTextColor }] : styles.optionText}>{opt}</Text>
              {answered && showAnswer && isAnswer && (
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              )}
              {answered && showAnswer && isSelected && !isCorrect && (
                <Ionicons name="close-circle" size={18} color={colors.error} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceWhite,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 4,
    height: '100%',
    borderTopLeftRadius: borderRadius.md,
    borderBottomLeftRadius: borderRadius.md,
  },
  questionNumber: {
    ...typography.labelSmall,
    color: colors.primaryAccent,
    marginBottom: spacing.xs,
    textTransform: 'none',
  },
  questionText: {
    ...typography.body,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  options: {
    gap: spacing.xs,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceLight,
  },
  optionSelected: {
    backgroundColor: colors.primaryAccent + '12',
    borderWidth: 1,
    borderColor: colors.primaryAccent,
  },
  optionCorrect: {
    backgroundColor: colors.success + '12',
    borderWidth: 1,
    borderColor: colors.success,
  },
  optionWrong: {
    backgroundColor: colors.error + '12',
    borderWidth: 1,
    borderColor: colors.error,
  },
  optionText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
  },
});

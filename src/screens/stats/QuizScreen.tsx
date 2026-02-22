import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { QuizCard } from '../../components/stats/QuizCard';
import { typography, spacing, borderRadius } from '../../core/theme';
import { QUIZZES } from '../../data/mockStatsData';
import type { Quiz, QuizQuestion } from '../../data/mockStatsData';
import { getQuizAnswers, setQuizAnswers } from '../../store/onboardingStorage';
import { supabase } from '../../services/supabase';
import type { StatsStackParamList } from '../../core/StatsStack';

type Props = NativeStackScreenProps<StatsStackParamList, 'Quiz'>;

export function QuizScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [quiz, setQuiz] = useState<Quiz>(QUIZZES[0]);
  const [answers, setAnswers] = useState<(number | null)[]>(new Array(QUIZZES[0].questions.length).fill(null));
  const [showAnswers, setShowAnswers] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [fetching, setFetching] = useState(true);

  // Fetch questions from Supabase, fall back to hardcoded data
  useEffect(() => {
    let cancelled = false;

    async function fetchQuestions() {
      try {
        const { data, error } = await supabase
          .from('quiz_questions')
          .select('id, question, options, correct_index, category')
          .eq('is_active', true)
          .order('id', { ascending: true });

        if (!cancelled && data && !error && data.length > 0) {
          const questions: QuizQuestion[] = data.map((row) => ({
            id: String(row.id),
            question: row.question,
            options: row.options,
            correctIndex: row.correct_index,
          }));

          const dbQuiz: Quiz = {
            id: 'db_quiz',
            title: QUIZZES[0].title,
            description: QUIZZES[0].description,
            questions,
          };

          setQuiz(dbQuiz);
          setAnswers(new Array(questions.length).fill(null));
        }
        // If error or empty data, quiz stays as QUIZZES[0] (fallback)
      } catch {
        // Network error — keep fallback
      } finally {
        if (!cancelled) setFetching(false);
      }
    }

    fetchQuestions();
    return () => { cancelled = true; };
  }, []);

  // Load persisted answers once quiz (and its id) is settled
  useEffect(() => {
    if (fetching) return;

    getQuizAnswers(quiz.id).then((saved) => {
      if (saved.length === quiz.questions.length) {
        setAnswers(saved);
      }
      setLoaded(true);
    });
  }, [fetching, quiz.id, quiz.questions.length]);

  const answeredCount = answers.filter((a) => a !== null).length;
  const correctCount = answers.reduce<number>((acc, a, i) => (a === quiz.questions[i].correctIndex ? acc + 1 : acc), 0);
  const allAnswered = answeredCount === quiz.questions.length;

  const handleSelect = useCallback((qIndex: number, optIndex: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[qIndex] = optIndex;
      // Persist to AsyncStorage
      setQuizAnswers(quiz.id, next);
      return next;
    });
  }, [quiz.id]);

  const handleRetake = useCallback(() => {
    const fresh = new Array(quiz.questions.length).fill(null);
    setAnswers(fresh);
    setShowAnswers(false);
    setQuizAnswers(quiz.id, fresh);
  }, [quiz.id, quiz.questions.length]);

  if (fetching || !loaded) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('quiz.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('quiz.title')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Quiz Header */}
        <LinearGradient colors={[colors.primaryDark, colors.primaryAccent]} style={styles.heroCard}>
          <Text style={[styles.heroLabel, { color: colors.textWhite }]}>QUIZ</Text>
          <Text style={[styles.heroTitle, { color: colors.textWhite }]}>{quiz.title}</Text>
          <Text style={styles.heroDesc}>{quiz.description}</Text>
        </LinearGradient>

        {/* Score Display */}
        {allAnswered && (
          <View style={[styles.scoreContainer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Text style={[styles.scoreText, { color: colors.primaryDark }]}>
              {t('stats.outOf', { correct: correctCount, total: quiz.questions.length })}
            </Text>
            <View style={styles.scoreActions}>
              <TouchableOpacity onPress={handleRetake}>
                <Text style={[styles.retakeText, { color: colors.primaryAccent }]}>{t('stats.retakeQuiz')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowAnswers((v) => !v)}>
                <Text style={[styles.retakeText, { color: colors.primaryAccent }]}>
                  {showAnswers ? t('stats.hideAnswers') : t('stats.showAnswers')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Questions */}
        {quiz.questions.map((q, i) => (
          <QuizCard
            key={q.id}
            index={i}
            question={q}
            selectedIndex={answers[i]}
            showAnswer={showAnswers}
            onSelect={(optIndex) => handleSelect(i, optIndex)}
          />
        ))}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingTop: 0 },
  heroCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'center',
  },
  heroLabel: {
    ...typography.labelSmall,
    letterSpacing: 3,
    marginBottom: spacing.xs,
  },
  heroTitle: {
    ...typography.headline,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  heroDesc: {
    ...typography.bodySmall,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  scoreContainer: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  scoreText: {
    ...typography.headline,
    marginBottom: spacing.sm,
  },
  scoreActions: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  retakeText: {
    ...typography.label,
    fontSize: 14,
  },
  bottomSpacer: { height: spacing.xxl },
});

import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSection {
  category: string;
  items: FAQItem[];
}

const FAQ_DATA: FAQSection[] = [
  // --- General ---
  {
    category: 'Getting Started',
    items: [
      { question: 'What is Botola Go?', answer: 'Botola Go is the official app for the Botola Pro, the top-tier professional football league in Morocco. Follow all 16 teams, view fixtures, results, tables, player stats, and play Fantasy Botola Go.' },
      { question: 'Is Botola Go free?', answer: 'Yes, Botola Go is completely free to download and use. Some premium features may be available in future updates.' },
      { question: 'How do I change my favourite team?', answer: 'Go to More > Manage Account > Preferences to update your favourite team at any time.' },
    ],
  },
  {
    category: 'Fixtures & Results',
    items: [
      { question: 'How do I see upcoming fixtures?', answer: 'Navigate to the Botola tab and tap "Fixtures" to view all upcoming matches, grouped by date.' },
      { question: 'Where can I find match details?', answer: 'Tap on any fixture or result to see the full match detail \u2014 including stats, lineups, events, and live commentary.' },
      { question: 'Are scores updated in real time?', answer: 'Scores update periodically during live matches. Real-time push notifications for goals are available if enabled in your notification settings.' },
    ],
  },
  // --- Fantasy ---
  {
    category: 'Your Account',
    items: [
      { question: 'How do I create an account?', answer: 'You can create an account by tapping "Get Started" on the welcome screen and following the onboarding steps. You\'ll need to provide an email and create a password.' },
      { question: 'How do I reset my password?', answer: 'Tap "Forgot Password" on the login screen. You\'ll receive a password reset link at your registered email address.' },
    ],
  },
  {
    category: 'Choosing Your Initial Squad',
    items: [
      { question: 'How much budget do I have?', answer: 'You start with a budget of 100.0m to pick a squad of 15 players: 2 goalkeepers, 5 defenders, 5 midfielders, and 3 forwards.' },
      { question: 'Can I pick any combination of players?', answer: 'You can select up to 3 players from any single Botola Pro team. Your squad must contain exactly 2 GK, 5 DEF, 5 MID, and 3 FWD.' },
      { question: 'What is the team value?', answer: 'Team value is the total cost of all 15 players in your squad. Player prices change based on transfers in and out across all managers.' },
    ],
  },
  {
    category: 'Managing Your Team',
    items: [
      { question: 'How many transfers do I get?', answer: 'You receive 1 free transfer per gameweek. Unused transfers roll over, up to a maximum of 2. Additional transfers cost 4 points each.' },
      { question: 'What is the Wildcard?', answer: 'The Wildcard chip allows you to make unlimited free transfers in a single gameweek. You have 2 wildcards per season: one for each half of the season.' },
      { question: 'How are points scored?', answer: 'Points are awarded for goals, assists, clean sheets, saves, and bonus points. Points are deducted for yellow/red cards, own goals, and missed penalties.' },
    ],
  },
  {
    category: 'Scoring',
    items: [
      { question: 'How many points for a goal?', answer: 'Forwards: 4 points. Midfielders: 5 points. Defenders and Goalkeepers: 6 points per goal scored.' },
      { question: 'What are bonus points?', answer: 'Bonus points (1-3) are awarded to the best performing players in each match based on the BPS (Bonus Points System) that tracks key statistics.' },
    ],
  },
  // --- Privacy ---
  {
    category: 'Account & Privacy',
    items: [
      { question: 'How do I delete my account?', answer: 'Go to More > Manage Account > Delete Account. You have a 21-day grace period to cancel before your data is permanently removed.' },
      { question: 'How is my data used?', answer: 'Your data is used solely to personalize your Botola Go experience. We do not sell personal data to third parties.' },
    ],
  },
];

export function HelpRulesScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const navigation = useNavigation();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('help.title')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.subtitle, { color: colors.text }]}>{t('help.subtitle')}</Text>

        {FAQ_DATA.map((section) => (
          <View key={section.category} style={styles.section}>
            <View style={[styles.categoryBadge, { backgroundColor: colors.primaryAccent + '18' }]}>
              <Text style={[styles.categoryText, { color: colors.primaryAccent }]}>{section.category}</Text>
            </View>

            {section.items.map((item) => {
              const id = `${section.category}-${item.question}`;
              const isOpen = expanded.has(id);
              return (
                <View key={id}>
                  <TouchableOpacity
                    style={[styles.questionRow, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
                    onPress={() => toggle(id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.questionText, { color: colors.text }]}>{item.question}</Text>
                    <Ionicons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.border}
                    />
                  </TouchableOpacity>
                  {isOpen && (
                    <View style={[styles.answerBox, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
                      <Text style={[styles.answerText, { color: colors.text }]}>{item.answer}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  subtitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  section: { marginBottom: spacing.md },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
  },
  categoryText: { ...typography.label, fontSize: 12 },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  questionText: { ...typography.body, flex: 1, paddingRight: spacing.sm },
  answerBox: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  answerText: { ...typography.bodySmall, opacity: 0.8, lineHeight: 22 },
  bottomSpacer: { height: spacing.xxl },
});

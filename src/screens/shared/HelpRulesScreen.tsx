import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';

interface FAQSection {
  categoryKey: string;
  itemKeys: string[];
}

const FAQ_DATA: FAQSection[] = [
  { categoryKey: 'catGettingStarted', itemKeys: ['whatIsBotolaGo', 'isFree', 'changeFavTeam'] },
  { categoryKey: 'catFixtures', itemKeys: ['seeFixtures', 'matchDetails', 'realTimeScores'] },
  { categoryKey: 'catAccount', itemKeys: ['createAccount', 'resetPassword'] },
  { categoryKey: 'catSquad', itemKeys: ['budget', 'anyCombination', 'teamValue'] },
  { categoryKey: 'catManaging', itemKeys: ['transfers', 'wildcard', 'howScored'] },
  { categoryKey: 'catScoring', itemKeys: ['goalPoints', 'bonusPoints'] },
  { categoryKey: 'catPrivacy', itemKeys: ['deleteAccount', 'dataUsed'] },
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
          <View key={section.categoryKey} style={styles.section}>
            <View style={[styles.categoryBadge, { backgroundColor: colors.primaryAccent + '18' }]}>
              <Text style={[styles.categoryText, { color: colors.primaryAccent }]}>{t(`help.${section.categoryKey}`)}</Text>
            </View>

            {section.itemKeys.map((key) => {
              const id = `${section.categoryKey}-${key}`;
              const isOpen = expanded.has(id);
              return (
                <View key={id}>
                  <TouchableOpacity
                    style={[styles.questionRow, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
                    onPress={() => toggle(id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.questionText, { color: colors.text }]}>{t(`help.q_${key}`)}</Text>
                    <Ionicons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.border}
                    />
                  </TouchableOpacity>
                  {isOpen && (
                    <View style={[styles.answerBox, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
                      <Text style={[styles.answerText, { color: colors.text }]}>{t(`help.a_${key}`)}</Text>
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

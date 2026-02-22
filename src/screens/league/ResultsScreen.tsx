import React from 'react';
import { View, Text, SectionList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { ResultRow } from '../../components/league/ResultRow';
import { colors as staticColors, typography, spacing } from '../../core/theme';
import { useResults } from '../../hooks/useFootballData';
import type { Fixture } from '../../data/mockData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'Results'>;

interface Section {
  title: string;
  data: Fixture[];
}

function groupByDate(results: Fixture[]): Section[] {
  const map = new Map<string, Fixture[]>();
  results.forEach((r) => {
    const list = map.get(r.date) ?? [];
    list.push(r);
    map.set(r.date, list);
  });
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
}

export function ResultsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const { results, loading, error } = useResults();
  const sections = groupByDate(results);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderSectionHeader={({ section }) => (
          <View style={[styles.dateHeader, { backgroundColor: colors.background }]}>
            <Text style={[styles.dateText, { color: colors.text }]}>{section.title}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <ResultRow
            result={item}
            onPress={() => navigation.navigate('MatchDetail', { matchId: item.id })}
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={[styles.emptyText, { color: colors.text }]}>{t('botola.noResults')}</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 60 },
  errorText: { ...typography.body },
  emptyText: { ...typography.body, opacity: 0.5 },
  dateHeader: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  dateText: {
    ...typography.label,
    opacity: 0.6,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
});

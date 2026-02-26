import React, { useState, useCallback } from 'react';
import { View, Text, SectionList, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { ResultRow } from '../../components/league/ResultRow';
import { SkeletonFixtureRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { AnimatedListItem } from '../../components/common/AnimatedListItem';
import { typography, spacing } from '../../core/theme';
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
  const [refreshing, setRefreshing] = useState(false);

  const { results, loading, error, refresh } = useResults();
  const sections = groupByDate(results);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  // ── Loading skeleton state ──────────────────────────────────────────────
  if (loading && !refreshing) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.skeletonContainer} accessibilityLabel="Loading results">
          <SkeletonFixtureRow />
          <SkeletonFixtureRow />
          <SkeletonFixtureRow />
        </View>
      </SafeAreaView>
    );
  }

  // ── Error state ─────────────────────────────────────────────────────────
  if (error && !refreshing) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />
        <EmptyState
          icon="wifi-off"
          title="Something went wrong"
          message={error}
          actionLabel="Try Again"
          onAction={refresh}
        />
      </SafeAreaView>
    );
  }

  // ── Data state ──────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryAccent}
            colors={[colors.primaryAccent]}
          />
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.dateHeader, { backgroundColor: colors.background }]}>
            <Text style={[styles.dateText, { color: colors.text }]}>{section.title}</Text>
          </View>
        )}
        renderItem={({ item, index }) => (
          <AnimatedListItem index={index}>
            <ResultRow
              result={item}
              onPress={() => navigation.navigate('MatchDetail', { matchId: item.id })}
            />
          </AnimatedListItem>
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <EmptyState
            icon="football-outline"
            title="No results yet this season"
            message={t('botola.noResults')}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  skeletonContainer: {
    paddingTop: spacing.md,
  },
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
    flexGrow: 1,
  },
});

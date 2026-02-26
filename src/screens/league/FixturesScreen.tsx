import React, { useState, useCallback } from 'react';
import { View, Text, SectionList, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { FixtureRow } from '../../components/league/FixtureRow';
import { SkeletonFixtureRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { AnimatedListItem } from '../../components/common/AnimatedListItem';
import { typography, spacing } from '../../core/theme';
import { useFixtures } from '../../hooks/useFootballData';
import type { Fixture } from '../../data/mockData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'Fixtures'>;

interface Section {
  title: string;
  data: Fixture[];
}

function groupByDate(fixtures: Fixture[]): Section[] {
  const map = new Map<string, Fixture[]>();
  fixtures.forEach((f) => {
    const list = map.get(f.date) ?? [];
    list.push(f);
    map.set(f.date, list);
  });
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
}

export function FixturesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);

  const { fixtures, loading, error, refresh } = useFixtures();
  const sections = groupByDate(fixtures);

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
        <Header title={t('botola.fixtures')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.skeletonContainer} accessibilityLabel="Loading fixtures">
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
        <Header title={t('botola.fixtures')} showBack onBack={() => navigation.goBack()} />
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
      <Header title={t('botola.fixtures')} showBack onBack={() => navigation.goBack()} />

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
            <FixtureRow
              fixture={item}
              onPress={() => navigation.navigate('MatchDetail', { matchId: item.id })}
            />
          </AnimatedListItem>
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <EmptyState
            icon="calendar-outline"
            title={t('latest.noFixtures')}
            message="No upcoming fixtures scheduled"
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

/**
 * ResultsScreen — FPL Results style.
 * SectionList grouped by date with score badges.
 * Architecture-rules compliant.
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  SectionList,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { ResultRow } from '../../components/league/ResultRow';
import { SkeletonFixtureRow } from '../../components/common/SkeletonLoader';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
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
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const { results, loading, error, refresh } = useResults();
  const sections = groupByDate(results);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await refresh(); } finally { setRefreshing(false); }
  }, [refresh]);

  return (
    <SafeAreaView style={[$.root, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('botola.results')} showBack onBack={() => navigation.goBack()} />

      {loading && !refreshing ? (
        <View style={$.skeletonWrap} accessibilityLabel={t('common.loading')}>
          {[1, 2, 3, 4, 5].map((i) => <SkeletonFixtureRow key={i} />)}
        </View>
      ) : error && !refreshing ? (
        <View style={$.stateWrap} accessibilityLabel={t('common.error')}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.error} />
          <Text style={[$.stateTitle, { color: colors.text }]}>{t('common.error')}</Text>
          <Text style={[$.stateDesc, { color: colors.textSecondary }]}>{error}</Text>
          <Pressable
            style={[$.retryBtn, { backgroundColor: colors.primary }]}
            onPress={refresh}
            accessibilityLabel={t('common.retry')}
            accessibilityRole="button"
          >
            <Text style={[$.retryText, { color: colors.textWhite }]}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          initialNumToRender={12}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
          }
          renderSectionHeader={({ section }) => (
            <View style={[$.dateRow, { backgroundColor: colors.background }]}>
              <Text style={[$.dateText, { color: colors.text }]}>{section.title}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ResultRow
              result={item}
              onPress={() => navigation.navigate('MatchDetail', { matchId: item.id })}
            />
          )}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg, flexGrow: 1 }}
          stickySectionHeadersEnabled={false}
          ListEmptyComponent={
            <View style={$.stateWrap}>
              <Ionicons name="football-outline" size={48} color={colors.textSecondary} />
              <Text style={[$.stateTitle, { color: colors.text }]}>{t('botola.noResults')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const $ = StyleSheet.create({
  root: { flex: 1 },
  skeletonWrap: { paddingTop: spacing.sm },

  dateRow: { paddingVertical: spacing.smd, paddingHorizontal: spacing.md },
  dateText: { ...typography.body, fontFamily: fontFamily.displayExtraBold, fontWeight: '800' },

  stateWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  stateTitle: { ...typography.score, marginTop: spacing.sm },
  stateDesc: { ...typography.bodySmall, textAlign: 'center' },
  retryBtn: {
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.sm,
    marginTop: spacing.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { ...typography.body, fontFamily: fontFamily.bodyBold, fontWeight: '700' },
});

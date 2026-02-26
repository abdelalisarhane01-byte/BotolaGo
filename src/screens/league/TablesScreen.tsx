import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, FilterBar, FilterBarRow } from '../../components/common';
import { TeamLogo } from '../../components/league/TeamLogo';
import { SkeletonStandingsRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { AnimatedListItem } from '../../components/common/AnimatedListItem';
import { typography, spacing } from '../../core/theme';
import { useStandings } from '../../hooks/useFootballData';
import type { FullStanding } from '../../data/mockTableData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'Tables'>;

type SortKey = 'pts' | 'gd' | 'won';

/** Subtle positional highlight colors */
const POSITION_COLORS = {
  topGreen: 'rgba(34, 197, 94, 0.08)',
  midBlue: 'rgba(59, 130, 246, 0.08)',
  bottomRed: 'rgba(239, 68, 68, 0.08)',
} as const;

function MovementIcon({ m }: { m: FullStanding['movement'] }) {
  const { colors } = useAppTheme();
  if (m === 'up') return <Ionicons name="caret-up" size={11} color={colors.success} />;
  if (m === 'down') return <Ionicons name="caret-down" size={11} color={colors.error} />;
  return <Ionicons name="remove" size={11} color={colors.border} />;
}

/** Return a subtle positional background color for league standings */
function getPositionBackground(
  position: number,
  totalTeams: number,
): string | undefined {
  if (position === 1) return POSITION_COLORS.topGreen;
  if (position === 2 || position === 3) return POSITION_COLORS.midBlue;
  if (totalTeams >= 6 && position > totalTeams - 3) return POSITION_COLORS.bottomRed;
  return undefined;
}

interface StandingWithPosition extends FullStanding {
  position: number;
}

export function TablesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);

  const [sortBy, setSortBy] = useState<SortKey>('pts');
  const { standings, loading, error, refresh } = useStandings();

  const sorted: StandingWithPosition[] = useMemo(() => {
    const copy = [...standings];
    copy.sort((a, b) => {
      if (sortBy === 'gd') return b.goalDifference - a.goalDifference;
      if (sortBy === 'won') return b.won - a.won;
      return b.points - a.points;
    });
    return copy.map((s, i) => ({ ...s, position: i + 1 }));
  }, [sortBy, standings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  // ── Table header row (rendered as FlatList header) ──────────────────────
  const renderTableHeader = useCallback(
    () => (
      <View
        style={[
          styles.tableRow,
          styles.tableHeaderRow,
          { borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
        accessibilityRole="header"
        accessibilityLabel="Standings table header"
      >
        <Text style={[styles.pos, styles.hdr, { color: colors.text }]}>{t('standings.pos')}</Text>
        <View style={styles.mvCol} />
        <Text style={[styles.club, styles.hdr, { color: colors.text }]}>{t('standings.team')}</Text>
        <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.played')}</Text>
        <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.won')}</Text>
        <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.drawn')}</Text>
        <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.lost')}</Text>
        <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.goalDifference')}</Text>
        <Text style={[styles.stat, styles.hdr, styles.ptsBold, { color: colors.text }]}>
          {t('standings.points')}
        </Text>
      </View>
    ),
    [colors, t],
  );

  // ── Render a single standings row ───────────────────────────────────────
  const renderStandingRow = useCallback(
    ({ item: s, index: i }: { item: StandingWithPosition; index: number }) => {
      const positionBg = getPositionBackground(s.position, sorted.length);
      const stripeBg = i % 2 === 1 ? colors.background : undefined;
      const rowBg = positionBg ?? stripeBg;

      return (
        <AnimatedListItem index={i}>
          <View
            style={[
              styles.tableRow,
              { borderBottomColor: colors.borderLight },
              rowBg ? { backgroundColor: rowBg } : undefined,
            ]}
            accessibilityLabel={`Position ${s.position}, ${s.team.shortName}, ${s.points} points`}
          >
            <Text style={[styles.pos, { color: colors.text }]}>{s.position}</Text>
            <View style={styles.mvCol}>
              <MovementIcon m={s.movement} />
            </View>
            <View style={styles.clubWrap}>
              <TeamLogo team={s.team} size={22} />
              <Text style={[styles.clubName, { color: colors.text }]} numberOfLines={1}>
                {s.team.shortName}
              </Text>
            </View>
            <Text style={[styles.stat, { color: colors.text }]}>{s.played}</Text>
            <Text style={[styles.stat, { color: colors.text }]}>{s.won}</Text>
            <Text style={[styles.stat, { color: colors.text }]}>{s.drawn}</Text>
            <Text style={[styles.stat, { color: colors.text }]}>{s.lost}</Text>
            <Text style={[styles.stat, { color: colors.text }]}>
              {s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}
            </Text>
            <Text style={[styles.stat, styles.ptsBold, { color: colors.text }]}>{s.points}</Text>
          </View>
        </AnimatedListItem>
      );
    },
    [colors, sorted.length],
  );

  // ── Loading skeleton state ──────────────────────────────────────────────
  const renderContent = () => {
    if (loading && !refreshing) {
      return (
        <View style={styles.skeletonContainer} accessibilityLabel="Loading standings">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonStandingsRow key={i} />
          ))}
        </View>
      );
    }

    // ── Error state ─────────────────────────────────────────────────────
    if (error && !refreshing) {
      return (
        <EmptyState
          icon="wifi-off"
          title="Something went wrong"
          message={error}
          actionLabel="Try Again"
          onAction={refresh}
        />
      );
    }

    // ── Empty state ─────────────────────────────────────────────────────
    if (sorted.length === 0) {
      return (
        <EmptyState
          icon="trophy-outline"
          title="No standings available"
          message="Standings data will appear once the season begins"
        />
      );
    }

    // ── Data state ──────────────────────────────────────────────────────
    return (
      <FlatList
        data={sorted}
        keyExtractor={(item) => item.team.id}
        renderItem={renderStandingRow}
        ListHeaderComponent={renderTableHeader}
        ListFooterComponent={<View style={styles.bottomSpacer} />}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryAccent}
            colors={[colors.primaryAccent]}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={t('botola.tables')} showBack onBack={() => navigation.goBack()} />

      <FilterBarRow style={styles.filterRow}>
        <FilterBar
          label="Sort by"
          options={[
            { key: 'pts' as SortKey, label: t('standings.points') },
            { key: 'gd' as SortKey, label: t('standings.goalDifference') },
            { key: 'won' as SortKey, label: t('standings.won') },
          ]}
          value={sortBy}
          onValueChange={setSortBy}
        />
      </FilterBarRow>

      {renderContent()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filterRow: { paddingHorizontal: spacing.md },
  skeletonContainer: {
    paddingTop: spacing.sm,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
  },
  tableHeaderRow: {},
  hdr: {
    ...typography.labelSmall,
    opacity: 0.6,
    fontSize: 10,
    textTransform: 'none',
  },
  pos: {
    width: 26,
    ...typography.label,
    textAlign: 'center',
    fontSize: 12,
  },
  mvCol: {
    width: 16,
    alignItems: 'center',
  },
  club: { flex: 1 },
  clubWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  clubName: {
    ...typography.label,
    fontSize: 12,
  },
  stat: {
    width: 28,
    ...typography.bodySmall,
    textAlign: 'center',
    fontSize: 12,
  },
  ptsBold: {
    fontWeight: '700',
  },
  bottomSpacer: { height: spacing.xxl },
});

/**
 * TablesScreen — "League Table"
 * Redesigned to match FPL app's "Tables" (91350) density.
 * Pos ▲▼• | Logo + Short | PL | W | D | L | GD | Pts
 * Zone dividers for champions/relegation. Architecture-rules compliant.
 */
import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, FilterBar, FilterBarRow } from '../../components/common';
import { TeamLogo } from '../../components/league/TeamLogo';
import { SkeletonStandingsRow } from '../../components/common/SkeletonLoader';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { useStandings } from '../../hooks/useFootballData';
import type { FullStanding } from '../../data/mockTableData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'Tables'>;
type SortKey = 'pts' | 'gd' | 'won';

interface StandingRow extends FullStanding {
  position: number;
}

/* Zone thresholds for Botola Pro (16 teams):
   1     → CAF Champions League (group stage)
   2-3   → CAF Champions League (qualifying)
   14-16 → Relegation */
const ZONE_CHAMPION = 1;
const ZONE_CONTINENTAL = 3;

function getZoneColor(pos: number, total: number, colors: any): string | undefined {
  if (pos <= ZONE_CHAMPION) return colors.success;
  if (pos <= ZONE_CONTINENTAL) return colors.primary;
  if (total >= 6 && pos > total - 3) return colors.error;
  return undefined;
}

function isZoneBoundary(pos: number, total: number): boolean {
  return pos === ZONE_CHAMPION || pos === ZONE_CONTINENTAL || (total >= 6 && pos === total - 3);
}

/* ══════════════════════════════════════════════════════════════════════════════ */

export function TablesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('pts');
  const { standings, loading, error, refresh } = useStandings();

  const sorted: StandingRow[] = useMemo(() => {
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
    try { await refresh(); } finally { setRefreshing(false); }
  }, [refresh]);

  /* ── Table header ── */
  const renderHeader = useCallback(() => (
    <View
      style={[$.thead, { borderBottomColor: colors.border, backgroundColor: colors.background }]}
      accessibilityRole="header"
      accessibilityLabel={t('standings.title')}
    >
      <Text style={[$.th, $.thPos, { color: colors.textSecondary }]}>{t('standings.pos')}</Text>
      <View style={$.thMv} />
      <Text style={[$.th, $.thClub, { color: colors.textSecondary }]}>{t('standings.team')}</Text>
      <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>{t('standings.played')}</Text>
      <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>{t('standings.won')}</Text>
      <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>{t('standings.drawn')}</Text>
      <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>{t('standings.lost')}</Text>
      <Text style={[$.th, $.thNum, { color: colors.textSecondary }]}>{t('standings.goalDifference')}</Text>
      <Text style={[$.th, $.thPts, { color: colors.text }]}>{t('standings.points')}</Text>
    </View>
  ), [colors, t]);

  /* ── Single row ── */
  const renderRow = useCallback(({ item: s, index: i }: { item: StandingRow; index: number }) => {
    const total = sorted.length;
    const zone = getZoneColor(s.position, total, colors);
    const showBoundary = isZoneBoundary(s.position, total);

    return (
      <View
        style={[
          $.row,
          { borderBottomColor: colors.borderLight },
          zone ? { borderLeftColor: zone, borderLeftWidth: 3 } : { borderLeftWidth: 3, borderLeftColor: 'transparent' },
          showBoundary && { borderBottomColor: zone || colors.borderLight, borderBottomWidth: 2 },
        ]}
        accessibilityLabel={`${s.position}, ${s.team.shortName}, ${s.points} ${t('standings.points')}`}
      >
        <Text style={[$.pos, { color: colors.text }]}>{s.position}</Text>
        <View style={$.mvCell}>
          {s.movement === 'up' && <Text style={[$.mvArrow, { color: colors.success }]}>▲</Text>}
          {s.movement === 'down' && <Text style={[$.mvArrow, { color: colors.error }]}>▼</Text>}
          {s.movement === 'same' && <Text style={[$.mvDot, { color: colors.textSecondary }]}>•</Text>}
        </View>
        <View style={$.clubCell}>
          <TeamLogo team={s.team} size={22} />
          <Text style={[$.clubName, { color: colors.text }]} numberOfLines={1}>{s.team.shortName}</Text>
        </View>
        <Text style={[$.num, { color: colors.text }]}>{s.played}</Text>
        <Text style={[$.num, { color: colors.text }]}>{s.won}</Text>
        <Text style={[$.num, { color: colors.text }]}>{s.drawn}</Text>
        <Text style={[$.num, { color: colors.text }]}>{s.lost}</Text>
        <Text style={[$.num, { color: colors.text }]}>
          {s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}
        </Text>
        <Text style={[$.pts, { color: colors.text }]}>{s.points}</Text>
      </View>
    );
  }, [colors, sorted.length, t]);

  /* ── Content states ── */
  const renderContent = () => {
    if (loading && !refreshing) {
      return (
        <View style={$.skeletonWrap} accessibilityLabel={t('common.loading')}>
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonStandingsRow key={i} />
          ))}
        </View>
      );
    }

    if (error && !refreshing) {
      return (
        <View style={$.errorWrap} accessibilityLabel={t('common.error')}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.error} />
          <Text style={[$.errorTitle, { color: colors.text }]}>{t('common.error')}</Text>
          <Text style={[$.errorDesc, { color: colors.textSecondary }]}>{error}</Text>
          <Pressable
            style={[$.retryBtn, { backgroundColor: colors.primary }]}
            onPress={refresh}
            accessibilityLabel={t('common.retry')}
            accessibilityRole="button"
          >
            <Text style={[$.retryText, { color: colors.textWhite }]}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      );
    }

    if (sorted.length === 0) {
      return (
        <View style={$.emptyWrap}>
          <Ionicons name="trophy-outline" size={48} color={colors.textSecondary} />
          <Text style={[$.emptyTitle, { color: colors.text }]}>{t('standings.noStandings')}</Text>
          <Text style={[$.emptyDesc, { color: colors.textSecondary }]}>{t('standings.noStandingsDesc')}</Text>
        </View>
      );
    }

    return (
      <FlatList
        data={sorted}
        keyExtractor={(item) => item.team.id}
        renderItem={renderRow}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={<View style={{ height: insets.bottom + spacing.lg }} />}
        initialNumToRender={16}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView style={[$.root, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={t('botola.tables')} showBack onBack={() => navigation.goBack()} />

      <FilterBarRow style={$.filterRow}>
        <FilterBar
          label={t('standings.sortBy')}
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

/* ══════════════════════════════════════════════════════════════════════════════
   STYLES — FPL-density table, no hardcoded colors
   ══════════════════════════════════════════════════════════════════════════════ */
const $ = StyleSheet.create({
  root: { flex: 1 },
  filterRow: { paddingHorizontal: spacing.md },

  /* ── Table header ── */
  thead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: 1,
  },
  th: { ...typography.caption, fontFamily: fontFamily.bodySemiBold, fontWeight: '600' },
  thPos: { width: 30, textAlign: 'center' },
  thMv: { width: 16 },
  thClub: { flex: 1, paddingLeft: spacing.xs },
  thNum: { width: 28, textAlign: 'center' },
  thPts: { width: 32, textAlign: 'center', fontWeight: '700' },

  /* ── Table row ── */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingRight: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pos: { width: 30, textAlign: 'center', ...typography.bodySmall, fontFamily: fontFamily.bodyBold, fontWeight: '700', fontSize: 13 },
  mvCell: { width: 16, alignItems: 'center', justifyContent: 'center' },
  mvArrow: { fontSize: 9 },
  mvDot: { fontSize: 10 },
  clubCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xs,
  },
  clubName: { ...typography.bodySmall, fontFamily: fontFamily.bodySemiBold, fontWeight: '600', fontSize: 13 },
  num: { width: 28, textAlign: 'center', ...typography.bodySmall, fontSize: 13 },
  pts: { width: 32, textAlign: 'center', ...typography.bodySmall, fontFamily: fontFamily.displayExtraBold, fontWeight: '800', fontSize: 13 },

  /* ── States ── */
  skeletonWrap: { paddingTop: spacing.sm },
  errorWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  errorTitle: { ...typography.score, marginTop: spacing.sm },
  errorDesc: { ...typography.bodySmall, textAlign: 'center' },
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
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  emptyTitle: { ...typography.score, marginTop: spacing.sm },
  emptyDesc: { ...typography.bodySmall, textAlign: 'center' },
});

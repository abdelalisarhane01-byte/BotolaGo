import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, TabBar, FilterBar, FilterBarRow, type TabItem } from '../../components/common';
import { TeamLogo } from '../../components/league/TeamLogo';
import { colors as staticColors, typography, spacing } from '../../core/theme';
import { useStandings } from '../../hooks/useFootballData';
import type { FullStanding } from '../../data/mockTableData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'Tables'>;

type TableTab = 'first' | 'reserve';

type SortKey = 'pts' | 'gd' | 'won';

function MovementIcon({ m }: { m: FullStanding['movement'] }) {
  const { colors } = useAppTheme();
  if (m === 'up') return <Ionicons name="caret-up" size={11} color={colors.success} />;
  if (m === 'down') return <Ionicons name="caret-down" size={11} color={colors.error} />;
  return <Ionicons name="remove" size={11} color={colors.border} />;
}

export function TablesScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const TABLE_TABS: TabItem<TableTab>[] = [
    { key: 'first', label: 'First Team' },
    { key: 'reserve', label: 'Reserve / Youth' },
  ];

  const [tab, setTab] = useState<TableTab>('first');
  const [sortBy, setSortBy] = useState<SortKey>('pts');
  const { standings, loading, error } = useStandings();

  const sorted = useMemo(() => {
    const copy = [...standings];
    copy.sort((a, b) => {
      if (sortBy === 'gd') return b.goalDifference - a.goalDifference;
      if (sortBy === 'won') return b.won - a.won;
      return b.points - a.points;
    });
    return copy.map((s, i) => ({ ...s, position: i + 1 }));
  }, [sortBy, standings]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={t('botola.tables')} showBack onBack={() => navigation.goBack()} />
      <TabBar tabs={TABLE_TABS} activeKey={tab} onSelect={setTab} />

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

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Table header */}
          <View style={[styles.tableRow, styles.tableHeaderRow, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
            <Text style={[styles.pos, styles.hdr, { color: colors.text }]}>{t('standings.pos')}</Text>
            <View style={styles.mvCol} />
            <Text style={[styles.club, styles.hdr, { color: colors.text }]}>{t('standings.team')}</Text>
            <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.played')}</Text>
            <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.won')}</Text>
            <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.drawn')}</Text>
            <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.lost')}</Text>
            <Text style={[styles.stat, styles.hdr, { color: colors.text }]}>{t('standings.goalDifference')}</Text>
            <Text style={[styles.stat, styles.hdr, styles.ptsBold, { color: colors.text }]}>{t('standings.points')}</Text>
          </View>

          {sorted.map((s, i) => (
            <View key={s.team.id} style={[styles.tableRow, { borderBottomColor: colors.borderLight }, i % 2 === 1 && { backgroundColor: colors.background }]}>
              <Text style={[styles.pos, { color: colors.text }]}>{s.position}</Text>
              <View style={styles.mvCol}><MovementIcon m={s.movement} /></View>
              <View style={styles.clubWrap}>
                <TeamLogo team={s.team} size={22} />
                <Text style={[styles.clubName, { color: colors.text }]} numberOfLines={1}>{s.team.shortName}</Text>
              </View>
              <Text style={[styles.stat, { color: colors.text }]}>{s.played}</Text>
              <Text style={[styles.stat, { color: colors.text }]}>{s.won}</Text>
              <Text style={[styles.stat, { color: colors.text }]}>{s.drawn}</Text>
              <Text style={[styles.stat, { color: colors.text }]}>{s.lost}</Text>
              <Text style={[styles.stat, { color: colors.text }]}>{s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}</Text>
              <Text style={[styles.stat, styles.ptsBold, { color: colors.text }]}>{s.points}</Text>
            </View>
          ))}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filterRow: { paddingHorizontal: spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { ...typography.body },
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

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { View, Text, TextInput, FlatList, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, FilterBar, FilterBarRow, AnimatedListItem } from '../../components/common';
import { SkeletonRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { PlayerListItem } from '../../components/player/PlayerListItem';
import { typography, spacing, borderRadius } from '../../core/theme';
import type { Position, Player } from '../../data/mockPlayerData';
import { useSquad } from '../../hooks/useFootballData';
import { useAuth } from '../../context/AuthContext';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'PlayerSearch'>;
type PosFilter = 'all' | Position;

/* ─── Position badge color constants ───────────────────────────────────────── */
const POSITION_COLORS: Record<string, string> = {
  Goalkeeper: '#F59E0B',
  Defender: '#10B981',
  Midfielder: '#0055FF',
  Forward: '#EF4444',
};

const ALL_TEAMS: { id: number; label: string }[] = [
  { id: 2846, label: 'WAC' },
  { id: 306, label: 'RCA' },
  { id: 16851, label: 'FAR' },
  { id: 6856, label: 'FUS' },
  { id: 9535, label: 'RSB' },
  { id: 16850, label: 'HUSA' },
  { id: 16853, label: 'IRT' },
  { id: 16845, label: 'DIF' },
  { id: 16849, label: 'OCS' },
  { id: 9369, label: 'KAC' },
  { id: 16858, label: 'MAS' },
  { id: 16847, label: 'UTS' },
  { id: 16937, label: 'OD' },
  { id: 270260, label: 'CODM' },
  { id: 274759, label: 'YEM' },
  { id: 227263, label: 'CRK' },
];

/* ─── Loading skeleton ─────────────────────────────────────────────────────── */

function PlayerSearchSkeleton() {
  return (
    <View style={styles.skeletonContainer}>
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </View>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ */
/* ─── Main Screen ──────────────────────────────────────────────────────────── */
/* ═══════════════════════════════════════════════════════════════════════════ */

export function PlayerSearchScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const { profile } = useAuth();
  const defaultTeamId = profile?.favourite_team_id ? Number(profile.favourite_team_id) : 2846;
  const [selectedTeamId, setSelectedTeamId] = useState<number>(defaultTeamId);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [posFilter, setPosFilter] = useState<PosFilter>('all');

  const { players, loading, error, refresh } = useSquad(selectedTeamId);

  /* ── Debounce search query (300ms) ── */
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [query]);

  const filtered = useMemo(() => {
    let list: Player[] = [...players];
    if (posFilter !== 'all') {
      list = list.filter((p) => p.position === posFilter);
    }
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.firstName.toLowerCase().includes(q) ||
          p.lastName.toLowerCase().includes(q),
      );
    }
    list.sort((a, b) => a.lastName.localeCompare(b.lastName));
    return list;
  }, [players, debouncedQuery, posFilter]);

  const resetFilters = useCallback(() => {
    setQuery('');
    setDebouncedQuery('');
    setPosFilter('all');
  }, []);

  const handleRetry = useCallback(() => {
    refresh();
  }, [refresh]);

  const handleClearSearch = useCallback(() => {
    setQuery('');
    setDebouncedQuery('');
  }, []);

  const keyExtractor = useCallback((item: Player) => item.id, []);

  const renderItem = useCallback(
    ({ item, index }: { item: Player; index: number }) => (
      <AnimatedListItem index={index}>
        <PlayerListItem
          player={item}
          onPress={() => navigation.navigate('PlayerProfile', { playerId: item.id })}
        />
      </AnimatedListItem>
    ),
    [navigation],
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header
        title={t('players.title')}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity
            style={styles.compareBtn}
            onPress={() => navigation.navigate('PlayerComparison')}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('players.compare')}
          >
            <Ionicons name="git-compare-outline" size={18} color={colors.primaryAccent} />
            <Text style={[styles.compareBtnText, { color: colors.primaryAccent }]}>{t('players.compare')}</Text>
          </TouchableOpacity>
        }
      />

      {/* Team Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.teamScroll}
        style={[styles.teamScrollContainer, { borderBottomColor: colors.borderLight }]}
        accessibilityRole="scrollbar"
        accessibilityLabel="Team selector"
      >
        {ALL_TEAMS.map((team) => (
          <TouchableOpacity
            key={team.id}
            style={[
              styles.teamChip,
              { backgroundColor: colors.background },
              selectedTeamId === team.id && { backgroundColor: colors.primaryDark },
            ]}
            onPress={() => setSelectedTeamId(team.id)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedTeamId === team.id }}
            accessibilityLabel={`Select team ${team.label}`}
          >
            <Text
              style={[
                styles.teamChipText,
                { color: colors.text, opacity: 0.6 },
                selectedTeamId === team.id && { color: colors.textWhite, opacity: 1 },
              ]}
            >
              {team.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Search Input */}
      <View style={styles.searchWrap}>
        <View style={[styles.searchContainer, { backgroundColor: colors.background }]}>
          <Ionicons
            name="search-outline"
            size={18}
            color={colors.textSecondary}
            style={styles.searchIcon}
          />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder={t('players.searchForPlayer')}
            placeholderTextColor={colors.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t('players.searchForPlayer')}
            accessibilityRole="search"
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={handleClearSearch}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Position Filter */}
      <FilterBarRow onReset={resetFilters} style={styles.filterRow}>
        <FilterBar
          label={t('players.position')}
          options={[
            { key: 'all' as PosFilter, label: t('players.all') },
            { key: 'Goalkeeper' as PosFilter, label: t('players.goalkeeper') },
            { key: 'Defender' as PosFilter, label: t('players.defender') },
            { key: 'Midfielder' as PosFilter, label: t('players.midfielder') },
            { key: 'Forward' as PosFilter, label: t('players.forward') },
          ]}
          value={posFilter}
          onValueChange={setPosFilter}
        />
      </FilterBarRow>

      {/* Content */}
      {loading ? (
        <PlayerSearchSkeleton />
      ) : error ? (
        <EmptyState
          icon="alert-circle-outline"
          title={t('common.error') || 'Something went wrong'}
          message={error}
          actionLabel={t('common.retry') || 'Retry'}
          onAction={handleRetry}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            filtered.length === 0 && styles.listContentEmpty,
          ]}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={t('players.noPlayersFound')}
              message={t('players.adjustFilters')}
              actionLabel={t('common.reset')}
              onAction={resetFilters}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

/* ─── Styles ───────────────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Skeleton */
  skeletonContainer: {
    flex: 1,
    paddingTop: spacing.md,
  },

  /* Team selector */
  teamScrollContainer: {
    maxHeight: 44,
    borderBottomWidth: 1,
  },
  teamScroll: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  teamChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  teamChipText: {
    ...typography.label,
    fontSize: 13,
  },

  /* Search */
  searchWrap: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.sm,
    ...typography.body,
  },

  /* Filter */
  filterRow: {
    paddingHorizontal: spacing.md,
  },

  /* List */
  listContent: {
    paddingBottom: spacing.xxl,
  },
  listContentEmpty: {
    flexGrow: 1,
  },

  /* Header compare button */
  compareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  compareBtnText: {
    ...typography.label,
    fontSize: 13,
  },
});

/* ─── Exported position color helper ───────────────────────────────────────── */
export { POSITION_COLORS };

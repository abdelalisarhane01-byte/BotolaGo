import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { getFantasyTeam } from '../../services/fantasyService';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { JerseyImage } from '../../components/JerseyImage';
import { TEAM_JERSEYS } from '../../data/teamJerseys';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'TransferMarket'>;

type SortOption = 'price_desc' | 'price_asc' | 'points' | 'form';
type PositionFilter = 'ALL' | FantasyPosition;

const POSITION_TABS: PositionFilter[] = ['ALL', 'GKP', 'DEF', 'MID', 'FWD'];
const SORT_OPTIONS: { key: SortOption; labelKey: string }[] = [
  { key: 'price_desc', labelKey: 'fantasy.priceHigh' },
  { key: 'price_asc', labelKey: 'fantasy.priceLow' },
  { key: 'points', labelKey: 'fantasy.byPoints' },
  { key: 'form', labelKey: 'fantasy.byRating' },
];

const ROW_HEIGHT = 56;

export function TransferMarketScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors, isDark } = useAppTheme();
  const { user } = useAuth();
  const { players: allPlayers, loading, refresh } = useFantasyPlayers();

  const [posFilter, setPosFilter] = useState<PositionFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('price_desc');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Team data for budget / free transfers
  const [teamData, setTeamData] = useState<{ bank: number; free_transfers: number } | null>(null);

  // Debounce search input (300ms)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearch = useCallback((text: string) => {
    setSearchQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(text);
    }, 300);
  }, []);

  // Clean up debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Load team data
  const loadTeamData = useCallback(async () => {
    if (!user) return;
    try {
      const team = await getFantasyTeam(user.id);
      if (team) {
        setTeamData({ bank: team.bank, free_transfers: team.free_transfers });
      }
    } catch { /* non-critical */ }
  }, [user]);

  useEffect(() => { loadTeamData(); }, [loadTeamData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refresh(), loadTeamData()]);
    setRefreshing(false);
  }, [refresh, loadTeamData]);

  /* ─── Filtered + sorted players ─── */
  const filteredPlayers = useMemo(() => {
    let list = [...allPlayers];

    // Position filter
    if (posFilter !== 'ALL') {
      list = list.filter((p) => p.position === posFilter);
    }

    // Search (debounced)
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.lastName.toLowerCase().includes(q) ||
          p.firstName.toLowerCase().includes(q) ||
          p.team.shortName?.toLowerCase().includes(q) ||
          p.team.name.toLowerCase().includes(q),
      );
    }

    // Sort
    switch (sortOption) {
      case 'price_desc': list.sort((a, b) => b.price - a.price); break;
      case 'price_asc': list.sort((a, b) => a.price - b.price); break;
      case 'points': list.sort((a, b) => b.totalPoints - a.totalPoints); break;
      case 'form': list.sort((a, b) => b.rating - a.rating); break;
    }

    return list;
  }, [allPlayers, posFilter, debouncedQuery, sortOption]);

  const currentSortLabel = SORT_OPTIONS.find((s) => s.key === sortOption)?.labelKey || '';

  /* ─── Row renderer ─── */
  const renderPlayer = useCallback(
    ({ item }: { item: FantasyPlayer }) => {
      const teamId = Number(item.team.id);
      const jerseyUrl = TEAM_JERSEYS[teamId];

      return (
        <Pressable
          style={[
            styles.playerRow,
            { borderBottomColor: colors.borderLight },
          ]}
          onPress={() => {
            navigation.navigate('PlayerDetail', { playerId: Number(item.id) });
          }}
          accessibilityLabel={`${item.lastName}, ${item.position}, ${item.price}m, ${item.totalPoints} ${t('common.pts')}`}
          accessibilityRole="button"
        >
          {/* Jersey / avatar */}
          <View style={styles.playerAvatarWrap}>
            <JerseyImage
              jerseyUrl={jerseyUrl}
              teamName={item.team.shortName || item.team.name}
              teamColor={item.team.color}
              size={32}
            />
          </View>

          {/* Name + team/pos */}
          <View style={styles.playerInfo}>
            <Text
              style={[styles.playerName, { color: colors.text }]}
              numberOfLines={1}
            >
              {item.lastName}
            </Text>
            <Text style={[styles.playerMeta, { color: colors.textSecondary }]}>
              {item.team.shortName || item.team.initials} {'\u2022'} {item.position}
            </Text>
          </View>

          {/* Price */}
          <Text style={[styles.playerPrice, { color: colors.text }]}>
            {'\u20AC'}{item.price.toFixed(1)}m
          </Text>

          {/* Points */}
          <Text style={[styles.playerPoints, { color: colors.primary }]}>
            {item.totalPoints}
          </Text>

          {/* Add button */}
          <Pressable
            style={[styles.addButton, { backgroundColor: colors.primary }]}
            onPress={() => {
              navigation.navigate('Transfers' as any);
            }}
            accessibilityLabel={`${t('fantasy.add')} ${item.lastName}`}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={18} color={colors.textWhite} />
          </Pressable>
        </Pressable>
      );
    },
    [colors, navigation, t],
  );

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: ROW_HEIGHT,
      offset: ROW_HEIGHT * index,
      index,
    }),
    [],
  );

  /* ─── Loading ─── */
  if (loading && allPlayers.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Pressable
            style={styles.headerBackBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Transfer Market</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.loadingContainer}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SkeletonLoader key={i} width="100%" height={ROW_HEIGHT} radius={4} style={{ marginTop: spacing.xs }} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header Section */}
      <View style={[styles.headerSection, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        {/* Top bar */}
        <View style={styles.headerBar}>
          <Pressable
            style={styles.headerBackBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Transfer Market</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Status bar: budget + free transfers */}
        <View style={[styles.statusBar, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '20' }]}>
          <View style={styles.statusItem}>
            <Ionicons name="swap-horizontal" size={16} color={colors.primary} />
            <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Free Transfers</Text>
            <Text style={[styles.statusValue, { color: colors.primary }]}>
              {teamData?.free_transfers ?? '-'}
            </Text>
          </View>
          <View style={[styles.statusDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statusItem}>
            <Ionicons name="wallet-outline" size={16} color={colors.success} />
            <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Budget</Text>
            <Text style={[styles.statusValue, { color: colors.success }]}>
              {teamData ? `\u20AC${teamData.bank.toFixed(1)}m` : '-'}
            </Text>
          </View>
        </View>

        {/* Search + filter row */}
        <View style={styles.searchRow}>
          <View style={[styles.searchBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={t('fantasy.findYourNextStar')}
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={handleSearch}
              autoCorrect={false}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => { setSearchQuery(''); setDebouncedQuery(''); }}
                accessibilityLabel={t('common.close')}
                accessibilityRole="button"
              >
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>
          <Pressable
            style={[styles.filterBtn, { backgroundColor: colors.primary + '15' }]}
            onPress={() => setSortMenuOpen(!sortMenuOpen)}
            accessibilityLabel={t('common.search')}
            accessibilityRole="button"
          >
            <Ionicons name="options-outline" size={20} color={colors.primary} />
          </Pressable>
        </View>

        {/* Position filter pills */}
        <View style={styles.posFilters}>
          {POSITION_TABS.map((tab) => {
            const active = posFilter === tab;
            return (
              <Pressable
                key={tab}
                style={[
                  styles.posPill,
                  active
                    ? { backgroundColor: isDark ? colors.textWhite : colors.text }
                    : { backgroundColor: colors.background },
                ]}
                onPress={() => setPosFilter(tab)}
                accessibilityLabel={tab === 'ALL' ? t('fantasy.allPlayers') : tab}
                accessibilityRole="button"
              >
                <Text style={[
                  styles.posPillText,
                  active
                    ? { color: isDark ? colors.text : colors.textWhite, fontWeight: '700' }
                    : { color: colors.textSecondary },
                ]}>
                  {tab === 'ALL' ? t('fantasy.allPlayers').split(' ')[0] : tab}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Sort bar */}
        <View style={[styles.sortBar, { backgroundColor: colors.background, borderTopColor: colors.borderLight }]}>
          <Text style={[styles.sortLabel, { color: colors.textSecondary }]}>Sorted by:</Text>
          <Pressable
            style={styles.sortValueBtn}
            onPress={() => setSortMenuOpen(!sortMenuOpen)}
            accessibilityLabel="Change sort order"
            accessibilityRole="button"
          >
            <Text style={[styles.sortValue, { color: colors.primary }]}>{t(currentSortLabel)}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.primary} />
          </Pressable>
        </View>

        {/* Sort dropdown */}
        {sortMenuOpen && (
          <View style={[styles.sortDropdown, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {SORT_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                style={[
                  styles.sortOption,
                  sortOption === opt.key && { backgroundColor: colors.primary + '10' },
                ]}
                onPress={() => { setSortOption(opt.key); setSortMenuOpen(false); }}
                accessibilityLabel={t(opt.labelKey)}
                accessibilityRole="button"
              >
                <Text style={[
                  styles.sortOptionText,
                  { color: colors.text },
                  sortOption === opt.key && { color: colors.primary, fontWeight: '700' },
                ]}>
                  {t(opt.labelKey)}
                </Text>
                {sortOption === opt.key && <Ionicons name="checkmark" size={16} color={colors.primary} />}
              </Pressable>
            ))}
          </View>
        )}

        {/* Column headers */}
        <View style={[styles.columnHeader, { backgroundColor: isDark ? colors.card : colors.borderLight }]}>
          <Text style={[styles.colHeaderText, styles.colPlayer, { color: colors.textSecondary }]}>Player</Text>
          <Text style={[styles.colHeaderText, styles.colPrice, { color: colors.textSecondary }]}>{t('fantasy.price')}</Text>
          <Text style={[styles.colHeaderText, styles.colPoints, { color: colors.textSecondary }]}>{t('fantasy.points')}</Text>
          <Text style={[styles.colHeaderText, styles.colAdd, { color: colors.textSecondary }]}>{t('fantasy.add')}</Text>
        </View>
      </View>

      {/* Player list */}
      <FlatList
        data={filteredPlayers}
        keyExtractor={(item) => item.id}
        renderItem={renderPlayer}
        getItemLayout={getItemLayout}
        initialNumToRender={20}
        maxToRenderPerBatch={20}
        windowSize={10}
        style={{ backgroundColor: colors.surface }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title={t('common.noData')}
            message={searchQuery ? `No players matching "${searchQuery}"` : t('common.noData')}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header section */
  headerSection: {
    borderBottomWidth: 0,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.score,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  headerSpacer: { width: 40 },

  /* Status bar */
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginBottom: spacing.smd,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  statusItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusLabel: {
    ...typography.caption,
    flex: 1,
  },
  statusValue: {
    ...typography.label,
    fontWeight: '700',
  },
  statusDivider: {
    width: 1,
    height: 24,
    marginHorizontal: spacing.smd,
  },

  /* Search */
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.smd,
    gap: spacing.smd,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.smd,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.bodySmall,
    padding: 0,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Position filters */
  posFilters: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.smd,
    gap: spacing.sm,
  },
  posPill: {
    paddingHorizontal: spacing.md,
    height: 32,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posPillText: {
    ...typography.labelSmall,
    textTransform: 'none',
  },

  /* Sort bar */
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  sortLabel: {
    ...typography.caption,
    fontWeight: '500',
  },
  sortValueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sortValue: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontWeight: '700',
  },
  sortDropdown: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.smd,
  },
  sortOptionText: {
    ...typography.bodySmall,
    fontSize: 13,
    fontWeight: '500',
  },

  /* Column header */
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  colHeaderText: {
    ...typography.overline,
    fontWeight: '700',
  },
  colPlayer: { flex: 1 },
  colPrice: { width: 60, textAlign: 'center' },
  colPoints: { width: 60, textAlign: 'center' },
  colAdd: { width: 40, textAlign: 'right' },

  /* Loading */
  loadingContainer: { padding: spacing.md },

  /* Player row */
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW_HEIGHT,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  playerAvatarWrap: {
    marginRight: spacing.smd,
  },
  playerInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  playerName: {
    ...typography.label,
    fontWeight: '700',
  },
  playerMeta: {
    ...typography.overline,
    marginTop: 1,
  },
  playerPrice: {
    width: 60,
    textAlign: 'center',
    ...typography.label,
  },
  playerPoints: {
    width: 60,
    textAlign: 'center',
    ...typography.label,
  },
  addButton: {
    width: spacing.xl,
    height: spacing.xl,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },
});

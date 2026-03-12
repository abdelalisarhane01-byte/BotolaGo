import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  Pressable,
  Modal,
  RefreshControl,
  TextInput,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { PitchView } from '../../components/fantasy/PitchView';
import { RatingBadge } from '../../components/common/RatingBadge';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { typography, spacing, borderRadius, fontFamily } from '../../core/theme';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

const WATCHLIST_KEY = '@botolago_watchlist';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Transfers'>;

interface TransferRecord {
  id: string;
  player_out_name: string;
  player_in_name: string;
  gameweek: number;
  cost: number;
  transferred_at: string;
}

const MAX_FREE_TRANSFERS = 5;
const TRANSFER_POINT_COST = -4;
const MAX_BUDGET = 100;

type ScoutTabType = 'all' | 'watchlist' | 'history';

export function TransferScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { players: allFantasyPlayers, loading: playersLoading, error: playersError, refresh: refreshPlayers } = useFantasyPlayers();

  const [currentSquadIds, setCurrentSquadIds] = useState<string[]>([]);
  const [freeTransfers, setFreeTransfers] = useState(1);
  const [currentGameweek, setCurrentGameweek] = useState(1);
  const [bank, setBank] = useState(0);
  const [transferHistory, setTransferHistory] = useState<TransferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const originalSquadIdsRef = useRef<string[]>([]);

  // Transfer flow state
  const [selectedOut, setSelectedOut] = useState<FantasyPlayer | null>(null);
  const [showReplacementModal, setShowReplacementModal] = useState(false);
  const [transfersMadeThisGW, setTransfersMadeThisGW] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [pendingTransfers, setPendingTransfers] = useState<{ out: string; in: string }[]>([]);

  // Scout panel state
  const [scoutTab, setScoutTab] = useState<ScoutTabType>('all');
  const [scoutSearch, setScoutSearch] = useState('');

  // Watchlist
  const [watchlistIds, setWatchlistIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem(WATCHLIST_KEY).then((raw) => {
      if (raw) {
        try { setWatchlistIds(new Set(JSON.parse(raw))); } catch { /* noop */ }
      }
    }).catch(() => {});
  }, []);

  const toggleWatchlist = useCallback((playerId: string) => {
    setWatchlistIds((prev) => {
      const next = new Set(prev);
      if (next.has(playerId)) next.delete(playerId);
      else next.add(playerId);
      AsyncStorage.setItem(WATCHLIST_KEY, JSON.stringify([...next])).catch(() => {});
      return next;
    });
  }, []);

  // Load user's data
  const loadTeamData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (teamData) {
        const rawIds = teamData.player_ids || [];
        const ids = rawIds.map((id: number) => String(id));
        setCurrentSquadIds(ids);
        if (originalSquadIdsRef.current.length === 0) {
          originalSquadIdsRef.current = ids;
        }
        setFreeTransfers(Math.min(teamData.free_transfers || 1, MAX_FREE_TRANSFERS));
        setCurrentGameweek(teamData.current_gameweek || 1);
        setBank(teamData.bank || 0);
      }

      // Check wildcard usage
      await supabase
        .from('fantasy_chips')
        .select('chip_type')
        .eq('user_id', user.id)
        .eq('chip_type', 'wildcard')
        .eq('season_id', BOTOLA_SEASON_ID);

      // Load transfer history
      const { data: historyData } = await supabase
        .from('fantasy_transfers')
        .select('*')
        .eq('user_id', user.id)
        .order('transferred_at', { ascending: false })
        .limit(50);
      setTransferHistory(historyData || []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load team data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadTeamData(), refreshPlayers()]);
    setRefreshing(false);
  }, [loadTeamData, refreshPlayers]);

  const currentSquad = useMemo(() => {
    return currentSquadIds
      .map((id) => allFantasyPlayers.find((p) => p.id === id))
      .filter(Boolean) as FantasyPlayer[];
  }, [currentSquadIds, allFantasyPlayers]);

  const pendingCost = useMemo(() => {
    const paidTransfers = Math.max(0, transfersMadeThisGW - freeTransfers);
    return paidTransfers * Math.abs(TRANSFER_POINT_COST);
  }, [transfersMadeThisGW, freeTransfers]);

  const remainingFreeTransfers = useMemo(() => {
    return Math.max(0, freeTransfers - transfersMadeThisGW);
  }, [freeTransfers, transfersMadeThisGW]);

  const replacementPlayers = useMemo(() => {
    if (!selectedOut) return [];
    return allFantasyPlayers
      .filter(
        (p) =>
          p.position === selectedOut.position &&
          !currentSquadIds.includes(p.id) &&
          p.id !== selectedOut.id,
      )
      .sort((a, b) => b.price - a.price);
  }, [selectedOut, allFantasyPlayers, currentSquadIds]);

  // Scout panel players
  const scoutPlayers = useMemo(() => {
    let players = allFantasyPlayers.filter((p) => !currentSquadIds.includes(p.id));

    if (scoutSearch.trim()) {
      const q = scoutSearch.toLowerCase().trim();
      players = players.filter(
        (p) =>
          p.lastName.toLowerCase().includes(q) ||
          p.firstName.toLowerCase().includes(q) ||
          p.team.shortName.toLowerCase().includes(q),
      );
    }

    if (scoutTab === 'watchlist') {
      players = players.filter((p) => watchlistIds.has(p.id));
    } else if (scoutTab === 'history') {
      const historyNames = transferHistory.map((h) => h.player_in_name.toLowerCase());
      players = players.filter((p) =>
        historyNames.includes(`${p.firstName} ${p.lastName}`.toLowerCase()),
      );
    }

    return players.sort((a, b) => b.rating - a.rating).slice(0, 20);
  }, [allFantasyPlayers, currentSquadIds, scoutSearch, scoutTab, transferHistory, watchlistIds]);

  // Position groupings for pitch
  const gk = useMemo(() => currentSquad.filter((p) => p.position === 'GKP'), [currentSquad]);
  const def = useMemo(() => currentSquad.filter((p) => p.position === 'DEF'), [currentSquad]);
  const mid = useMemo(() => currentSquad.filter((p) => p.position === 'MID'), [currentSquad]);
  const fwd = useMemo(() => currentSquad.filter((p) => p.position === 'FWD'), [currentSquad]);

  const handleSelectOut = useCallback((player: FantasyPlayer) => {
    setSelectedOut(player);
    setShowReplacementModal(true);
  }, []);

  const handleConfirmTransfer = useCallback(
    async (playerIn: FantasyPlayer) => {
      if (!selectedOut || !user) return;

      const isFree = transfersMadeThisGW < freeTransfers;
      const cost = isFree ? 0 : TRANSFER_POINT_COST;

      crossPlatformAlert(
        t('transfer.confirmTransfers'),
        `${t('transfer.playerOut')}: ${selectedOut.firstName} ${selectedOut.lastName}\n${t('transfer.playerIn')}: ${playerIn.firstName} ${playerIn.lastName}\n\n${t('transfer.cost')}: ${isFree ? t('transfer.free') : `${cost} ${t('common.pts')}`}`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('common.confirm'),
            onPress: async () => {
              try {
                const newSquadIds = currentSquadIds
                  .filter((id) => id !== selectedOut.id)
                  .concat(playerIn.id);
                const newPlayerIds = newSquadIds.map((id) => Number(id));

                const { error: updateError } = await supabase
                  .from('fantasy_teams')
                  .update({ player_ids: newPlayerIds })
                  .eq('user_id', user.id);
                if (updateError) throw updateError;

                await supabase.from('fantasy_transfers').insert({
                  user_id: user.id,
                  player_out_id: Number(selectedOut.id),
                  player_out_name: `${selectedOut.firstName} ${selectedOut.lastName}`,
                  player_in_id: Number(playerIn.id),
                  player_in_name: `${playerIn.firstName} ${playerIn.lastName}`,
                  gameweek: currentGameweek,
                  cost,
                  is_free: isFree,
                  season_id: BOTOLA_SEASON_ID,
                });

                setCurrentSquadIds(newSquadIds);
                setTransfersMadeThisGW((prev) => prev + 1);
                setPendingTransfers((prev) => [
                  ...prev,
                  {
                    out: `${selectedOut.firstName} ${selectedOut.lastName}`,
                    in: `${playerIn.firstName} ${playerIn.lastName}`,
                  },
                ]);
                setShowReplacementModal(false);
                setSelectedOut(null);
              } catch (e: any) {
                crossPlatformAlert(t('common.error'), e?.message || 'Failed to make transfer');
              }
            },
          },
        ],
      );
    },
    [selectedOut, user, currentSquadIds, transfersMadeThisGW, freeTransfers, currentGameweek, t],
  );

  const handleReset = useCallback(() => {
    crossPlatformAlert(
      t('transfer.resetTransfers'),
      t('transfer.resetConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.reset'),
          style: 'destructive',
          onPress: () => {
            setCurrentSquadIds(originalSquadIdsRef.current);
            setTransfersMadeThisGW(0);
            setSelectedOut(null);
            setShowReplacementModal(false);
            setPendingTransfers([]);
          },
        },
      ],
    );
  }, [t]);

  // ── Loading skeleton ──────────────────────────────────────────────────
  if (loading || playersLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.primaryDark }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: 'transparent' }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.textWhite} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.textWhite }]}>
            {t('fantasy.transfersHub')}
          </Text>
          <View style={styles.headerBtnSpacer} />
        </View>
        <View style={styles.skeletonWrap}>
          <SkeletonLoader width="90%" height={60} style={{ alignSelf: 'center', borderRadius: borderRadius.md }} />
          <SkeletonLoader width="90%" height={200} style={{ alignSelf: 'center', marginTop: spacing.md, borderRadius: borderRadius.md }} />
          <SkeletonLoader width="90%" height={120} style={{ alignSelf: 'center', marginTop: spacing.md, borderRadius: borderRadius.lg }} />
        </View>
      </SafeAreaView>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────
  if (error || playersError) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight, borderBottomWidth: 1 }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('fantasy.transfersHub')}
          </Text>
          <View style={styles.headerBtnSpacer} />
        </View>
        <View style={styles.errorWrap}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error || playersError}</Text>
          <Pressable
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            onPress={onRefresh}
            accessibilityLabel={t('common.retry')}
            accessibilityRole="button"
          >
            <Text style={[styles.retryBtnText, { color: colors.textWhite }]}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // ── No team state ─────────────────────────────────────────────────────
  if (currentSquad.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight, borderBottomWidth: 1 }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('fantasy.transfersHub')}
          </Text>
          <View style={styles.headerBtnSpacer} />
        </View>
        <EmptyState
          icon="swap-horizontal-outline"
          title={t('fantasy.noTeam')}
          message={t('transfer.createFirst')}
          actionLabel={t('fantasy.editTeam')}
          onAction={() => navigation.navigate('CreateTeam')}
        />
      </SafeAreaView>
    );
  }

  // ── Main render ───────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.primaryDark }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 90 + (insets.bottom || spacing.md) }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.textWhite}
            colors={[colors.primary]}
          />
        }
      >
        {/* 1. Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={[styles.headerBtn, styles.headerBtnGlass]}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.textWhite} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.textWhite }]}>
            {t('fantasy.transfersHub')}
          </Text>
          <Pressable
            style={[styles.headerBtn, styles.headerBtnGlass]}
            accessibilityLabel={t('fantasy.helpRules')}
            accessibilityRole="button"
          >
            <Ionicons name="help-circle-outline" size={22} color={colors.primary} />
          </Pressable>
        </View>

        {/* 2. Frosted glass info bar */}
        <View style={styles.infoBar}>
          <View style={styles.infoBarItem}>
            <Text style={styles.infoBarLabel}>{t('fantasy.free').toUpperCase()}</Text>
            <Text style={styles.infoBarValue}>{remainingFreeTransfers}</Text>
          </View>
          <View style={styles.infoBarSep} />
          <View style={styles.infoBarItem}>
            <Text style={styles.infoBarLabel}>{t('transfer.cost').toUpperCase()}</Text>
            <Text style={[styles.infoBarValue, pendingCost > 0 && { color: '#EF4444' }]}>
              {pendingCost > 0 ? `-${pendingCost}` : '0'}
            </Text>
          </View>
          <View style={styles.infoBarSep} />
          <View style={styles.infoBarItem}>
            <Text style={styles.infoBarLabel}>{t('transfer.bank').toUpperCase()}</Text>
            <Text style={[styles.infoBarValue, { color: colors.primary }]}>
              {bank.toFixed(1)}M
            </Text>
          </View>
        </View>

        {/* 3. Pending transfer banners */}
        {pendingTransfers.map((pt, i) => (
          <View key={i} style={[styles.pendingBanner, { backgroundColor: colors.primary + '20' }]}>
            <Text style={[styles.pendingText, { color: colors.primary }]}>
              {t('transfer.out')}: {pt.out} {'\u2192'} {t('transfer.playerIn')}: {pt.in}
            </Text>
          </View>
        ))}

        {/* 4. Squad pitch view */}
        <PitchView
          goalkeepers={[...gk, ...Array(2 - gk.length).fill(undefined)]}
          defenders={[...def, ...Array(5 - def.length).fill(undefined)]}
          midfielders={[...mid, ...Array(5 - mid.length).fill(undefined)]}
          forwards={[...fwd, ...Array(3 - fwd.length).fill(undefined)]}
          onPlayerPress={handleSelectOut}
          onEmptySlotPress={() => {}}
        />

        {/* 5. Scout panel — slides over pitch */}
        <View style={[styles.scoutPanel, { backgroundColor: colors.background }]}>
          {/* Scout header */}
          <View style={styles.scoutHeader}>
            <View style={styles.scoutTitleRow}>
              <Ionicons name="compass-outline" size={28} color={colors.primary} />
              <Text style={[styles.scoutTitle, { color: colors.text }]}>
                {t('fantasy.scout')}
              </Text>
            </View>
            <Pressable
              style={[styles.filterBtn, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
              accessibilityLabel={t('common.search')}
              accessibilityRole="button"
            >
              <Ionicons name="options-outline" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Scout search */}
          <View style={[styles.scoutSearch, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.scoutSearchInput, { color: colors.text }]}
              placeholder={t('fantasy.findYourNextStar')}
              placeholderTextColor={colors.textSecondary}
              value={scoutSearch}
              onChangeText={setScoutSearch}
              autoCorrect={false}
            />
            {scoutSearch.length > 0 && (
              <Pressable
                onPress={() => setScoutSearch('')}
                accessibilityLabel={t('common.reset')}
                accessibilityRole="button"
              >
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>

          {/* Scout tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scoutTabsScroll}>
            {(['all', 'watchlist', 'history'] as ScoutTabType[]).map((tab) => (
              <Pressable
                key={tab}
                style={[
                  styles.scoutTabBtn,
                  { backgroundColor: colors.surface, borderColor: colors.borderLight },
                  scoutTab === tab && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setScoutTab(tab)}
                accessibilityLabel={
                  tab === 'all' ? t('fantasy.allPlayers')
                    : tab === 'watchlist' ? t('fantasy.watchlist')
                    : t('fantasy.history')
                }
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.scoutTabText,
                    { color: colors.textSecondary },
                    scoutTab === tab && { color: colors.textWhite },
                  ]}
                >
                  {tab === 'all' ? t('fantasy.allPlayers')
                    : tab === 'watchlist' ? t('fantasy.watchlist')
                    : t('fantasy.history')}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Scout 2-column grid */}
          <View style={styles.scoutGrid}>
            {scoutPlayers.map((player) => {
              const isWatched = watchlistIds.has(player.id);
              return (
                <Pressable
                  key={player.id}
                  style={[styles.scoutCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                  onPress={() => {
                    setSelectedOut(null);
                    if (selectedOut && player.position === selectedOut.position) {
                      handleConfirmTransfer(player);
                    }
                  }}
                  accessibilityLabel={`${player.lastName}, ${player.position}, ${player.price.toFixed(1)}M`}
                  accessibilityRole="button"
                >
                  {/* Watchlist star */}
                  <Pressable
                    style={styles.watchlistBtn}
                    onPress={() => toggleWatchlist(player.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel={isWatched ? t('fantasy.watchlist') : t('fantasy.add')}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={isWatched ? 'star' : 'star-outline'}
                      size={16}
                      color={isWatched ? '#F59E0B' : colors.textSecondary}
                    />
                  </Pressable>

                  {/* Player photo */}
                  <PlayerPhoto
                    imageUrl={player.imagePath}
                    playerName={`${player.firstName} ${player.lastName}`}
                    size={80}
                    teamColor={player.team?.color}
                  />

                  {/* Team badge */}
                  <View style={[styles.teamBadge, { backgroundColor: player.team?.color || colors.primary }]}>
                    <Text style={styles.teamBadgeText}>{player.team.shortName}</Text>
                  </View>

                  {/* Name + position */}
                  <Text style={[styles.scoutCardName, { color: colors.text }]} numberOfLines={1}>
                    {player.lastName}
                  </Text>
                  <Text style={[styles.scoutCardPos, { color: colors.textSecondary }]}>
                    {player.position} {'\u2022'} {player.team.shortName}
                  </Text>

                  {/* Stats row */}
                  <View style={[styles.scoutCardStats, { borderTopColor: colors.borderLight }]}>
                    <View style={styles.scoutStat}>
                      <Text style={[styles.scoutStatLabel, { color: colors.textSecondary }]}>
                        Form
                      </Text>
                      <Text style={[styles.scoutStatValue, { color: colors.primary }]}>
                        {player.rating > 0 ? (player.rating / 10).toFixed(1) : '0.0'}
                      </Text>
                    </View>
                    <View style={styles.scoutStat}>
                      <Text style={[styles.scoutStatLabel, { color: colors.textSecondary }]}>
                        {t('fantasy.price')}
                      </Text>
                      <Text style={[styles.scoutStatValue, { color: colors.text }]}>
                        {player.price.toFixed(1)}M
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Transfer History (collapsible) */}
          <Pressable
            style={[styles.historyHeader, { borderColor: colors.borderLight }]}
            onPress={() => setShowHistory(!showHistory)}
            accessibilityLabel={t('transfer.transferHistory')}
            accessibilityRole="button"
          >
            <Text style={[styles.historyHeaderText, { color: colors.text }]}>
              {t('transfer.transferHistory')}
            </Text>
            <Ionicons
              name={showHistory ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </Pressable>
          {showHistory && (
            <View style={[styles.historyList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              {transferHistory.length === 0 ? (
                <Text style={[styles.noHistoryText, { color: colors.textSecondary }]}>
                  {t('transfer.noTransfers')}
                </Text>
              ) : (
                transferHistory.map((record) => (
                  <View key={record.id} style={[styles.historyRow, { borderBottomColor: colors.borderLight }]}>
                    <Text style={[styles.historyDate, { color: colors.textSecondary }]}>
                      {new Date(record.transferred_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </Text>
                    <Text style={[styles.historyTransfer, { color: colors.text }]}>
                      {t('transfer.out')}: {record.player_out_name} {'\u2192'} {t('transfer.playerIn')}: {record.player_in_name}
                    </Text>
                    <Text style={[styles.historyCost, { color: record.cost < 0 ? colors.error : colors.success }]}>
                      {record.cost === 0 ? t('transfer.free') : `${record.cost}${t('common.pts')}`}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* 6. Bottom bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.borderLight,
            paddingBottom: insets.bottom || spacing.md,
          },
        ]}
      >
        <Pressable
          style={[styles.resetBtn, { backgroundColor: colors.background, borderColor: colors.borderLight }]}
          onPress={handleReset}
          accessibilityLabel={t('transfer.resetTransfers')}
          accessibilityRole="button"
        >
          <Ionicons name="refresh" size={22} color={colors.text} />
        </Pressable>
        <Pressable
          style={[
            styles.confirmBtn,
            { backgroundColor: pendingTransfers.length > 0 ? colors.primary : colors.textSecondary },
            pendingTransfers.length === 0 && { opacity: 0.5 },
          ]}
          disabled={pendingTransfers.length === 0}
          onPress={() => {
            crossPlatformAlert(
              t('transfer.confirmTransfers'),
              pendingCost > 0
                ? `${t('common.confirm')} (-${pendingCost} ${t('common.pts')})`
                : `${t('common.confirm')} (${t('transfer.free')})`,
            );
          }}
          accessibilityLabel={t('fantasy.confirmTeam')}
          accessibilityRole="button"
        >
          <Text style={[styles.confirmBtnText, { color: colors.textWhite }]}>
            {t('fantasy.confirmTeam').toUpperCase()}
          </Text>
          {pendingCost > 0 && (
            <View style={styles.ptsBadge}>
              <Text style={[styles.ptsBadgeText, { color: colors.textWhite }]}>
                -{pendingCost} {t('common.pts')}
              </Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* 7. Replacement Player Modal */}
      <Modal visible={showReplacementModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {t('transfer.replace')} {selectedOut?.lastName}
                </Text>
                <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                  {selectedOut?.position} - {selectedOut?.team.shortName} - {selectedOut?.price.toFixed(1)}M
                </Text>
              </View>
              <Pressable
                onPress={() => { setShowReplacementModal(false); setSelectedOut(null); }}
                accessibilityLabel={t('common.close')}
                accessibilityRole="button"
              >
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            <FlatList
              data={replacementPlayers}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.pickerRow, { borderBottomColor: colors.borderLight }]}
                  onPress={() => handleConfirmTransfer(item)}
                  accessibilityLabel={`${item.firstName} ${item.lastName}, ${item.price.toFixed(1)}M`}
                  accessibilityRole="button"
                >
                  <PlayerPhoto
                    imageUrl={item.imagePath}
                    playerName={`${item.firstName} ${item.lastName}`}
                    size={36}
                    teamColor={item.team?.color}
                  />
                  <View style={styles.pickerPlayerInfo}>
                    <Text style={[styles.pickerPlayerName, { color: colors.text }]}>
                      {item.firstName} {item.lastName}
                    </Text>
                    <Text style={[styles.pickerPlayerTeam, { color: colors.textSecondary }]}>
                      {item.team.shortName}
                    </Text>
                  </View>
                  <RatingBadge rating={item.rating} size="sm" />
                  <Text style={[styles.pickerPrice, { color: colors.text }]}>
                    {item.price.toFixed(1)}M
                  </Text>
                  <View style={[styles.addCircle, { backgroundColor: colors.primary }]}>
                    <Ionicons name="add" size={18} color={colors.textWhite} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                <View style={styles.emptyPicker}>
                  <Text style={[styles.emptyPickerText, { color: colors.textSecondary }]}>
                    {t('players.noPlayersFound')}
                  </Text>
                </View>
              }
              initialNumToRender={20}
              maxToRenderPerBatch={20}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  headerBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerBtnGlass: {
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  headerBtnSpacer: { width: 44 },
  headerTitle: {
    ...typography.body,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  /* Frosted glass info bar */
  infoBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  infoBarItem: { flex: 1, alignItems: 'center' },
  infoBarValue: { color: '#FFFFFF', ...typography.score, fontWeight: '800' },
  infoBarLabel: {
    color: 'rgba(255,255,255,0.5)',
    ...typography.overline,
    fontWeight: '700',
    marginTop: 2,
  },
  infoBarSep: { width: 1, backgroundColor: 'rgba(255,255,255,0.15)' },

  /* Pending Banner */
  pendingBanner: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  pendingText: { ...typography.caption },

  /* Scout Panel */
  scoutPanel: {
    borderTopLeftRadius: spacing.lg,
    borderTopRightRadius: spacing.lg,
    marginTop: -12,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  scoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  scoutTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  scoutTitle: { ...typography.headline, fontWeight: '800' },
  filterBtn: {
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  scoutSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    height: 52,
    gap: spacing.sm,
    marginBottom: spacing.lg,
    borderWidth: 1,
  },
  scoutSearchInput: { flex: 1, ...typography.bodySmall, paddingVertical: 0 },
  scoutTabsScroll: {
    flexGrow: 0,
    marginBottom: spacing.md,
  },
  scoutTabBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
    borderWidth: 1,
  },
  scoutTabText: { ...typography.label, fontSize: 13, fontWeight: '700' },
  scoutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  scoutCard: {
    width: '48%',
    borderRadius: spacing.lg,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  watchlistBtn: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    zIndex: 1,
  },
  teamBadge: {
    position: 'absolute',
    top: 76,
    left: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  teamBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', fontFamily: fontFamily.displayExtraBold },
  scoutCardName: { ...typography.body, fontSize: 15, fontWeight: '800', marginTop: spacing.sm },
  scoutCardPos: { ...typography.overline, fontWeight: '600', marginTop: 2 },
  scoutCardStats: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    width: '100%',
  },
  scoutStat: { flex: 1, alignItems: 'center' },
  scoutStatLabel: { fontSize: 9, textTransform: 'uppercase', fontWeight: '700', fontFamily: fontFamily.bodySemiBold },
  scoutStatValue: { ...typography.score, fontWeight: '800', marginTop: 2 },

  /* History */
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
  },
  historyHeaderText: { ...typography.label },
  historyList: {
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: borderRadius.sm,
    borderBottomRightRadius: borderRadius.sm,
    overflow: 'hidden',
  },
  noHistoryText: { ...typography.bodySmall, fontSize: 13, padding: spacing.md, textAlign: 'center' },
  historyRow: { padding: spacing.sm, borderBottomWidth: 1 },
  historyDate: { ...typography.overline, textTransform: 'none', letterSpacing: 0 },
  historyTransfer: { ...typography.caption, marginTop: 2 },
  historyCost: { ...typography.labelSmall, fontSize: 11, textTransform: 'none', marginTop: 2 },

  /* Bottom Bar */
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  resetBtn: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    flex: 1,
    height: 52,
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  confirmBtnText: { ...typography.labelSmall, fontWeight: '800' },
  ptsBadge: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  ptsBadgeText: { ...typography.labelSmall, fontSize: 11, textTransform: 'none' },

  /* Skeleton / Error */
  skeletonWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  errorText: { ...typography.body, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  retryBtnText: { ...typography.label },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: spacing.lg,
    borderTopRightRadius: spacing.lg,
    maxHeight: '75%',
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: { ...typography.headlineSmall },
  modalSubtitle: { ...typography.bodySmall, marginTop: 2 },

  /* Picker */
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  pickerPlayerInfo: { flex: 1, gap: 1 },
  pickerPlayerName: { ...typography.label, fontSize: 13 },
  pickerPlayerTeam: { ...typography.overline, textTransform: 'none', letterSpacing: 0 },
  pickerPrice: { ...typography.labelSmall, textTransform: 'none', width: 44, textAlign: 'center' },
  addCircle: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPicker: { padding: spacing.xl, alignItems: 'center' },
  emptyPickerText: { ...typography.bodySmall, fontSize: 13 },
});

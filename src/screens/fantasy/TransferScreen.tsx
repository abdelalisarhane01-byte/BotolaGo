import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
  RefreshControl,
  TextInput,
  ImageBackground,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { typography, spacing, borderRadius } from '../../core/theme';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { isTransferWindowOpen } from '../../services/gameweekManager';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

const WATCHLIST_KEY = '@botolago_watchlist';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Transfers'>;

const PRIMARY = '#0055FF';
const GREEN = '#16a34a';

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
  const { user } = useAuth();
  const { players: allFantasyPlayers, loading: playersLoading } = useFantasyPlayers();

  const [currentSquadIds, setCurrentSquadIds] = useState<string[]>([]);
  const [freeTransfers, setFreeTransfers] = useState(1);
  const [currentGameweek, setCurrentGameweek] = useState(1);
  const [bank, setBank] = useState(0);
  const [wildcardAvailable, setWildcardAvailable] = useState(true);
  const [transferHistory, setTransferHistory] = useState<TransferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
        try { setWatchlistIds(new Set(JSON.parse(raw))); } catch {}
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
      const { data: chipRecords } = await supabase
        .from('fantasy_chips')
        .select('chip_type')
        .eq('user_id', user.id)
        .eq('chip_type', 'wildcard')
        .eq('season_id', BOTOLA_SEASON_ID);
      setWildcardAvailable((chipRecords?.length || 0) < 2);

      // Load transfer history
      const { data: historyData } = await supabase
        .from('fantasy_transfers')
        .select('*')
        .eq('user_id', user.id)
        .order('transferred_at', { ascending: false })
        .limit(50);
      setTransferHistory(historyData || []);
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadTeamData();
  }, [loadTeamData]);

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

  // Position groupings for pitch view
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

      Alert.alert(
        t('transfer.confirmTransfers'),
        `${t('transfer.playerOut')}: ${selectedOut.firstName} ${selectedOut.lastName}\n${t('transfer.playerIn')}: ${playerIn.firstName} ${playerIn.lastName}\n\n${t('transfer.cost')}: ${isFree ? 'FREE' : `${cost} ${t('common.pts')}`}`,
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
                Alert.alert(t('common.error'), e?.message || 'Failed to make transfer');
              }
            },
          },
        ],
      );
    },
    [selectedOut, user, currentSquadIds, transfersMadeThisGW, freeTransfers, currentGameweek, t],
  );

  const handleReset = useCallback(() => {
    Alert.alert(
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

  if (loading || playersLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.headerOverlay}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('fantasy.transfersHub')}</Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.centerContent}>
          <SkeletonLoader width="90%" height={60} />
          <SkeletonLoader width="90%" height={200} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  if (currentSquad.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.headerOverlay}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('fantasy.transfersHub')}</Text>
          <View style={{ width: 44 }} />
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: '#0f172a' }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 90 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FFFFFF" colors={['#FFFFFF']} />
        }
      >
        {/* 1. Header overlay */}
        <View style={styles.headerOverlay}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('fantasy.transfersHub')}</Text>
          <TouchableOpacity style={styles.headerBackBtn}>
            <Ionicons name="help-circle-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Frosted glass info bar */}
        <View style={styles.infoGlassBar}>
          <View style={styles.infoGlassItem}>
            <Text style={styles.infoGlassValue}>{remainingFreeTransfers}</Text>
            <Text style={styles.infoGlassLabel}>{t('fantasy.free')}</Text>
          </View>
          <View style={styles.infoGlassSep} />
          <View style={styles.infoGlassItem}>
            <Text style={[styles.infoGlassValue, pendingCost > 0 && { color: '#EF4444' }]}>
              {pendingCost > 0 ? `-${pendingCost}` : '0'}
            </Text>
            <Text style={styles.infoGlassLabel}>{t('fantasy.cost')}</Text>
          </View>
          <View style={styles.infoGlassSep} />
          <View style={styles.infoGlassItem}>
            <Text style={styles.infoGlassValue}>{bank.toFixed(1)}M</Text>
            <Text style={styles.infoGlassLabel}>{t('transfer.bank')}</Text>
          </View>
        </View>

        {/* Pending transfer banners */}
        {pendingTransfers.map((pt, i) => (
          <View key={i} style={styles.pendingBanner}>
            <Text style={styles.pendingText}>
              {t('transfer.out')}: {pt.out} {'\u2192'} {t('transfer.playerIn')}: {pt.in}
            </Text>
          </View>
        ))}

        {/* 2. Squad view with pitch */}
        <PitchView
          goalkeepers={[...gk, ...Array(2 - gk.length).fill(undefined)]}
          defenders={[...def, ...Array(5 - def.length).fill(undefined)]}
          midfielders={[...mid, ...Array(5 - mid.length).fill(undefined)]}
          forwards={[...fwd, ...Array(3 - fwd.length).fill(undefined)]}
          onPlayerPress={handleSelectOut}
          onEmptySlotPress={() => {}}
        />

        {/* 3. Scout panel */}
        <View style={[styles.scoutPanel, { backgroundColor: colors.background }]}>
          <View style={styles.scoutHeader}>
            <Text style={[styles.scoutTitle, { color: colors.text }]}>{t('fantasy.scout')}</Text>
            <TouchableOpacity>
              <Ionicons name="filter" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Scout search */}
          <View style={[styles.scoutSearch, { backgroundColor: colors.surface }]}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.scoutSearchInput, { color: colors.text }]}
              placeholder={t('fantasy.findYourNextStar')}
              placeholderTextColor={colors.textSecondary}
              value={scoutSearch}
              onChangeText={setScoutSearch}
              autoCorrect={false}
            />
          </View>

          {/* Scout tabs */}
          <View style={styles.scoutTabs}>
            {(['all', 'watchlist', 'history'] as ScoutTabType[]).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.scoutTabBtn,
                  scoutTab === tab && { backgroundColor: PRIMARY },
                ]}
                onPress={() => setScoutTab(tab)}
              >
                <Text style={[
                  styles.scoutTabText,
                  { color: colors.textSecondary },
                  scoutTab === tab && { color: '#FFFFFF' },
                ]}>
                  {tab === 'all' ? t('fantasy.allPlayers')
                    : tab === 'watchlist' ? t('fantasy.watchlist')
                    : t('fantasy.history')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Scout player grid - 2 columns */}
          <View style={styles.scoutGrid}>
            {scoutPlayers.map((player) => {
              const isWatched = watchlistIds.has(player.id);
              return (
                <TouchableOpacity
                  key={player.id}
                  style={[styles.scoutCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                  onPress={() => {
                    setSelectedOut(null);
                    if (selectedOut && player.position === selectedOut.position) {
                      handleConfirmTransfer(player);
                    }
                  }}
                  activeOpacity={0.7}
                >
                  <TouchableOpacity
                    style={styles.watchlistBtn}
                    onPress={() => toggleWatchlist(player.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name={isWatched ? 'star' : 'star-outline'}
                      size={16}
                      color={isWatched ? '#f59e0b' : colors.textSecondary}
                    />
                  </TouchableOpacity>
                  <PlayerPhoto
                    imageUrl={player.imagePath}
                    playerName={`${player.firstName} ${player.lastName}`}
                    size={64}
                    teamColor={player.team?.color}
                  />
                  <Text style={[styles.scoutCardName, { color: colors.text }]} numberOfLines={1}>
                    {player.lastName}
                  </Text>
                  <Text style={[styles.scoutCardPos, { color: colors.textSecondary }]}>
                    {player.position} {'\u2022'} {player.team.shortName}
                  </Text>
                  <View style={styles.scoutCardStats}>
                    <View style={styles.scoutStat}>
                      <Text style={[styles.scoutStatLabel, { color: colors.textSecondary }]}>Form</Text>
                      <Text style={[styles.scoutStatValue, { color: colors.text }]}>{player.rating}</Text>
                    </View>
                    <View style={styles.scoutStat}>
                      <Text style={[styles.scoutStatLabel, { color: colors.textSecondary }]}>{t('fantasy.price')}</Text>
                      <Text style={[styles.scoutStatValue, { color: colors.text }]}>{player.price.toFixed(1)}M</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Transfer History (collapsible) */}
          <TouchableOpacity
            style={[styles.historyHeader, { borderColor: colors.borderLight }]}
            onPress={() => setShowHistory(!showHistory)}
            activeOpacity={0.7}
          >
            <Text style={[styles.historyHeaderText, { color: colors.text }]}>{t('transfer.transferHistory')}</Text>
            <Ionicons
              name={showHistory ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>
          {showHistory && (
            <View style={[styles.historyList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              {transferHistory.length === 0 ? (
                <Text style={[styles.noHistoryText, { color: colors.text }]}>{t('transfer.noTransfers')}</Text>
              ) : (
                transferHistory.map((record) => (
                  <View key={record.id} style={[styles.historyRow, { borderBottomColor: colors.borderLight }]}>
                    <Text style={[styles.historyDate, { color: colors.textSecondary }]}>
                      {new Date(record.transferred_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </Text>
                    <Text style={[styles.historyTransfer, { color: colors.text }]}>
                      {t('transfer.out')}: {record.player_out_name} {'\u2192'} {t('transfer.playerIn')}: {record.player_in_name}
                    </Text>
                    <Text style={[styles.historyCost, { color: record.cost < 0 ? colors.error : '#4CAF50' }]}>
                      {record.cost === 0 ? 'FREE' : `${record.cost}${t('common.pts')}`}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* 4. Bottom bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
        <TouchableOpacity
          style={styles.resetBtn}
          onPress={handleReset}
          activeOpacity={0.7}
        >
          <Ionicons name="refresh" size={20} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.confirmBtn,
            { backgroundColor: pendingTransfers.length > 0 ? GREEN : '#9E9E9E' },
            pendingTransfers.length === 0 && { opacity: 0.5 },
          ]}
          disabled={pendingTransfers.length === 0}
          onPress={() => {
            Alert.alert(
              t('transfer.confirmTransfers'),
              pendingCost > 0
                ? `${t('common.confirm')} (-${pendingCost} ${t('common.pts')})`
                : `${t('common.confirm')} (${t('transfer.free', { defaultValue: 'Free' })})`,
            );
          }}
          activeOpacity={0.8}
        >
          <Text style={styles.confirmBtnText}>{t('fantasy.confirmTeam')}</Text>
          {pendingCost > 0 && (
            <View style={styles.ptsBadge}>
              <Text style={styles.ptsBadgeText}>-{pendingCost} {t('common.pts')}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Replacement Player Modal */}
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
              <TouchableOpacity onPress={() => { setShowReplacementModal(false); setSelectedOut(null); }}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={replacementPlayers}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.pickerRow, { borderBottomColor: colors.borderLight }]}
                  onPress={() => handleConfirmTransfer(item)}
                  activeOpacity={0.7}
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
                  <Text style={[styles.pickerPrice, { color: colors.text }]}>{item.price.toFixed(1)}M</Text>
                  <View style={styles.addCircle}>
                    <Ionicons name="add" size={18} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.emptyPicker}>
                  <Text style={[styles.emptyPickerText, { color: colors.text }]}>{t('players.noPlayersFound')}</Text>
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
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },

  /* 1. Header overlay */
  headerOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  headerBackBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  /* Frosted glass info bar */
  infoGlassBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  infoGlassItem: {
    flex: 1,
    alignItems: 'center',
  },
  infoGlassValue: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  infoGlassLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  infoGlassSep: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },

  /* Pending Banner */
  pendingBanner: {
    marginHorizontal: 16,
    marginBottom: 6,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0,85,255,0.15)',
  },
  pendingText: {
    color: '#93c5fd',
    fontSize: 12,
  },

  /* 3. Scout Panel */
  scoutPanel: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -12,
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  scoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  scoutTitle: {
    fontSize: 24,
    fontWeight: '700',
  },
  scoutSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
    marginBottom: 12,
  },
  scoutSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  scoutTabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  scoutTabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 9999,
  },
  scoutTabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  scoutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  scoutCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    position: 'relative',
  },
  watchlistBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  scoutCardName: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  scoutCardPos: {
    fontSize: 11,
    marginTop: 2,
  },
  scoutCardStats: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 10,
  },
  scoutStat: {
    alignItems: 'center',
  },
  scoutStatLabel: {
    fontSize: 10,
    textTransform: 'uppercase',
  },
  scoutStatValue: {
    fontSize: 14,
    fontWeight: '700',
  },

  /* History */
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  historyHeaderText: { fontSize: 14, fontWeight: '600' },
  historyList: {
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    overflow: 'hidden',
  },
  noHistoryText: { fontSize: 13, opacity: 0.5, padding: 16, textAlign: 'center' },
  historyRow: {
    padding: 10,
    borderBottomWidth: 1,
  },
  historyDate: { fontSize: 10, opacity: 0.5 },
  historyTransfer: { fontSize: 12, marginTop: 2 },
  historyCost: { fontSize: 11, fontWeight: '600', marginTop: 2 },

  /* 4. Bottom Bar */
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  resetBtn: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  ptsBadge: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ptsBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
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
  modalSubtitle: { ...typography.bodySmall, opacity: 0.5, marginTop: 2 },

  /* Picker */
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  pickerPlayerInfo: { flex: 1, gap: 1 },
  pickerPlayerName: { fontSize: 13, fontWeight: '600' },
  pickerPlayerTeam: { fontSize: 10, opacity: 0.5 },
  pickerPrice: { fontSize: 12, fontWeight: '600', width: 44, textAlign: 'center' },
  addCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPicker: { padding: 32, alignItems: 'center' },
  emptyPickerText: { fontSize: 13, opacity: 0.5 },
});

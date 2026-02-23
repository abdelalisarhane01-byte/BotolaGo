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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { PitchView } from '../../components/fantasy/PitchView';
import { RatingBadge } from '../../components/common/RatingBadge';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { isTransferWindowOpen } from '../../services/gameweekProcessor';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Transfers'>;
type ViewMode = 'squad' | 'list';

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
  const [viewMode, setViewMode] = useState<ViewMode>('squad');
  const [pendingTransfers, setPendingTransfers] = useState<{ out: string; in: string }[]>([]);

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
        <Header title={t('transfer.title')} showBack onBack={() => navigation.goBack()} />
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
        <Header title={t('transfer.title')} showBack onBack={() => navigation.goBack()} />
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header with Reset */}
      <View style={[styles.headerRow, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('transfer.title')}</Text>
        <TouchableOpacity onPress={handleReset}>
          <Text style={{ color: colors.error, fontWeight: '600', fontSize: 14 }}>{t('common.reset')}</Text>
        </TouchableOpacity>
      </View>

      {/* INFO BAR (4 items) */}
      <View style={[styles.infoBar, { backgroundColor: colors.surface }]}>
        <View style={styles.infoItem}>
          <Text style={[styles.infoValue, { color: colors.text }]}>{remainingFreeTransfers}</Text>
          <Text style={[styles.infoLabel, { color: colors.textSecondary || colors.text }]}>{t('transfer.freeTransfers')}</Text>
        </View>
        <View style={[styles.infoDivider, { backgroundColor: colors.borderLight }]} />
        <View style={styles.infoItem}>
          <Text style={[styles.infoValue, { color: wildcardAvailable ? '#4CAF50' : '#9E9E9E' }]}>
            {wildcardAvailable ? t('transfer.available') : t('transfer.used')}
          </Text>
          <Text style={[styles.infoLabel, { color: colors.textSecondary || colors.text }]}>{t('chips.wildcard')}</Text>
        </View>
        <View style={[styles.infoDivider, { backgroundColor: colors.borderLight }]} />
        <View style={styles.infoItem}>
          <Text style={[styles.infoValue, { color: pendingCost > 0 ? colors.error : colors.text }]}>
            {pendingCost > 0 ? `-${pendingCost} ${t('common.pts')}` : '0'}
          </Text>
          <Text style={[styles.infoLabel, { color: colors.textSecondary || colors.text }]}>{t('transfer.cost')}</Text>
        </View>
        <View style={[styles.infoDivider, { backgroundColor: colors.borderLight }]} />
        <View style={styles.infoItem}>
          <Text style={[styles.infoValue, { color: colors.text }]}>{bank.toFixed(1)}M</Text>
          <Text style={[styles.infoLabel, { color: colors.textSecondary || colors.text }]}>{t('transfer.bank')}</Text>
        </View>
      </View>

      {/* VIEW TOGGLE */}
      <View style={[styles.viewToggle, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.viewToggleBtn, viewMode === 'squad' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 }]}
          onPress={() => setViewMode('squad')}
        >
          <Text style={[styles.viewToggleText, { color: colors.text }, viewMode === 'squad' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('transfer.squadView')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.viewToggleBtn, viewMode === 'list' && { borderBottomColor: colors.primaryAccent, borderBottomWidth: 2 }]}
          onPress={() => setViewMode('list')}
        >
          <Text style={[styles.viewToggleText, { color: colors.text }, viewMode === 'list' && { color: colors.primaryAccent, opacity: 1 }]}>
            {t('transfer.listView')}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
      >
        {/* Pending transfer banners */}
        {pendingTransfers.map((pt, i) => (
          <View key={i} style={[styles.pendingBanner, { backgroundColor: colors.primaryAccent + '15' }]}>
            <Text style={[styles.pendingText, { color: colors.primaryAccent }]}>
              {t('transfer.out')}: {pt.out} {'\u2192'} {t('transfer.playerIn')}: {pt.in}
            </Text>
          </View>
        ))}

        {/* Squad or List View */}
        {viewMode === 'squad' ? (
          <PitchView
            goalkeepers={[...gk, ...Array(2 - gk.length).fill(undefined)]}
            defenders={[...def, ...Array(5 - def.length).fill(undefined)]}
            midfielders={[...mid, ...Array(5 - mid.length).fill(undefined)]}
            forwards={[...fwd, ...Array(3 - fwd.length).fill(undefined)]}
            onPlayerPress={handleSelectOut}
            onEmptySlotPress={() => {}}
          />
        ) : (
          <View style={[styles.listContainer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            {currentSquad.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.listRow,
                  { borderBottomColor: colors.borderLight },
                  selectedOut?.id === p.id && { backgroundColor: colors.error + '10' },
                ]}
                onPress={() => handleSelectOut(p)}
                activeOpacity={0.7}
              >
                <View style={[styles.posBadge, { backgroundColor: posColor(p.position) }]}>
                  <Text style={styles.posText}>{p.position}</Text>
                </View>
                <View style={styles.listPlayerInfo}>
                  <Text style={[styles.listPlayerName, { color: colors.text }]} numberOfLines={1}>
                    {p.firstName.charAt(0)}. {p.lastName}
                  </Text>
                  <Text style={[styles.listPlayerTeam, { color: colors.textSecondary || colors.text }]}>
                    {p.team.shortName}
                  </Text>
                </View>
                <Text style={[styles.listPrice, { color: colors.text }]}>{p.price.toFixed(1)}M</Text>
                <Ionicons name="remove-circle" size={20} color={colors.error} />
              </TouchableOpacity>
            ))}
          </View>
        )}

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
                  <Text style={[styles.historyDate, { color: colors.textSecondary || colors.text }]}>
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
      </ScrollView>

      {/* BOTTOM BAR */}
      <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[
            styles.confirmBtn,
            { backgroundColor: pendingTransfers.length > 0 ? '#4CAF50' : '#9E9E9E' },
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
          <Text style={styles.confirmBtnText}>
            {pendingCost > 0
              ? `${t('transfer.confirmTransfers')} (-${pendingCost} ${t('common.pts')})`
              : `${t('transfer.confirmTransfers')} (${t('transfer.free', { defaultValue: 'Free' })})`}
          </Text>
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
                <Text style={[styles.modalSubtitle, { color: colors.textSecondary || colors.text }]}>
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
                  <View style={[styles.posBadge, { backgroundColor: posColor(item.position) }]}>
                    <Text style={styles.posText}>{item.position}</Text>
                  </View>
                  <View style={styles.pickerPlayerInfo}>
                    <Text style={[styles.pickerPlayerName, { color: colors.text }]}>
                      {item.firstName} {item.lastName}
                    </Text>
                    <Text style={[styles.pickerPlayerTeam, { color: colors.textSecondary || colors.text }]}>
                      {item.team.shortName}
                    </Text>
                  </View>
                  <RatingBadge rating={item.rating} size="sm" />
                  <Text style={[styles.pickerPrice, { color: colors.text }]}>{item.price.toFixed(1)}M</Text>
                  <Ionicons name="add-circle" size={22} color="#4CAF50" />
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

function posColor(pos: string): string {
  switch (pos) {
    case 'GKP': return '#FFB300';
    case 'DEF': return '#43A047';
    case 'MID': return '#1E88E5';
    case 'FWD': return '#E53935';
    default: return '#9E9E9E';
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },

  /* Header */
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  backBtn: { minWidth: 44, minHeight: 44, justifyContent: 'center' },
  headerTitle: { ...typography.headlineSmall, flex: 1, textAlign: 'center' },

  /* Info Bar */
  infoBar: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
  },
  infoItem: { flex: 1, alignItems: 'center' },
  infoValue: { ...typography.label, fontSize: 14 },
  infoLabel: { ...typography.bodySmall, fontSize: 10, opacity: 0.6, marginTop: 2 },
  infoDivider: { width: 1 },

  /* View Toggle */
  viewToggle: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  viewToggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  viewToggleText: { ...typography.label, fontSize: 14, opacity: 0.5 },

  /* Pending Banner */
  pendingBanner: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  pendingText: { ...typography.bodySmall, fontSize: 12 },

  /* List View */
  listContainer: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  listPlayerInfo: { flex: 1, gap: 1 },
  listPlayerName: { ...typography.label, fontSize: 13 },
  listPlayerTeam: { ...typography.bodySmall, fontSize: 11, opacity: 0.5 },
  listPrice: { ...typography.label, fontSize: 13, width: 48, textAlign: 'center' },

  /* History */
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: borderRadius.md,
  },
  historyHeaderText: { ...typography.label, fontSize: 14 },
  historyList: {
    marginHorizontal: spacing.md,
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: borderRadius.md,
    borderBottomRightRadius: borderRadius.md,
    overflow: 'hidden',
  },
  noHistoryText: { ...typography.body, opacity: 0.5, padding: spacing.lg, textAlign: 'center' },
  historyRow: {
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  historyDate: { ...typography.bodySmall, fontSize: 10, opacity: 0.5 },
  historyTransfer: { ...typography.bodySmall, fontSize: 12, marginTop: 2 },
  historyCost: { ...typography.label, fontSize: 11, marginTop: 2 },

  /* Bottom Bar */
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.md,
    borderTopWidth: 1,
  },
  confirmBtn: {
    height: 48,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { ...typography.label, fontSize: 16, color: '#FFFFFF' },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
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
  posBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 3 },
  posText: { ...typography.labelSmall, fontSize: 9, textTransform: 'none', color: '#FFFFFF' },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  pickerPlayerInfo: { flex: 1, gap: 1 },
  pickerPlayerName: { ...typography.label, fontSize: 14 },
  pickerPlayerTeam: { ...typography.bodySmall, opacity: 0.5, fontSize: 12 },
  pickerPrice: { ...typography.label, fontSize: 13, width: 48, textAlign: 'center' },
  emptyPicker: { padding: spacing.xxl, alignItems: 'center' },
  emptyPickerText: { ...typography.body, opacity: 0.5 },
});

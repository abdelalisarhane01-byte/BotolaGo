import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import { RatingBadge } from '../../components/common/RatingBadge';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { isTransferWindowOpen } from '../../services/gameweekProcessor';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Transfers'>;

interface TransferRecord {
  id: string;
  player_out_id: string;
  player_out_name: string;
  player_in_id: string;
  player_in_name: string;
  gameweek: number;
  cost: number; // 0 for free, -4 for paid
  created_at: string;
}

const MAX_FREE_TRANSFERS = 5;
const TRANSFER_POINT_COST = -4;

export function TransferScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { players: allFantasyPlayers, loading: playersLoading } = useFantasyPlayers();

  const [currentSquadIds, setCurrentSquadIds] = useState<string[]>([]);
  const [freeTransfers, setFreeTransfers] = useState(1);
  const [currentGameweek, setCurrentGameweek] = useState(1);
  const [transferHistory, setTransferHistory] = useState<TransferRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Store the original squad IDs so we can reset pending transfers
  const originalSquadIdsRef = useRef<string[]>([]);

  // Transfer flow state
  const [selectedOut, setSelectedOut] = useState<FantasyPlayer | null>(null);
  const [showReplacementModal, setShowReplacementModal] = useState(false);
  const [transfersMadeThisGW, setTransfersMadeThisGW] = useState(0);
  const [showHistory, setShowHistory] = useState(false);

  // Transfer window state
  const [windowOpen, setWindowOpen] = useState(true);
  const [windowDeadline, setWindowDeadline] = useState<Date | null>(null);

  // Load user's fantasy team from Supabase
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    loadTeamData();
  }, [user]);

  async function loadTeamData() {
    try {
      setLoading(true);

      // Load fantasy team
      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (teamData) {
        const rawIds = teamData.player_ids || [];
        const ids = rawIds.map((id: number) => String(id));
        setCurrentSquadIds(ids);
        // Store the original squad on first load so reset works
        if (originalSquadIdsRef.current.length === 0) {
          originalSquadIdsRef.current = ids;
        }
        setFreeTransfers(Math.min(teamData.free_transfers || 1, MAX_FREE_TRANSFERS));
        setCurrentGameweek(teamData.current_gameweek || 1);
      }

      // Check transfer window
      try {
        const windowStatus = await isTransferWindowOpen();
        setWindowOpen(windowStatus.open);
        setWindowDeadline(windowStatus.deadline);
      } catch {
        // Default to open if check fails
        setWindowOpen(true);
      }

      // Load transfer history
      const { data: historyData } = await supabase
        .from('fantasy_transfers')
        .select('*')
        .eq('user_id', user?.id)
        .order('transferred_at', { ascending: false })
        .limit(50);

      if (historyData) {
        setTransferHistory(historyData);
      }
    } catch (e: any) {
      console.warn('Failed to load transfer data:', e?.message);
    } finally {
      setLoading(false);
    }
  }

  const currentSquad = useMemo(() => {
    return currentSquadIds
      .map((id) => allFantasyPlayers.find((p) => p.id === id))
      .filter(Boolean) as FantasyPlayer[];
  }, [currentSquadIds, allFantasyPlayers]);

  const pendingCost = useMemo(() => {
    const paidTransfers = Math.max(0, transfersMadeThisGW - freeTransfers);
    return paidTransfers * TRANSFER_POINT_COST;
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

  const handleSelectOut = useCallback((player: FantasyPlayer) => {
    setSelectedOut(player);
    setShowReplacementModal(true);
  }, []);

  const handleConfirmTransfer = useCallback(
    async (playerIn: FantasyPlayer) => {
      if (!selectedOut || !user) return;

      // Check deadline before proceeding
      if (!windowOpen) {
        Alert.alert(
          t('transfer.windowClosed', { defaultValue: 'Transfer Window Closed' }),
          t('transfer.windowClosedMsg', { defaultValue: `The transfer deadline has passed for Gameweek ${currentGameweek}.` })
        );
        return;
      }

      const isFree = transfersMadeThisGW < freeTransfers;
      const cost = isFree ? 0 : TRANSFER_POINT_COST;

      Alert.alert(
        t('transfer.confirmTransfers', { defaultValue: 'Confirm Transfer' }),
        `${t('transfer.playerOut')}: ${selectedOut.firstName} ${selectedOut.lastName}\n${t('transfer.playerIn')}: ${playerIn.firstName} ${playerIn.lastName}\n\n${t('transfer.cost')}: ${isFree ? 'FREE' : `${cost} ${t('common.pts')}`}`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('common.confirm'),
            onPress: async () => {
              try {
                // Update squad
                const newSquadIds = currentSquadIds
                  .filter((id) => id !== selectedOut.id)
                  .concat(playerIn.id);

                // Save to Supabase (convert string IDs to integers for DB)
                const newPlayerIds = newSquadIds.map((id) => Number(id));
                const { error: updateError } = await supabase
                  .from('fantasy_teams')
                  .update({ player_ids: newPlayerIds })
                  .eq('user_id', user.id);
                if (updateError) throw updateError;

                // Log transfer
                const { error: transferError } = await supabase.from('fantasy_transfers').insert({
                  user_id: user.id,
                  player_out_id: Number(selectedOut.id),
                  player_out_name: `${selectedOut.firstName} ${selectedOut.lastName}`,
                  player_in_id: Number(playerIn.id),
                  player_in_name: `${playerIn.firstName} ${playerIn.lastName}`,
                  gameweek: currentGameweek,
                  cost,
                  is_free: isFree,
                  season_id: 26027,
                });
                if (transferError) throw transferError;

                setCurrentSquadIds(newSquadIds);
                setTransfersMadeThisGW((prev) => prev + 1);
                setShowReplacementModal(false);
                setSelectedOut(null);

                // Reload history
                loadTeamData();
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

  if (loading || playersLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('transfer.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('common.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (currentSquad.length === 0) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('transfer.title')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.centerContent}>
          <Ionicons name="swap-horizontal-outline" size={64} color={colors.border} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('fantasy.noTeam')}</Text>
          <Text style={[styles.emptySubtitle, { color: colors.text }]}>
            {t('transfer.createFirst', { defaultValue: 'Create your team first before making transfers' })}
          </Text>
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: colors.primaryAccent }]}
            onPress={() => navigation.navigate('CreateTeam')}
          >
            <Text style={[styles.ctaButtonText, { color: colors.textWhite }]}>{t('fantasy.editTeam')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        title={t('transfer.title')}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <View style={styles.headerActions}>
            {transfersMadeThisGW > 0 && (
              <TouchableOpacity
                onPress={() => {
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
                        },
                      },
                    ],
                  );
                }}
                style={[styles.resetButton, { backgroundColor: colors.error + '12', borderColor: colors.error + '30' }]}
              >
                <Ionicons name="refresh-outline" size={16} color={colors.error} />
                <Text style={[styles.resetButtonText, { color: colors.error }]}>{t('common.reset')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setShowHistory(!showHistory)}>
              <Ionicons
                name={showHistory ? 'people-outline' : 'time-outline'}
                size={22}
                color={colors.primaryAccent}
              />
            </TouchableOpacity>
          </View>
        }
      />

      {!showHistory ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Transfer Info Banner */}
          <View style={[styles.infoBanner, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
            <View style={styles.infoItem}>
              <Text style={[styles.infoValue, { color: colors.primaryDark }]}>{remainingFreeTransfers}</Text>
              <Text style={[styles.infoLabel, { color: colors.text }]}>{t('transfer.freeTransfers')}</Text>
            </View>
            <View style={[styles.infoDivider, { backgroundColor: colors.borderLight }]} />
            <View style={styles.infoItem}>
              <Text style={[styles.infoValue, { color: pendingCost < 0 ? colors.error : colors.primaryDark }]}>
                {pendingCost === 0 ? '0' : pendingCost}
              </Text>
              <Text style={[styles.infoLabel, { color: colors.text }]}>{t('transfer.cost', { defaultValue: 'Point Cost' })}</Text>
            </View>
            <View style={[styles.infoDivider, { backgroundColor: colors.borderLight }]} />
            <View style={styles.infoItem}>
              <Text style={[styles.infoValue, { color: colors.primaryDark }]}>GW {currentGameweek}</Text>
              <Text style={[styles.infoLabel, { color: colors.text }]}>{t('fantasy.gameweek')}</Text>
            </View>
          </View>

          {/* Transfer Window Closed Banner */}
          {!windowOpen && (
            <View style={[styles.rulesCard, { backgroundColor: colors.error + '10', borderColor: colors.error + '30' }]}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.error} />
              <Text style={[styles.rulesText, { color: colors.error }]}>
                {t('transfer.windowClosed', { defaultValue: 'Transfer Window Closed' })}
                {windowDeadline ? ` — ${t('transfer.deadlinePassed', { defaultValue: 'Deadline was' })} ${windowDeadline.toLocaleString()}` : ''}
              </Text>
            </View>
          )}

          {/* Transfer Rules */}
          <View style={[styles.rulesCard, { backgroundColor: colors.primaryAccent + '10', borderColor: colors.primaryAccent + '20' }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primaryAccent} />
            <Text style={[styles.rulesText, { color: colors.text }]}>
              {freeTransfers} {t('transfer.freeTransfers').toLowerCase()}{freeTransfers !== 1 ? '' : ''} (max {MAX_FREE_TRANSFERS}).
              {' '}{t('transfer.extraCost', { defaultValue: `Extra transfers cost ${Math.abs(TRANSFER_POINT_COST)} points each.` })}
            </Text>
          </View>

          {/* Instruction */}
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('transfer.tapToTransfer', { defaultValue: 'Tap a player to transfer out' })}
          </Text>

          {/* Current Squad */}
          <View style={[styles.squadList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <View style={[styles.squadHeader, { backgroundColor: colors.background, borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.squadHeaderText, { flex: 1, color: colors.text }]}>{t('players.title', { defaultValue: 'Player' })}</Text>
              <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('players.position', { defaultValue: 'Pos' })}</Text>
              <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('fantasy.price', { defaultValue: 'Price' })}</Text>
              <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('fantasy.rating', { defaultValue: 'Rtg' })}</Text>
              <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('transfer.out', { defaultValue: 'Out' })}</Text>
            </View>
            {currentSquad.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.squadRow,
                  { borderBottomColor: colors.borderLight },
                  selectedOut?.id === p.id && { backgroundColor: colors.error + '10' },
                ]}
                onPress={() => handleSelectOut(p)}
                activeOpacity={0.7}
              >
                <View style={styles.squadPlayerInfo}>
                  <View style={[styles.posBadge, { backgroundColor: posColor(p.position) }]}>
                    <Text style={[styles.posText, { color: colors.textWhite }]}>{p.position}</Text>
                  </View>
                  <Text style={[styles.squadPlayerName, { color: colors.text }]} numberOfLines={1}>
                    {p.firstName.charAt(0)}. {p.lastName}
                  </Text>
                  <Text style={[styles.squadPlayerTeam, { color: colors.text }]}>{p.team.shortName}</Text>
                </View>
                <Text style={[styles.squadCell, { color: colors.text }]}>{p.position}</Text>
                <Text style={[styles.squadCell, { color: colors.text }]}>{p.price.toFixed(1)}</Text>
                <View style={styles.ratingCell}>
                  <RatingBadge rating={p.rating} size="sm" />
                </View>
                <View style={styles.transferOutCell}>
                  <Ionicons name="remove-circle" size={20} color={colors.error} />
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>
      ) : (
        /* Transfer History */
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('transfer.transferHistory')}</Text>
          {transferHistory.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Ionicons name="document-text-outline" size={48} color={colors.border} />
              <Text style={[styles.emptyHistoryText, { color: colors.text }]}>{t('transfer.noTransfers')}</Text>
            </View>
          ) : (
            <View style={[styles.historyList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              {transferHistory.map((record) => (
                <View key={record.id} style={[styles.historyRow, { borderBottomColor: colors.borderLight }]}>
                  <View style={[styles.historyGwBadge, { backgroundColor: colors.primaryDark }]}>
                    <Text style={[styles.historyGwText, { color: colors.textWhite }]}>GW{record.gameweek}</Text>
                  </View>
                  <View style={styles.historyDetails}>
                    <View style={styles.historyTransfer}>
                      <Ionicons name="arrow-up" size={14} color={colors.success} />
                      <Text style={[styles.historyPlayerName, { color: colors.text }]}>{record.player_in_name}</Text>
                    </View>
                    <View style={styles.historyTransfer}>
                      <Ionicons name="arrow-down" size={14} color={colors.error} />
                      <Text style={[styles.historyPlayerName, { color: colors.text }]}>{record.player_out_name}</Text>
                    </View>
                  </View>
                  <Text style={[styles.historyCost, { color: record.cost < 0 ? colors.error : colors.success }]}>
                    {record.cost === 0 ? 'FREE' : `${record.cost}${t('common.pts')}`}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}

      {/* Replacement Player Modal */}
      <Modal visible={showReplacementModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{t('transfer.replace', { defaultValue: 'Replace' })} {selectedOut?.lastName}</Text>
                <Text style={[styles.modalSubtitle, { color: colors.text }]}>
                  {selectedOut?.position} - {selectedOut?.team.shortName} - {selectedOut?.price.toFixed(1)}m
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
                    <Text style={[styles.posText, { color: colors.textWhite }]}>{item.position}</Text>
                  </View>
                  <View style={styles.pickerPlayerInfo}>
                    <Text style={[styles.pickerPlayerName, { color: colors.text }]}>
                      {item.firstName} {item.lastName}
                    </Text>
                    <Text style={[styles.pickerPlayerTeam, { color: colors.text }]}>{item.team.shortName}</Text>
                  </View>
                  <View style={styles.ratingCell}>
                    <RatingBadge rating={item.rating} size="sm" />
                  </View>
                  <Text style={[styles.pickerStat, { color: colors.text }]}>{item.price.toFixed(1)}m</Text>
                  <Ionicons name="add-circle" size={22} color={colors.success} />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.emptyPicker}>
                  <Text style={[styles.emptyPickerText, { color: colors.text }]}>{t('players.noPlayersFound', { defaultValue: 'No replacement players available' })}</Text>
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
    gap: spacing.md,
    padding: spacing.lg,
  },
  loadingText: {
    ...typography.body,
    opacity: 0.6,
  },
  emptyTitle: {
    ...typography.headline,
    marginTop: spacing.sm,
  },
  emptySubtitle: {
    ...typography.body,
    opacity: 0.5,
    textAlign: 'center',
  },
  ctaButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.md,
  },
  ctaButtonText: {
    ...typography.label,
  },
  infoBanner: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  infoItem: {
    flex: 1,
    alignItems: 'center',
  },
  infoValue: {
    ...typography.headline,
    fontSize: 18,
  },
  infoLabel: {
    ...typography.labelSmall,
    opacity: 0.5,
    textTransform: 'none',
    fontSize: 11,
    marginTop: 2,
  },
  infoDivider: {
    width: 1,
  },
  rulesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  rulesText: {
    ...typography.bodySmall,
    flex: 1,
    fontSize: 12,
  },
  sectionTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: 16,
  },
  squadList: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  squadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  squadHeaderText: {
    ...typography.labelSmall,
    opacity: 0.5,
    width: 40,
    textAlign: 'center',
    textTransform: 'none',
    fontSize: 10,
  },
  squadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  squadPlayerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  squadPlayerName: {
    ...typography.label,
    fontSize: 13,
  },
  squadPlayerTeam: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 10,
  },
  squadCell: {
    ...typography.bodySmall,
    width: 40,
    textAlign: 'center',
    fontSize: 12,
  },
  ratingCell: {
    width: 40,
    alignItems: 'center',
  },
  transferOutCell: {
    width: 40,
    alignItems: 'center',
  },
  posBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
  },
  posText: {
    ...typography.labelSmall,
    fontSize: 9,
    textTransform: 'none',
  },

  // History
  emptyHistory: {
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyHistoryText: {
    ...typography.body,
    opacity: 0.5,
  },
  historyList: {
    marginHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  historyGwBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.sm,
  },
  historyGwText: {
    ...typography.labelSmall,
    fontSize: 10,
    textTransform: 'none',
  },
  historyDetails: {
    flex: 1,
    gap: 2,
  },
  historyTransfer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyPlayerName: {
    ...typography.bodySmall,
    fontSize: 13,
  },
  historyCost: {
    ...typography.label,
    fontSize: 12,
  },

  // Modal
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
  modalTitle: {
    ...typography.headlineSmall,
  },
  modalSubtitle: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: 2,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  pickerPlayerInfo: {
    flex: 1,
    gap: 1,
  },
  pickerPlayerName: {
    ...typography.label,
    fontSize: 14,
  },
  pickerPlayerTeam: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 12,
  },
  pickerStat: {
    ...typography.label,
    fontSize: 13,
    width: 48,
    textAlign: 'center',
  },
  emptyPicker: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  emptyPickerText: {
    ...typography.body,
    opacity: 0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  resetButtonText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontSize: 11,
  },
  bottomSpacer: { height: spacing.xxl },
});

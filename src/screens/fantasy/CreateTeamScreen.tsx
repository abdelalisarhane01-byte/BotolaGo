import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { PitchView } from '../../components/fantasy/PitchView';
import { typography, spacing, borderRadius } from '../../core/theme';
import { RatingBadge } from '../../components/common/RatingBadge';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_TEAMS } from '../../data/teams';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'CreateTeam'>;

const POSITION_LIMITS: Record<FantasyPosition, number> = { GKP: 2, DEF: 5, MID: 5, FWD: 3 };
const POSITION_TABS: (FantasyPosition | 'ALL')[] = ['ALL', 'GKP', 'DEF', 'MID', 'FWD'];
const MAX_BUDGET = 100;
const MAX_PER_TEAM = 3;

type SortOption = 'price_desc' | 'price_asc' | 'name_asc' | 'name_desc';

export function CreateTeamScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { players: allFantasyPlayers, loading, error } = useFantasyPlayers();
  const [saving, setSaving] = useState(false);

  const [squadIds, setSquadIds] = useState<string[]>([]);

  // Load existing squad from Supabase on mount
  useEffect(() => {
    if (!user || allFantasyPlayers.length === 0) return;
    (async () => {
      try {
        const { data: teamData } = await supabase
          .from('fantasy_teams')
          .select('player_ids')
          .eq('user_id', user.id)
          .single();
        if (teamData?.player_ids && teamData.player_ids.length > 0) {
          setSquadIds(teamData.player_ids.map((id: number) => String(id)));
        }
      } catch {
        // No existing team — start fresh
      }
    })();
  }, [user, allFantasyPlayers.length]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerPosition, setPickerPosition] = useState<FantasyPosition | null>(null);

  // Filter/sort state for modal
  const [filterTab, setFilterTab] = useState<FantasyPosition | 'ALL'>('ALL');
  const [filterTeamId, setFilterTeamId] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('price_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTeamFilter, setShowTeamFilter] = useState(false);

  const squad = useMemo(
    () => squadIds.map((id) => allFantasyPlayers.find((p) => p.id === id)).filter(Boolean) as FantasyPlayer[],
    [squadIds, allFantasyPlayers],
  );

  const positionCounts = useMemo(() => {
    const counts: Record<FantasyPosition, number> = { GKP: 0, DEF: 0, MID: 0, FWD: 0 };
    squad.forEach((p) => { counts[p.position]++; });
    return counts;
  }, [squad]);

  const teamCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    squad.forEach((p) => {
      counts[p.team.id] = (counts[p.team.id] || 0) + 1;
    });
    return counts;
  }, [squad]);

  const gk = useMemo(() => {
    const filled = squad.filter((p) => p.position === 'GKP');
    const empty = Array(POSITION_LIMITS.GKP - filled.length).fill(undefined);
    return [...filled, ...empty];
  }, [squad]);

  const def = useMemo(() => {
    const filled = squad.filter((p) => p.position === 'DEF');
    const empty = Array(POSITION_LIMITS.DEF - filled.length).fill(undefined);
    return [...filled, ...empty];
  }, [squad]);

  const mid = useMemo(() => {
    const filled = squad.filter((p) => p.position === 'MID');
    const empty = Array(POSITION_LIMITS.MID - filled.length).fill(undefined);
    return [...filled, ...empty];
  }, [squad]);

  const fwd = useMemo(() => {
    const filled = squad.filter((p) => p.position === 'FWD');
    const empty = Array(POSITION_LIMITS.FWD - filled.length).fill(undefined);
    return [...filled, ...empty];
  }, [squad]);

  const totalCost = squad.reduce((sum, p) => sum + p.price, 0);
  const bank = MAX_BUDGET - totalCost;
  const isComplete = squadIds.length === 15;

  const handleRemovePlayer = useCallback((player: FantasyPlayer) => {
    setSquadIds((prev) => prev.filter((id) => id !== player.id));
  }, []);

  const handleAddPlayer = useCallback((player: FantasyPlayer) => {
    setSquadIds((prev) => [...prev, player.id]);
    setPickerVisible(false);
    setPickerPosition(null);
  }, []);

  const openPicker = useCallback((position: FantasyPosition) => {
    setPickerPosition(position);
    setFilterTab(position);
    setPickerVisible(true);
    setSearchQuery('');
    setFilterTeamId(null);
  }, []);

  const openPickerAll = useCallback(() => {
    setPickerPosition(null);
    setFilterTab('ALL');
    setPickerVisible(true);
    setSearchQuery('');
    setFilterTeamId(null);
  }, []);

  // Available players for the modal — filtered and sorted
  const availablePlayers = useMemo(() => {
    let players = allFantasyPlayers.filter((p) => !squadIds.includes(p.id));

    // Position filter
    const activeFilter = pickerPosition || (filterTab !== 'ALL' ? filterTab : null);
    if (activeFilter) {
      players = players.filter((p) => p.position === activeFilter);
    }

    // Team filter
    if (filterTeamId) {
      players = players.filter((p) => p.team.id === filterTeamId);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      players = players.filter(
        (p) =>
          p.lastName.toLowerCase().includes(q) ||
          p.firstName.toLowerCase().includes(q) ||
          p.team.shortName.toLowerCase().includes(q),
      );
    }

    // Sort
    switch (sortOption) {
      case 'price_desc':
        players.sort((a, b) => b.price - a.price);
        break;
      case 'price_asc':
        players.sort((a, b) => a.price - b.price);
        break;
      case 'name_asc':
        players.sort((a, b) => a.lastName.localeCompare(b.lastName));
        break;
      case 'name_desc':
        players.sort((a, b) => b.lastName.localeCompare(a.lastName));
        break;
    }

    return players;
  }, [allFantasyPlayers, squadIds, pickerPosition, filterTab, filterTeamId, sortOption, searchQuery]);

  const canAddPlayer = useCallback(
    (player: FantasyPlayer): boolean => {
      if (squadIds.length >= 15) return false;
      if (positionCounts[player.position] >= POSITION_LIMITS[player.position]) return false;
      if ((teamCounts[player.team.id] || 0) >= MAX_PER_TEAM) return false;
      if (totalCost + player.price > MAX_BUDGET) return false;
      return true;
    },
    [squadIds.length, positionCounts, teamCounts, totalCost],
  );

  const handleSaveSquad = useCallback(async () => {
    if (!user || !isComplete) return;
    setSaving(true);
    try {
      const playerIdsInt = squadIds.map((id) => Number(id));
      const { error: saveError } = await supabase
        .from('fantasy_teams')
        .update({ player_ids: playerIdsInt, bank: Math.round(bank * 10) / 10 })
        .eq('user_id', user.id);
      if (saveError) throw saveError;
      Alert.alert(
        t('fantasy.squadSaved', { defaultValue: 'Squad Saved!' }),
        t('fantasy.squadSavedMsg', { defaultValue: 'Your 15-player squad has been saved.' }),
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (e: any) {
      Alert.alert(t('common.error'), e?.message || 'Failed to save squad');
    } finally {
      setSaving(false);
    }
  }, [user, squadIds, isComplete, bank, navigation, t]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('fantasy.editTeam')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('common.loading')}</Text>
          <Text style={[styles.loadingSubText, { color: colors.text }]}>{t('players.loadingPlayers')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('fantasy.editTeam')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header
        title={t('fantasy.editTeam')}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity onPress={openPickerAll}>
            <Ionicons name="search" size={24} color={colors.primaryAccent} />
          </TouchableOpacity>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Status Bar */}
        <View style={[styles.statusBar, { backgroundColor: colors.success + '15' }]}>
          <View style={[styles.statusIndicator, { backgroundColor: isComplete ? colors.success : colors.warning }]} />
          <Text style={[styles.statusText, { color: isComplete ? colors.success : colors.warning }]}>
            {isComplete ? t('fantasy.squadComplete', { defaultValue: 'Squad is complete' }) : `${squadIds.length}/15 ${t('common.players')}`}
          </Text>
          <Text style={[styles.playerPoolCount, { color: colors.text }]}>{allFantasyPlayers.length} {t('common.players')}</Text>
        </View>

        {/* Team Info Row */}
        <View style={[styles.teamInfoRow, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
          <View style={[styles.teamInfoItem, { borderRightColor: colors.borderLight }]}>
            <Text style={[styles.teamInfoLabel, { color: colors.text }]}>{t('fantasy.teamValue', { defaultValue: 'Team Value' })}</Text>
            <Text style={[styles.teamInfoValue, { color: colors.primaryDark }]}>{totalCost.toFixed(1)}m</Text>
          </View>
          <View style={[styles.teamInfoItem, { borderRightColor: colors.borderLight }]}>
            <Text style={[styles.teamInfoLabel, { color: colors.text }]}>{t('fantasy.bank')}</Text>
            <Text style={[styles.teamInfoValue, { color: bank < 0 ? colors.error : colors.primaryDark }]}>
              {bank.toFixed(1)}m
            </Text>
          </View>
          <View style={[styles.teamInfoItem, { borderRightColor: colors.borderLight }]}>
            <Text style={[styles.teamInfoLabel, { color: colors.text }]}>{t('fantasy.budget')}</Text>
            <Text style={[styles.teamInfoValue, { color: colors.primaryDark }]}>{MAX_BUDGET}m</Text>
          </View>
        </View>

        {/* Pitch Visualization */}
        <PitchView
          goalkeepers={gk}
          defenders={def}
          midfielders={mid}
          forwards={fwd}
          onPlayerPress={handleRemovePlayer}
          onEmptySlotPress={openPicker}
        />

        {/* Squad List */}
        {squad.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('fantasy.squadList', { defaultValue: 'Squad List' })}</Text>
            <View style={[styles.squadList, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <View style={[styles.squadHeader, { backgroundColor: colors.background, borderBottomColor: colors.borderLight }]}>
                <Text style={[styles.squadHeaderText, { flex: 1, color: colors.text }]}>{t('players.title', { defaultValue: 'Player' })}</Text>
                <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('fantasy.rating', { defaultValue: 'Rtg' })}</Text>
                <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('players.position', { defaultValue: 'Pos' })}</Text>
                <Text style={[styles.squadHeaderText, { color: colors.text }]}>{t('fantasy.price', { defaultValue: 'Price' })}</Text>
              </View>
              {squad.map((p) => (
                <TouchableOpacity key={p.id} style={[styles.squadRow, { borderBottomColor: colors.borderLight }]} onPress={() => handleRemovePlayer(p)} activeOpacity={0.7}>
                  <View style={styles.squadPlayerInfo}>
                    <Text style={[styles.squadPlayerName, { color: colors.text }]} numberOfLines={1}>
                      {p.firstName.charAt(0)}. {p.lastName}
                    </Text>
                    <Text style={[styles.squadPlayerTeam, { color: colors.text }]}>{p.team.shortName}</Text>
                  </View>
                  <View style={styles.ratingCell}>
                    <RatingBadge rating={p.rating} size="sm" />
                  </View>
                  <Text style={[styles.squadCell, { color: colors.text }]}>{p.position}</Text>
                  <Text style={[styles.squadCell, { color: colors.text }]}>{p.price.toFixed(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Confirm Button */}
        {isComplete && (
          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: colors.success }]}
            onPress={handleSaveSquad}
            disabled={saving}
            activeOpacity={0.8}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.textWhite} />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color={colors.textWhite} />
                <Text style={[styles.confirmBtnText, { color: colors.textWhite }]}>
                  {t('common.confirm', { defaultValue: 'Confirm Squad' })}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Player Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {pickerPosition ? `${t('fantasy.add', { defaultValue: 'Add' })} ${pickerPosition}` : t('players.searchPlayers', { defaultValue: 'Browse Players' })}
              </Text>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={[styles.searchBar, { backgroundColor: colors.background }]}>
              <Ionicons name="search" size={18} color={colors.text} style={{ opacity: 0.4 }} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder={t('players.searchPlayers')}
                placeholderTextColor={colors.text + '60'}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color={colors.text} style={{ opacity: 0.4 }} />
                </TouchableOpacity>
              )}
            </View>

            {/* Position Filter Tabs */}
            {!pickerPosition && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                {POSITION_TABS.map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    style={[styles.filterTab, { backgroundColor: colors.background }, filterTab === tab && { backgroundColor: colors.primaryDark }]}
                    onPress={() => setFilterTab(tab)}
                  >
                    <Text style={[styles.filterTabText, { color: colors.text }, filterTab === tab && { color: colors.textWhite }]}>
                      {tab}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Team Filter & Sort Row */}
            <View style={styles.sortFilterRow}>
              <TouchableOpacity style={[styles.teamFilterBtn, { borderColor: colors.primaryAccent + '40', backgroundColor: colors.primaryAccent + '10' }]} onPress={() => setShowTeamFilter(!showTeamFilter)}>
                <Ionicons name="shield-outline" size={16} color={colors.primaryAccent} />
                <Text style={[styles.teamFilterBtnText, { color: colors.primaryAccent }]}>
                  {filterTeamId
                    ? BOTOLA_TEAMS.find((tm) => tm.id === filterTeamId)?.shortName || t('standings.team')
                    : t('players.all', { defaultValue: 'All Teams' })}
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.primaryAccent} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.sortBtn, { borderColor: colors.primaryAccent + '40', backgroundColor: colors.primaryAccent + '10' }]}
                onPress={() => {
                  const opts: SortOption[] = ['price_desc', 'price_asc', 'name_asc', 'name_desc'];
                  const idx = opts.indexOf(sortOption);
                  setSortOption(opts[(idx + 1) % opts.length]);
                }}
              >
                <Ionicons name="swap-vertical" size={16} color={colors.primaryAccent} />
                <Text style={[styles.sortBtnText, { color: colors.primaryAccent }]}>
                  {sortOption === 'price_desc'
                    ? 'Price (high)'
                    : sortOption === 'price_asc'
                    ? 'Price (low)'
                    : sortOption === 'name_asc'
                    ? 'Name (A-Z)'
                    : 'Name (Z-A)'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Team Filter Dropdown */}
            {showTeamFilter && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.teamFilterDropdown}>
                <TouchableOpacity
                  style={[styles.teamChip, { backgroundColor: colors.background, borderColor: colors.borderLight }, !filterTeamId && { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark }]}
                  onPress={() => {
                    setFilterTeamId(null);
                    setShowTeamFilter(false);
                  }}
                >
                  <Text style={[styles.teamChipText, { color: colors.text }, !filterTeamId && { color: colors.textWhite }]}>{t('players.all', { defaultValue: 'All' })}</Text>
                </TouchableOpacity>
                {BOTOLA_TEAMS.map((tm) => (
                  <TouchableOpacity
                    key={tm.id}
                    style={[styles.teamChip, { backgroundColor: colors.background, borderColor: colors.borderLight }, filterTeamId === tm.id && { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark }]}
                    onPress={() => {
                      setFilterTeamId(tm.id);
                      setShowTeamFilter(false);
                    }}
                  >
                    <Text style={[styles.teamChipText, { color: colors.text }, filterTeamId === tm.id && { color: colors.textWhite }]}>
                      {tm.shortName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Player Count */}
            <View style={styles.resultCount}>
              <Text style={[styles.resultCountText, { color: colors.text }]}>{availablePlayers.length} {t('common.players')}</Text>
            </View>

            {/* Player List */}
            <FlatList
              data={availablePlayers}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const canAdd = canAddPlayer(item);
                return (
                  <TouchableOpacity
                    style={[styles.pickerRow, { borderBottomColor: colors.borderLight }, !canAdd && styles.pickerRowDisabled]}
                    onPress={() => canAdd && handleAddPlayer(item)}
                    activeOpacity={canAdd ? 0.7 : 1}
                  >
                    <View style={[styles.posBadge, { backgroundColor: posColor(item.position) }]}>
                      <Text style={[styles.posText, { color: colors.textWhite }]}>{item.position}</Text>
                    </View>
                    <View style={styles.pickerPlayerInfo}>
                      <Text style={[styles.pickerPlayerName, { color: colors.text }, !canAdd && { opacity: 0.4 }]}>
                        {item.firstName} {item.lastName}
                      </Text>
                      <Text style={[styles.pickerPlayerTeam, { color: colors.text }]}>{item.team.shortName}</Text>
                    </View>
                    <View style={styles.ratingCell}>
                      <RatingBadge rating={item.rating} size="sm" />
                    </View>
                    <Text style={[styles.pickerStat, { color: colors.text }]}>{item.price.toFixed(1)}m</Text>
                    {canAdd ? (
                      <Ionicons name="add-circle" size={22} color={colors.success} />
                    ) : (
                      <Ionicons name="close-circle" size={22} color={colors.border} />
                    )}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyPicker}>
                  <Text style={[styles.emptyPickerText, { color: colors.text }]}>{t('players.noPlayersFound')}</Text>
                </View>
              }
              initialNumToRender={20}
              maxToRenderPerBatch={20}
              windowSize={10}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    marginTop: spacing.sm,
  },
  loadingSubText: {
    ...typography.bodySmall,
    opacity: 0.5,
  },
  errorText: {
    ...typography.body,
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    ...typography.label,
    fontSize: 13,
    flex: 1,
  },
  playerPoolCount: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 11,
  },
  teamInfoRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  teamInfoItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRightWidth: 1,
  },
  teamInfoLabel: {
    ...typography.labelSmall,
    opacity: 0.5,
    fontSize: 10,
    textTransform: 'none',
  },
  teamInfoValue: {
    ...typography.headline,
    fontSize: 16,
  },
  sectionTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
    marginTop: spacing.lg,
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
    width: 44,
    textAlign: 'center',
    textTransform: 'none',
    fontSize: 11,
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
    fontSize: 11,
  },
  squadCell: {
    ...typography.bodySmall,
    width: 44,
    textAlign: 'center',
    fontSize: 13,
  },
  ratingCell: {
    width: 44,
    alignItems: 'center',
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    maxHeight: '85%',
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm,
    height: 40,
    gap: spacing.xs,
  },
  searchInput: {
    flex: 1,
    ...typography.bodySmall,
    paddingVertical: 0,
  },
  filterRow: {
    flexGrow: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  filterTab: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
  },
  filterTabText: {
    ...typography.label,
    fontSize: 13,
  },
  sortFilterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  teamFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  teamFilterBtnText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontSize: 12,
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  sortBtnText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontSize: 12,
  },
  teamFilterDropdown: {
    flexGrow: 0,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  teamChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginRight: spacing.xs,
    borderWidth: 1,
  },
  teamChipText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontSize: 11,
  },
  resultCount: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  resultCountText: {
    ...typography.bodySmall,
    opacity: 0.4,
    fontSize: 11,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  pickerRowDisabled: {
    opacity: 0.4,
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
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  confirmBtnText: {
    ...typography.label,
    fontSize: 16,
  },
  bottomSpacer: { height: spacing.xxl },
});

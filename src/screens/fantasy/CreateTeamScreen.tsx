import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { PitchView } from '../../components/fantasy/PitchView';
import { RatingBadge } from '../../components/common/RatingBadge';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { getCurrentGameweek, getTransferDeadline } from '../../services/gameweekManager';
import { BOTOLA_TEAMS } from '../../data/teams';
import type { FantasyPlayer, FantasyPosition } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'CreateTeam'>;

const POSITION_LIMITS: Record<FantasyPosition, number> = { GKP: 2, DEF: 5, MID: 5, FWD: 3 };
const POSITION_TABS: (FantasyPosition | 'ALL')[] = ['ALL', 'GKP', 'DEF', 'MID', 'FWD'];
const MAX_BUDGET = 100;
const MAX_PER_TEAM = 3;
const PRIMARY = '#0055FF';

type SortOption = 'price_desc' | 'price_asc' | 'rating' | 'points';

export function CreateTeamScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const userRef = useRef(user);
  userRef.current = user;
  const { players: allFantasyPlayers, loading, error } = useFantasyPlayers();
  const [saving, setSaving] = useState(false);

  const [squadIds, setSquadIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<string[][]>([]);

  // Captain state
  const [captainId, setCaptainId] = useState<string | null>(null);
  const [viceCaptainId, setViceCaptainId] = useState<string | null>(null);

  // Deadline
  const [gameweek, setGameweek] = useState(1);
  const [deadlineText, setDeadlineText] = useState('');
  const [teamName, setTeamName] = useState('');

  // Load existing squad + deadline
  useEffect(() => {
    if (!user || allFantasyPlayers.length === 0) return;
    (async () => {
      try {
        const { data: teamData } = await supabase
          .from('fantasy_teams')
          .select('player_ids, team_name, captain_id, vice_captain_id, current_gameweek')
          .eq('user_id', user.id)
          .single();
        if (teamData?.player_ids && teamData.player_ids.length > 0) {
          setSquadIds(teamData.player_ids.map((id: number) => String(id)));
        }
        if (teamData?.team_name) setTeamName(teamData.team_name);
        if (teamData?.captain_id) setCaptainId(String(teamData.captain_id));
        if (teamData?.vice_captain_id) setViceCaptainId(String(teamData.vice_captain_id));

        const gwInfo = await getCurrentGameweek();
        const gw = teamData?.current_gameweek || gwInfo.current || 1;
        setGameweek(gw);

        const dl = await getTransferDeadline(gw + 1) || await getTransferDeadline(gw);
        if (dl) {
          const dateStr = dl.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
          const timeStr = dl.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
          setDeadlineText(`${dateStr} ${t('fantasy.at')} ${timeStr}`);
        }
      } catch {
        // No existing team — start fresh
      }
    })();
  }, [user, allFantasyPlayers.length, t]);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerPosition, setPickerPosition] = useState<FantasyPosition | null>(null);

  // Filter/sort state for modal
  const [filterTab, setFilterTab] = useState<FantasyPosition | 'ALL'>('ALL');
  const [filterTeamId, setFilterTeamId] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('price_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTeamFilter, setShowTeamFilter] = useState(false);

  // Player action modal state
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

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
  const playersNeeded = 15 - squadIds.length;

  const handleRemovePlayer = useCallback((player: FantasyPlayer) => {
    setUndoStack((prev) => [...prev, squadIds]);
    setSquadIds((prev) => prev.filter((id) => id !== player.id));
    if (captainId === player.id) setCaptainId(null);
    if (viceCaptainId === player.id) setViceCaptainId(null);
    setSelectedPlayerId(null);
  }, [squadIds, captainId, viceCaptainId]);

  const handleAddPlayer = useCallback((player: FantasyPlayer) => {
    setUndoStack((prev) => [...prev, squadIds]);
    setSquadIds((prev) => [...prev, player.id]);
    setPickerVisible(false);
    setPickerPosition(null);
  }, [squadIds]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setSquadIds(previous);
    setUndoStack((prev) => prev.slice(0, -1));
  }, [undoStack]);

  const handleSetCaptain = useCallback((playerId: string) => {
    if (viceCaptainId === playerId) setViceCaptainId(null);
    setCaptainId(playerId);
    setSelectedPlayerId(null);
  }, [viceCaptainId]);

  const handleSetViceCaptain = useCallback((playerId: string) => {
    if (captainId === playerId) setCaptainId(null);
    setViceCaptainId(playerId);
    setSelectedPlayerId(null);
  }, [captainId]);

  const openPicker = useCallback((position: FantasyPosition) => {
    setPickerPosition(position);
    setFilterTab(position);
    setPickerVisible(true);
    setSearchQuery('');
    setFilterTeamId(null);
  }, []);

  const availablePlayers = useMemo(() => {
    let players = allFantasyPlayers.filter((p) => !squadIds.includes(p.id));

    const activeFilter = pickerPosition || (filterTab !== 'ALL' ? filterTab : null);
    if (activeFilter) {
      players = players.filter((p) => p.position === activeFilter);
    }

    if (filterTeamId) {
      players = players.filter((p) => p.team.id === filterTeamId);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      players = players.filter(
        (p) =>
          p.lastName.toLowerCase().includes(q) ||
          p.firstName.toLowerCase().includes(q) ||
          p.team.shortName.toLowerCase().includes(q),
      );
    }

    switch (sortOption) {
      case 'price_desc':
        players.sort((a, b) => b.price - a.price);
        break;
      case 'price_asc':
        players.sort((a, b) => a.price - b.price);
        break;
      case 'rating':
        players.sort((a, b) => b.rating - a.rating);
        break;
      case 'points':
        players.sort((a, b) => b.totalPoints - a.totalPoints);
        break;
    }

    return players;
  }, [allFantasyPlayers, squadIds, pickerPosition, filterTab, filterTeamId, sortOption, searchQuery]);

  const canAddPlayer = useCallback(
    (player: FantasyPlayer): { ok: boolean; reason?: string } => {
      if (squadIds.length >= 15) return { ok: false };
      if (positionCounts[player.position] >= POSITION_LIMITS[player.position]) return { ok: false };
      if ((teamCounts[player.team.id] || 0) >= MAX_PER_TEAM) return { ok: false, reason: t('fantasy.maxPerTeam') };
      if (totalCost + player.price > MAX_BUDGET) return { ok: false };
      return { ok: true };
    },
    [squadIds.length, positionCounts, teamCounts, totalCost, t],
  );

  const handleSaveSquad = useCallback(async () => {
    if (!isComplete) return;
    const currentUser = userRef.current;
    if (!currentUser) {
      Alert.alert(t('auth.loginRequired', { defaultValue: 'Login Required' }), t('auth.loginToSave', { defaultValue: 'Please log in to save your squad.' }));
      return;
    }

    setSaving(true);
    try {
      const playerIdsInt = squadIds.map((id) => Number(id));

      const { error: upsertError } = await supabase.from('fantasy_teams').upsert(
        {
          user_id: currentUser.id,
          player_ids: playerIdsInt,
          bank: Math.round(bank * 10) / 10,
          captain_id: captainId ? Number(captainId) : null,
          vice_captain_id: viceCaptainId ? Number(viceCaptainId) : null,
        },
        { onConflict: 'user_id' },
      );
      if (upsertError) throw upsertError;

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
  }, [squadIds, isComplete, bank, captainId, viceCaptainId, navigation, t]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {/* Sticky Header */}
        <View style={[styles.stickyHeader, { borderBottomColor: colors.borderLight }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.stickyHeaderTitle, { color: colors.text }]}>{t('fantasy.createTeamTitle')}</Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={40} />
          <SkeletonLoader width="100%" height={300} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.stickyHeader, { borderBottomColor: colors.borderLight }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.stickyHeaderTitle, { color: colors.text }]}>{t('fantasy.createTeamTitle')}</Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const sortLabel =
    sortOption === 'price_desc' ? t('fantasy.priceHigh')
    : sortOption === 'price_asc' ? t('fantasy.priceLow')
    : sortOption === 'rating' ? t('fantasy.byRating')
    : t('fantasy.byPoints');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* 1. Sticky Header */}
      <View style={[styles.stickyHeader, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.stickyHeaderTitle, { color: colors.text }]}>{t('fantasy.createTeamTitle')}</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* 2. Deadline */}
      <Text style={[styles.deadlineCenter, { color: colors.textSecondary }]}>
        {t('fantasy.gameweek')} {gameweek} {deadlineText ? `${t('fantasy.deadline')}: ${deadlineText}` : ''}
      </Text>

      {/* 3. Status pill */}
      <View style={styles.statusPillWrap}>
        <View style={[styles.statusPill, { backgroundColor: isComplete ? '#16a34a20' : '#f59e0b20' }]}>
          {isComplete && <Ionicons name="checkmark-circle" size={14} color="#16a34a" />}
          <Text style={[styles.statusPillText, { color: isComplete ? '#16a34a' : '#f59e0b' }]}>
            {isComplete
              ? t('fantasy.squadIsComplete')
              : `${playersNeeded} ${t('fantasy.moreNeeded')}`}
          </Text>
        </View>
      </View>

      {/* 4. Stats bar */}
      <View style={[styles.statsBar, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <Text style={[styles.statsBarText, { color: colors.text }]} numberOfLines={1}>
          {teamName || t('fantasy.teamName')}
        </Text>
        <View style={[styles.statsBarDivider, { backgroundColor: colors.borderLight }]} />
        <Text style={[styles.statsBarText, { color: bank < 0 ? colors.error : colors.text }]}>
          {t('fantasy.bank')}: {bank.toFixed(1)}M
        </Text>
        <View style={[styles.statsBarDivider, { backgroundColor: colors.borderLight }]} />
        <TouchableOpacity
          onPress={handleUndo}
          disabled={undoStack.length === 0}
          style={[styles.undoCircle, undoStack.length === 0 && { opacity: 0.3 }]}
          accessibilityLabel={t('fantasy.undo')}
        >
          <Ionicons name="arrow-undo" size={18} color="#E91E63" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 90 }}>
        {/* 5. Pitch */}
        <PitchView
          goalkeepers={gk}
          defenders={def}
          midfielders={mid}
          forwards={fwd}
          onPlayerPress={(player: FantasyPlayer) => setSelectedPlayerId(player.id)}
          onEmptySlotPress={openPicker}
        />

        {/* Player Action Buttons */}
        {selectedPlayerId && (
          <View style={[styles.playerActions, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <TouchableOpacity
              style={[styles.playerActionBtn, { backgroundColor: '#FFC107' }]}
              onPress={() => handleSetCaptain(selectedPlayerId)}
            >
              <Text style={styles.playerActionText}>{t('fantasy.captain')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.playerActionBtn, { backgroundColor: '#90CAF9' }]}
              onPress={() => handleSetViceCaptain(selectedPlayerId)}
            >
              <Text style={styles.playerActionText}>{t('fantasy.viceCaptain')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.playerActionBtn, { backgroundColor: '#EF5350' }]}
              onPress={() => {
                const p = squad.find((pl) => pl.id === selectedPlayerId);
                if (p) handleRemovePlayer(p);
              }}
            >
              <Text style={[styles.playerActionText, { color: '#FFFFFF' }]}>{t('fantasy.remove')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* 7. Bottom bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.borderLight }]}>
        <TouchableOpacity
          style={[styles.addPlayerBtn, { borderColor: PRIMARY }]}
          onPress={() => { setPickerPosition(null); setFilterTab('ALL'); setPickerVisible(true); setSearchQuery(''); }}
          activeOpacity={0.7}
        >
          <Text style={[styles.addPlayerText, { color: PRIMARY }]}>{t('fantasy.addPlayer')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.confirmBtn,
            { backgroundColor: isComplete ? PRIMARY : '#9E9E9E' },
            !isComplete && { opacity: 0.5 },
          ]}
          onPress={handleSaveSquad}
          disabled={!isComplete || saving}
          activeOpacity={0.8}
        >
          <Text style={styles.confirmBtnText}>
            {t('fantasy.confirmTeam')} {'\u2192'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Player Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" transparent={false}>
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.surface }]} edges={['top']}>
          {/* Modal Header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {pickerPosition
                ? `${t('fantasy.add')} ${pickerPosition}`
                : t('players.searchPlayers')}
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

          {/* Filter row */}
          <View style={styles.filterContainer}>
            {!pickerPosition && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                {POSITION_TABS.map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    style={[styles.filterTab, { backgroundColor: colors.background }, filterTab === tab && { backgroundColor: colors.primaryDark }]}
                    onPress={() => setFilterTab(tab)}
                  >
                    <Text style={[styles.filterTabText, { color: colors.text }, filterTab === tab && { color: '#FFFFFF' }]}>
                      {tab === 'ALL' ? t('players.all') : tab}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={styles.sortFilterRow}>
              <TouchableOpacity
                style={[styles.dropdownBtn, { borderColor: colors.borderLight }]}
                onPress={() => setShowTeamFilter(!showTeamFilter)}
              >
                <Text style={[styles.dropdownBtnText, { color: colors.primaryAccent }]}>
                  {filterTeamId
                    ? BOTOLA_TEAMS.find((tm) => tm.id === filterTeamId)?.shortName || t('fantasy.allTeams')
                    : t('fantasy.allTeams')}
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.primaryAccent} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dropdownBtn, { borderColor: colors.borderLight }]}
                onPress={() => {
                  const opts: SortOption[] = ['price_desc', 'price_asc', 'rating', 'points'];
                  const idx = opts.indexOf(sortOption);
                  setSortOption(opts[(idx + 1) % opts.length]);
                }}
              >
                <Ionicons name="swap-vertical" size={14} color={colors.primaryAccent} />
                <Text style={[styles.dropdownBtnText, { color: colors.primaryAccent }]}>{sortLabel}</Text>
              </TouchableOpacity>
            </View>

            {showTeamFilter && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.teamFilterDropdown}>
                <TouchableOpacity
                  style={[styles.teamChip, { backgroundColor: colors.background }, !filterTeamId && { backgroundColor: colors.primaryDark }]}
                  onPress={() => { setFilterTeamId(null); setShowTeamFilter(false); }}
                >
                  <Text style={[styles.teamChipText, { color: colors.text }, !filterTeamId && { color: '#FFFFFF' }]}>
                    {t('players.all')}
                  </Text>
                </TouchableOpacity>
                {BOTOLA_TEAMS.map((tm) => (
                  <TouchableOpacity
                    key={tm.id}
                    style={[styles.teamChip, { backgroundColor: colors.background }, filterTeamId === tm.id && { backgroundColor: colors.primaryDark }]}
                    onPress={() => { setFilterTeamId(tm.id); setShowTeamFilter(false); }}
                  >
                    <Text style={[styles.teamChipText, { color: colors.text }, filterTeamId === tm.id && { color: '#FFFFFF' }]}>
                      {tm.shortName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Player List */}
          <FlatList
            data={availablePlayers}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const check = canAddPlayer(item);
              return (
                <TouchableOpacity
                  style={[styles.pickerRow, { borderBottomColor: colors.borderLight }, !check.ok && styles.pickerRowDisabled]}
                  onPress={() => check.ok && handleAddPlayer(item)}
                  activeOpacity={check.ok ? 0.7 : 1}
                >
                  <PlayerPhoto
                    imageUrl={item.imagePath}
                    playerName={`${item.firstName} ${item.lastName}`}
                    size={36}
                    teamColor={item.team?.color}
                  />
                  <View style={styles.pickerPlayerInfo}>
                    <Text style={[styles.pickerPlayerName, { color: colors.text }, !check.ok && { opacity: 0.4 }]}>
                      {item.firstName} {item.lastName}
                    </Text>
                    <Text style={[styles.pickerPlayerTeam, { color: colors.textSecondary || colors.text }]}>
                      {item.team.shortName}
                    </Text>
                  </View>
                  <View style={[styles.posBadge, { backgroundColor: posColor(item.position) }]}>
                    <Text style={styles.posText}>{item.position}</Text>
                  </View>
                  <Text style={[styles.pickerPrice, { color: colors.text }]}>{item.price.toFixed(1)}M</Text>
                  <View style={styles.ratingCell}>
                    <RatingBadge rating={item.rating} size="sm" />
                  </View>
                  {!check.ok && check.reason && (
                    <Text style={[styles.maxTeamText, { color: colors.error }]}>{check.reason}</Text>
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
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function posColor(pos: string): string {
  switch (pos) {
    case 'GKP': return '#F59E0B';
    case 'DEF': return '#10B981';
    case 'MID': return '#0055FF';
    case 'FWD': return '#EF4444';
    default: return '#9CA3AF';
  }
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  errorText: {
    ...typography.body,
    marginTop: spacing.sm,
    textAlign: 'center',
  },

  /* 1. Sticky Header */
  stickyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  stickyHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },

  /* 2. Deadline */
  deadlineCenter: {
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 6,
  },

  /* 3. Status pill */
  statusPillWrap: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 9999,
    gap: 6,
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '600',
  },

  /* 4. Stats bar */
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  statsBarText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
    textAlign: 'center',
  },
  statsBarDivider: {
    width: 1,
    height: 20,
  },
  undoCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFE0E6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Player Actions */
  playerActions: {
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: 12,
    marginVertical: 6,
    padding: 6,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  playerActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    minHeight: 36,
    justifyContent: 'center',
  },
  playerActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#000000',
  },

  /* 7. Bottom Bar */
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
  },
  addPlayerBtn: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  addPlayerText: {
    fontSize: 14,
    fontWeight: '600',
  },
  confirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  /* Modal */
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: { ...typography.headlineSmall },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    marginTop: 6,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    ...typography.bodySmall,
    paddingVertical: 0,
  },
  filterContainer: {},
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
  filterTabText: { ...typography.label, fontSize: 13 },
  sortFilterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  dropdownBtnText: { ...typography.labelSmall, textTransform: 'none', fontSize: 12 },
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
  },
  teamChipText: { ...typography.labelSmall, textTransform: 'none', fontSize: 11 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    gap: 6,
  },
  pickerRowDisabled: { opacity: 0.4 },
  pickerPlayerInfo: { flex: 1, gap: 1 },
  pickerPlayerName: { fontSize: 13, fontWeight: '600' },
  pickerPlayerTeam: { fontSize: 10, opacity: 0.5 },
  posBadge: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3 },
  posText: { fontSize: 9, fontWeight: '600', color: '#FFFFFF' },
  pickerPrice: { fontSize: 12, fontWeight: '600', width: 44, textAlign: 'center' },
  ratingCell: { width: 36, alignItems: 'center' },
  maxTeamText: { fontSize: 9, position: 'absolute', right: 10, bottom: 2 },
  emptyPicker: { padding: 32, alignItems: 'center' },
  emptyPickerText: { fontSize: 14, opacity: 0.5 },
});

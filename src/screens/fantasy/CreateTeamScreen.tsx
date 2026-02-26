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
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { PitchView } from '../../components/fantasy/PitchView';
import { RatingBadge } from '../../components/common/RatingBadge';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { JerseyImage } from '../../components/JerseyImage';
import { TEAM_JERSEYS } from '../../data/teamJerseys';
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
const STARTING_XI: Record<FantasyPosition, number> = { GKP: 1, DEF: 4, MID: 4, FWD: 2 };
const POSITION_TABS: (FantasyPosition | 'ALL')[] = ['ALL', 'GKP', 'DEF', 'MID', 'FWD'];
const MAX_BUDGET = 100;
const MAX_PER_TEAM = 3;

type SortOption = 'price_desc' | 'price_asc' | 'rating' | 'points';

/** Position badge colors — data-driven identity colors */
function posColor(pos: string): string {
  switch (pos) {
    case 'GKP': return '#F59E0B';
    case 'DEF': return '#10B981';
    case 'MID': return '#3B82F6';
    case 'FWD': return '#EF4444';
    default: return '#9CA3AF';
  }
}

export function CreateTeamScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userRef = useRef(user);
  userRef.current = user;
  const { players: allFantasyPlayers, loading, error, refresh } = useFantasyPlayers();
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [squadIds, setSquadIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<string[][]>([]);

  const [captainId, setCaptainId] = useState<string | null>(null);
  const [viceCaptainId, setViceCaptainId] = useState<string | null>(null);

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

  const [filterTab, setFilterTab] = useState<FantasyPosition | 'ALL'>('ALL');
  const [filterTeamId, setFilterTeamId] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('price_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTeamFilter, setShowTeamFilter] = useState(false);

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

  // ── Split into starting XI (11) + bench (4) ────────────────────────────
  const { startGk, startDef, startMid, startFwd, benchSlots } = useMemo(() => {
    const byPos = (pos: FantasyPosition) => squad.filter((p) => p.position === pos);
    const pad = (arr: FantasyPlayer[], limit: number): (FantasyPlayer | undefined)[] => {
      const out: (FantasyPlayer | undefined)[] = [...arr];
      while (out.length < limit) out.push(undefined);
      return out;
    };

    const gkAll = byPos('GKP');
    const defAll = byPos('DEF');
    const midAll = byPos('MID');
    const fwdAll = byPos('FWD');

    return {
      startGk: pad(gkAll.slice(0, STARTING_XI.GKP), STARTING_XI.GKP),
      startDef: pad(defAll.slice(0, STARTING_XI.DEF), STARTING_XI.DEF),
      startMid: pad(midAll.slice(0, STARTING_XI.MID), STARTING_XI.MID),
      startFwd: pad(fwdAll.slice(0, STARTING_XI.FWD), STARTING_XI.FWD),
      benchSlots: [
        { player: gkAll[STARTING_XI.GKP] as FantasyPlayer | undefined, position: 'GKP' as FantasyPosition },
        { player: defAll[STARTING_XI.DEF] as FantasyPlayer | undefined, position: 'DEF' as FantasyPosition },
        { player: midAll[STARTING_XI.MID] as FantasyPlayer | undefined, position: 'MID' as FantasyPosition },
        { player: fwdAll[STARTING_XI.FWD] as FantasyPlayer | undefined, position: 'FWD' as FantasyPosition },
      ],
    };
  }, [squad]);

  const totalCost = squad.reduce((sum, p) => sum + p.price, 0);
  const bank = MAX_BUDGET - totalCost;
  const isComplete = squadIds.length === 15;
  const playersNeeded = 15 - squadIds.length;

  // ── Handlers ────────────────────────────────────────────────────────────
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

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const availablePlayers = useMemo(() => {
    let players = allFantasyPlayers.filter((p) => !squadIds.includes(p.id));

    const activeFilter = pickerPosition || (filterTab !== 'ALL' ? filterTab : null);
    if (activeFilter) players = players.filter((p) => p.position === activeFilter);

    if (filterTeamId) players = players.filter((p) => p.team.id === filterTeamId);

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
      case 'price_desc': players.sort((a, b) => b.price - a.price); break;
      case 'price_asc': players.sort((a, b) => a.price - b.price); break;
      case 'rating': players.sort((a, b) => b.rating - a.rating); break;
      case 'points': players.sort((a, b) => b.totalPoints - a.totalPoints); break;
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
      Alert.alert(
        t('auth.loginRequired', { defaultValue: 'Login Required' }),
        t('auth.loginToSave', { defaultValue: 'Please log in to save your squad.' }),
      );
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

  // ── Loading skeleton ──────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: colors.borderLight }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('fantasy.createTeamTitle')}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.skeletonWrap}>
          <SkeletonLoader width="60%" height={14} style={{ alignSelf: 'center', marginTop: spacing.sm }} />
          <SkeletonLoader width="40%" height={28} style={{ alignSelf: 'center', marginTop: spacing.sm, borderRadius: borderRadius.full }} />
          <SkeletonLoader width="100%" height={48} style={{ marginTop: spacing.md, borderRadius: borderRadius.sm }} />
          <SkeletonLoader width="100%" height={320} style={{ marginTop: spacing.md, borderRadius: borderRadius.sm }} />
          <SkeletonLoader width="100%" height={80} style={{ marginTop: spacing.md, borderRadius: borderRadius.sm }} />
        </View>
      </SafeAreaView>
    );
  }

  // ── Error state ───────────────────────────────────────────────────────
  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: colors.borderLight }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            accessibilityLabel={t('common.back')}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('fantasy.createTeamTitle')}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.errorWrap}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryBtn, { backgroundColor: colors.primary }]}
            onPress={refresh}
            accessibilityLabel={t('common.retry')}
            accessibilityRole="button"
          >
            <Text style={[styles.retryBtnText, { color: colors.textWhite }]}>
              {t('common.retry')}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const sortLabel =
    sortOption === 'price_desc' ? t('fantasy.priceHigh')
    : sortOption === 'price_asc' ? t('fantasy.priceLow')
    : sortOption === 'rating' ? t('fantasy.byRating')
    : t('fantasy.byPoints');

  // ── Main render ───────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* 1. Header */}
      <View style={[styles.header, { borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityLabel={t('common.back')}
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t('fantasy.createTeamTitle')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* 2. Deadline */}
      <Text style={[styles.deadlineText, { color: colors.textSecondary }]}>
        {t('fantasy.gameweek')} {gameweek} {deadlineText ? `${t('fantasy.deadline')}: ${deadlineText}` : ''}
      </Text>

      {/* 3. Status pill */}
      <View style={styles.statusPillRow}>
        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: isComplete ? colors.success + '15' : colors.warning + '15',
              borderColor: isComplete ? colors.success + '30' : colors.warning + '30',
            },
          ]}
        >
          {isComplete && <Ionicons name="checkmark-circle" size={16} color={colors.success} />}
          <Text style={[styles.statusPillText, { color: isComplete ? colors.success : colors.warning }]}>
            {isComplete
              ? t('fantasy.squadIsComplete')
              : `${playersNeeded} ${t('fantasy.moreNeeded')}`}
          </Text>
        </View>
      </View>

      {/* 4. Stats bar */}
      <View style={[styles.statsBar, { backgroundColor: colors.borderLight }]}>
        <View style={styles.statsBarCol}>
          <Text style={[styles.statsBarLabel, { color: colors.textSecondary }]}>
            {t('fantasy.teamName').toUpperCase()}
          </Text>
          <Text style={[styles.statsBarValue, { color: colors.text }]} numberOfLines={1}>
            {teamName || '—'}
          </Text>
        </View>
        <View style={[styles.statsBarDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statsBarCol}>
          <Text style={[styles.statsBarLabel, { color: colors.textSecondary }]}>
            {t('fantasy.bank').toUpperCase()}
          </Text>
          <Text style={[styles.statsBarValue, { color: bank < 0 ? colors.error : colors.text }]}>
            {bank.toFixed(1)}M
          </Text>
        </View>
        <View style={[styles.statsBarDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statsBarColSmall}>
          <TouchableOpacity
            onPress={handleUndo}
            disabled={undoStack.length === 0}
            style={[
              styles.undoBtn,
              { backgroundColor: colors.border },
              undoStack.length === 0 && { opacity: 0.3 },
            ]}
            accessibilityLabel={t('fantasy.undo')}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-undo" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* 5. Scrollable content */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 90 + (insets.bottom || spacing.md) }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* 5a. Pitch (starting XI) */}
        <PitchView
          goalkeepers={startGk}
          defenders={startDef}
          midfielders={startMid}
          forwards={startFwd}
          onPlayerPress={(player: FantasyPlayer) => setSelectedPlayerId(player.id)}
          onEmptySlotPress={openPicker}
        />

        {/* 5b. Player action buttons */}
        {selectedPlayerId && (
          <View style={[styles.playerActions, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.warning }]}
              onPress={() => handleSetCaptain(selectedPlayerId)}
              accessibilityLabel={t('fantasy.captain')}
              accessibilityRole="button"
            >
              <Text style={[styles.actionBtnText, { color: colors.text }]}>{t('fantasy.captain')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary + '40' }]}
              onPress={() => handleSetViceCaptain(selectedPlayerId)}
              accessibilityLabel={t('fantasy.viceCaptain')}
              accessibilityRole="button"
            >
              <Text style={[styles.actionBtnText, { color: colors.text }]}>{t('fantasy.viceCaptain')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.error }]}
              onPress={() => {
                const p = squad.find((pl) => pl.id === selectedPlayerId);
                if (p) handleRemovePlayer(p);
              }}
              accessibilityLabel={t('fantasy.remove')}
              accessibilityRole="button"
            >
              <Text style={[styles.actionBtnText, { color: colors.textWhite }]}>{t('fantasy.remove')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 5c. Bench */}
        <View style={[styles.benchContainer, { backgroundColor: colors.borderLight }]}>
          <Text style={[styles.benchLabel, { color: colors.textSecondary }]}>
            {t('fantasy.bench', { defaultValue: 'BENCH' })}
          </Text>
          <View style={styles.benchRow}>
            {benchSlots.map((slot, idx) => (
              <TouchableOpacity
                key={slot.player?.id ?? `bench-${slot.position}-${idx}`}
                style={styles.benchSlot}
                onPress={() =>
                  slot.player
                    ? setSelectedPlayerId(slot.player.id)
                    : openPicker(slot.position)
                }
                activeOpacity={0.7}
                accessibilityLabel={
                  slot.player
                    ? `${slot.player.lastName}, ${slot.position}`
                    : `${t('fantasy.add')} ${slot.position}`
                }
                accessibilityRole="button"
              >
                {slot.player ? (
                  <>
                    <View style={styles.benchJerseyWrap}>
                      <JerseyImage
                        jerseyUrl={TEAM_JERSEYS[Number(slot.player.team.id)]}
                        teamName={slot.player.team.shortName || slot.player.team.name}
                        teamColor={slot.player.team.color}
                        size={40}
                      />
                      {slot.position === 'GKP' && (
                        <View style={styles.gkBadge}>
                          <Text style={styles.gkBadgeText}>GK</Text>
                        </View>
                      )}
                    </View>
                    <View style={[styles.benchNameBadge, { backgroundColor: colors.border }]}>
                      <Text style={[styles.benchNameText, { color: colors.text }]} numberOfLines={1}>
                        {slot.player.lastName}
                      </Text>
                      <Text style={[styles.benchPriceText, { color: colors.textSecondary }]}>
                        {slot.player.price.toFixed(1)}M
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={[styles.benchEmptyCircle, { borderColor: colors.primary + '60' }]}>
                      <Ionicons name="add" size={16} color={colors.primary} />
                    </View>
                    <View style={[styles.benchNameBadge, { backgroundColor: colors.border }]}>
                      <Text style={[styles.benchNameText, { color: colors.textSecondary }]}>
                        {slot.position}
                      </Text>
                    </View>
                  </>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* 6. Footer */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.borderLight,
            paddingBottom: insets.bottom || spacing.md,
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.addPlayerBtn, { borderColor: colors.border }]}
          onPress={() => {
            setPickerPosition(null);
            setFilterTab('ALL');
            setPickerVisible(true);
            setSearchQuery('');
          }}
          activeOpacity={0.7}
          accessibilityLabel={t('fantasy.addPlayer', { defaultValue: 'Add Player' })}
          accessibilityRole="button"
        >
          <Ionicons name="person-add-outline" size={16} color={colors.text} />
          <Text style={[styles.addPlayerText, { color: colors.text }]}>
            {t('fantasy.addPlayer', { defaultValue: 'Add Player' })}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.confirmBtn,
            { backgroundColor: isComplete ? colors.primary : colors.textSecondary },
            !isComplete && { opacity: 0.5 },
          ]}
          onPress={handleSaveSquad}
          disabled={!isComplete || saving}
          activeOpacity={0.8}
          accessibilityLabel={t('fantasy.confirmTeam', { defaultValue: 'Confirm Team' })}
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.textWhite} />
          ) : (
            <>
              <Text style={[styles.confirmBtnText, { color: colors.textWhite }]}>
                {t('fantasy.confirmTeam', { defaultValue: 'Confirm Team' })}
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.textWhite} />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* 7. Player Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" transparent={false}>
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.surface }]} edges={['top']}>
          {/* Modal header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {pickerPosition
                ? `${t('fantasy.add')} ${pickerPosition}`
                : t('players.searchPlayers')}
            </Text>
            <TouchableOpacity
              onPress={() => setPickerVisible(false)}
              accessibilityLabel={t('common.close')}
              accessibilityRole="button"
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={[styles.searchBar, { backgroundColor: colors.background }]}>
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={t('players.searchPlayers')}
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                accessibilityLabel={t('common.reset')}
                accessibilityRole="button"
              >
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          {/* Position filter tabs */}
          <View style={styles.filterContainer}>
            {!pickerPosition && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                {POSITION_TABS.map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    style={[
                      styles.filterTab,
                      { backgroundColor: colors.background },
                      filterTab === tab && { backgroundColor: colors.primaryDark },
                    ]}
                    onPress={() => setFilterTab(tab)}
                    accessibilityLabel={tab === 'ALL' ? t('players.all') : tab}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.filterTabText,
                        { color: colors.text },
                        filterTab === tab && { color: colors.textWhite },
                      ]}
                    >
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
                accessibilityLabel={t('fantasy.allTeams')}
                accessibilityRole="button"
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
                accessibilityLabel={sortLabel}
                accessibilityRole="button"
              >
                <Ionicons name="swap-vertical" size={14} color={colors.primaryAccent} />
                <Text style={[styles.dropdownBtnText, { color: colors.primaryAccent }]}>{sortLabel}</Text>
              </TouchableOpacity>
            </View>

            {showTeamFilter && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.teamFilterScroll}>
                <TouchableOpacity
                  style={[
                    styles.teamChip,
                    { backgroundColor: colors.background },
                    !filterTeamId && { backgroundColor: colors.primaryDark },
                  ]}
                  onPress={() => { setFilterTeamId(null); setShowTeamFilter(false); }}
                  accessibilityLabel={t('players.all')}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.teamChipText,
                      { color: colors.text },
                      !filterTeamId && { color: colors.textWhite },
                    ]}
                  >
                    {t('players.all')}
                  </Text>
                </TouchableOpacity>
                {BOTOLA_TEAMS.map((tm) => (
                  <TouchableOpacity
                    key={tm.id}
                    style={[
                      styles.teamChip,
                      { backgroundColor: colors.background },
                      filterTeamId === tm.id && { backgroundColor: colors.primaryDark },
                    ]}
                    onPress={() => { setFilterTeamId(tm.id); setShowTeamFilter(false); }}
                    accessibilityLabel={tm.shortName}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.teamChipText,
                        { color: colors.text },
                        filterTeamId === tm.id && { color: colors.textWhite },
                      ]}
                    >
                      {tm.shortName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Player list */}
          <FlatList
            data={availablePlayers}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const check = canAddPlayer(item);
              return (
                <TouchableOpacity
                  style={[
                    styles.pickerRow,
                    { borderBottomColor: colors.borderLight },
                    !check.ok && styles.pickerRowDisabled,
                  ]}
                  onPress={() => check.ok && handleAddPlayer(item)}
                  activeOpacity={check.ok ? 0.7 : 1}
                  accessibilityLabel={`${item.firstName} ${item.lastName}, ${item.position}, ${item.price.toFixed(1)}M`}
                  accessibilityRole="button"
                >
                  <PlayerPhoto
                    imageUrl={item.imagePath}
                    playerName={`${item.firstName} ${item.lastName}`}
                    size={36}
                    teamColor={item.team?.color}
                  />
                  <View style={styles.pickerInfo}>
                    <Text
                      style={[styles.pickerName, { color: colors.text }, !check.ok && { opacity: 0.4 }]}
                    >
                      {item.firstName} {item.lastName}
                    </Text>
                    <Text style={[styles.pickerTeam, { color: colors.textSecondary }]}>
                      {item.team.shortName}
                    </Text>
                  </View>
                  <View style={[styles.posBadge, { backgroundColor: posColor(item.position) }]}>
                    <Text style={styles.posBadgeText}>{item.position}</Text>
                  </View>
                  <Text style={[styles.pickerPrice, { color: colors.text }]}>
                    {item.price.toFixed(1)}M
                  </Text>
                  <View style={styles.ratingCell}>
                    <RatingBadge rating={item.rating} size="sm" />
                  </View>
                  {!check.ok && check.reason && (
                    <Text style={[styles.maxTeamHint, { color: colors.error }]}>{check.reason}</Text>
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyList}>
                <Text style={[styles.emptyListText, { color: colors.textSecondary }]}>
                  {t('players.noPlayersFound')}
                </Text>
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

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: 1,
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { ...typography.headlineSmall, flex: 1, textAlign: 'center' },
  headerSpacer: { width: 44 },

  /* Deadline */
  deadlineText: {
    ...typography.labelSmall,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },

  /* Status pill */
  statusPillRow: { alignItems: 'center', paddingBottom: spacing.xs },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    gap: spacing.xs,
  },
  statusPillText: { fontSize: 12, fontWeight: '600' },

  /* Stats bar */
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  statsBarCol: { flex: 1, alignItems: 'center' },
  statsBarColSmall: { justifyContent: 'center', alignItems: 'center' },
  statsBarLabel: { fontSize: 10, fontWeight: '500', letterSpacing: 0.5, marginBottom: 2 },
  statsBarValue: { fontSize: 14, fontWeight: '700' },
  statsBarDivider: { width: 1, height: 32 },
  undoBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Player actions */
  playerActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    padding: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    justifyContent: 'center',
  },
  actionBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    minHeight: 36,
    justifyContent: 'center',
  },
  actionBtnText: { fontSize: 11, fontWeight: '600' },

  /* Bench */
  benchContainer: {
    marginHorizontal: spacing.sm,
    marginTop: spacing.sm,
    borderRadius: borderRadius.sm,
    padding: spacing.md,
  },
  benchLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  benchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  benchSlot: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    opacity: 0.7,
  },
  benchJerseyWrap: { position: 'relative' },
  gkBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 3,
    borderRadius: 2,
  },
  gkBadgeText: { fontSize: 7, fontWeight: '700', color: '#78350F' },
  benchNameBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
    width: '100%',
    alignItems: 'center',
  },
  benchNameText: { fontSize: 8, fontWeight: '700' },
  benchPriceText: { fontSize: 7 },
  benchEmptyCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* Footer */
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
  },
  addPlayerBtn: {
    flex: 1,
    height: 46,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  addPlayerText: { fontSize: 14, fontWeight: '600' },
  confirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  confirmBtnText: { fontSize: 14, fontWeight: '600' },

  /* Skeleton / Error */
  skeletonWrap: {
    flex: 1,
    padding: spacing.md,
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  errorText: {
    ...typography.body,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  retryBtnText: { ...typography.label },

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
    marginHorizontal: spacing.sm,
    marginTop: spacing.xs,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 48,
    gap: spacing.sm,
  },
  searchInput: { flex: 1, ...typography.bodySmall, paddingVertical: 0 },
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
  dropdownBtnText: { fontSize: 12, fontWeight: '500' },
  teamFilterScroll: {
    flexGrow: 0,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  teamChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    marginRight: spacing.xs,
  },
  teamChipText: { fontSize: 11, fontWeight: '500' },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    gap: spacing.xs,
  },
  pickerRowDisabled: { opacity: 0.4 },
  pickerInfo: { flex: 1, gap: 1 },
  pickerName: { fontSize: 13, fontWeight: '600' },
  pickerTeam: { fontSize: 10 },
  posBadge: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3 },
  posBadgeText: { fontSize: 9, fontWeight: '600', color: '#FFFFFF' },
  pickerPrice: { fontSize: 12, fontWeight: '600', width: 44, textAlign: 'center' },
  ratingCell: { width: 36, alignItems: 'center' },
  maxTeamHint: { fontSize: 9, position: 'absolute', right: spacing.sm, bottom: 2 },
  emptyList: { padding: spacing.xl, alignItems: 'center' },
  emptyListText: { fontSize: 14 },
});

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  ScrollView,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { colors as staticColors, typography, spacing, borderRadius } from '../../core/theme';
import { useAllSquads } from '../../hooks/useFootballData';
import type { Player } from '../../data/mockPlayerData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'PlayerComparison'>;

interface StatRow {
  label: string;
  keyA: number;
  keyB: number;
}

interface StatCategory {
  title: string;
  rows: StatRow[];
}

function buildCategories(a: Player, b: Player, t: (key: string) => string): StatCategory[] {
  return [
    {
      title: t('players.attack'),
      rows: [
        { label: t('players.goals'), keyA: a.stats.goals, keyB: b.stats.goals },
        { label: t('players.assists'), keyA: a.stats.assists, keyB: b.stats.assists },
        { label: t('players.shots'), keyA: a.stats.shots, keyB: b.stats.shots },
        { label: t('players.shotsOnTarget'), keyA: a.stats.shotsOnTarget, keyB: b.stats.shotsOnTarget },
      ],
    },
    {
      title: t('players.defence'),
      rows: [
        { label: t('players.tackles'), keyA: a.stats.tackles, keyB: b.stats.tackles },
        { label: t('players.interceptions'), keyA: a.stats.interceptions, keyB: b.stats.interceptions },
        { label: t('players.clearances'), keyA: a.stats.clearances, keyB: b.stats.clearances },
        { label: t('players.cleanSheets'), keyA: a.stats.cleanSheets, keyB: b.stats.cleanSheets },
      ],
    },
    {
      title: t('players.discipline'),
      rows: [
        { label: t('players.yellowCards'), keyA: a.stats.yellowCards, keyB: b.stats.yellowCards },
        { label: t('players.redCards'), keyA: a.stats.redCards, keyB: b.stats.redCards },
      ],
    },
  ];
}

function ComparisonStatRow({ row }: { row: StatRow }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const aHigher = row.keyA > row.keyB;
  const bHigher = row.keyB > row.keyA;
  const isDiscipline = row.label === t('players.yellowCards') || row.label === t('players.redCards');
  // For discipline stats, lower is better
  const aWins = isDiscipline ? row.keyA < row.keyB : aHigher;
  const bWins = isDiscipline ? row.keyB < row.keyA : bHigher;

  return (
    <View style={[styles.compRow, { borderBottomColor: colors.borderLight }]}>
      <View style={[styles.compValueCell, aWins && styles.compHighlight]}>
        <Text style={[styles.compValue, { color: colors.text }, aWins && { color: colors.success }]}>
          {row.keyA}
        </Text>
      </View>
      <Text style={[styles.compLabel, { color: colors.text }]}>{row.label}</Text>
      <View style={[styles.compValueCell, bWins && styles.compHighlight]}>
        <Text style={[styles.compValue, { color: colors.text }, bWins && { color: colors.success }]}>
          {row.keyB}
        </Text>
      </View>
    </View>
  );
}

function PlayerPickerModal({
  visible,
  players,
  loading,
  onSelect,
  onClose,
}: {
  visible: boolean;
  players: Player[];
  loading: boolean;
  onSelect: (player: Player) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return players;
    const q = search.toLowerCase();
    return players.filter(
      (p) =>
        p.firstName.toLowerCase().includes(q) ||
        p.lastName.toLowerCase().includes(q) ||
        p.team.shortName.toLowerCase().includes(q),
    );
  }, [players, search]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.surface }]} edges={['top']}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
          <Text style={[styles.modalTitle, { color: colors.text }]}>{t('players.selectPlayer')}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={28} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.modalSearchWrap}>
          <TextInput
            style={[styles.modalSearchInput, { backgroundColor: colors.background, color: colors.text }]}
            placeholder={t('players.searchPlayers')}
            placeholderTextColor={colors.border}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primaryAccent} />
            <Text style={[styles.loadingText, { color: colors.text }]}>{t('players.loadingPlayers')}</Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.pickerItem, { borderBottomColor: colors.borderLight }]}
                onPress={() => {
                  onSelect(item);
                  setSearch('');
                }}
                activeOpacity={0.7}
              >
                <PlayerPhoto
                  imageUrl={item.imagePath}
                  playerName={`${item.firstName} ${item.lastName}`}
                  size={36}
                  teamColor={item.team.color}
                />
                <View style={styles.pickerInfo}>
                  <Text style={[styles.pickerName, { color: colors.text }]}>
                    {item.firstName}{' '}
                    <Text style={styles.pickerLastName}>{item.lastName}</Text>
                  </Text>
                  <Text style={[styles.pickerMeta, { color: colors.text }]}>
                    {item.team.shortName} · {item.position}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.pickerListContent}
            ListEmptyComponent={
              <View style={styles.center}>
                <Text style={[styles.emptyText, { color: colors.text }]}>{t('players.noPlayersFound')}</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

export function PlayerComparisonScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const { players, loading } = useAllSquads();
  const [playerA, setPlayerA] = useState<Player | null>(null);
  const [playerB, setPlayerB] = useState<Player | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'a' | 'b' | null>(null);

  const categories = useMemo(() => {
    if (!playerA || !playerB) return [];
    return buildCategories(playerA, playerB, t);
  }, [playerA, playerB, t]);

  function handleSelect(player: Player) {
    if (pickerTarget === 'a') {
      setPlayerA(player);
    } else {
      setPlayerB(player);
    }
    setPickerTarget(null);
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('players.comparePlayers')} showBack onBack={() => navigation.goBack()} />

      {/* Player selector slots */}
      <View style={[styles.selectorRow, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <TouchableOpacity
          style={styles.selectorSlot}
          onPress={() => setPickerTarget('a')}
          activeOpacity={0.7}
        >
          {playerA ? (
            <>
              <PlayerPhoto
                imageUrl={playerA.imagePath}
                playerName={`${playerA.firstName} ${playerA.lastName}`}
                size={48}
                teamColor={playerA.team.color}
              />
              <Text style={[styles.selectorName, { color: colors.text }]} numberOfLines={1}>
                {playerA.lastName}
              </Text>
              <Text style={[styles.selectorTeam, { color: colors.text }]} numberOfLines={1}>
                {playerA.team.shortName}
              </Text>
            </>
          ) : (
            <>
              <View style={[styles.selectorPlaceholder, { borderColor: colors.primaryAccent }]}>
                <Ionicons name="add" size={24} color={colors.primaryAccent} />
              </View>
              <Text style={[styles.selectorHint, { color: colors.primaryAccent }]}>{t('players.selectPlayer')}</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.vsContainer}>
          <Text style={[styles.vsText, { color: colors.text }]}>VS</Text>
        </View>

        <TouchableOpacity
          style={styles.selectorSlot}
          onPress={() => setPickerTarget('b')}
          activeOpacity={0.7}
        >
          {playerB ? (
            <>
              <PlayerPhoto
                imageUrl={playerB.imagePath}
                playerName={`${playerB.firstName} ${playerB.lastName}`}
                size={48}
                teamColor={playerB.team.color}
              />
              <Text style={[styles.selectorName, { color: colors.text }]} numberOfLines={1}>
                {playerB.lastName}
              </Text>
              <Text style={[styles.selectorTeam, { color: colors.text }]} numberOfLines={1}>
                {playerB.team.shortName}
              </Text>
            </>
          ) : (
            <>
              <View style={[styles.selectorPlaceholder, { borderColor: colors.primaryAccent }]}>
                <Ionicons name="add" size={24} color={colors.primaryAccent} />
              </View>
              <Text style={[styles.selectorHint, { color: colors.primaryAccent }]}>{t('players.selectPlayer')}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Comparison body */}
      {playerA && playerB ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {categories.map((cat) => (
            <View key={cat.title} style={[styles.categoryCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <Text style={[styles.categoryTitle, { color: colors.text }]}>{cat.title}</Text>
              {cat.rows.map((row) => (
                <ComparisonStatRow key={row.label} row={row} />
              ))}
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.center}>
          <Ionicons name="people-outline" size={48} color={colors.border} />
          <Text style={[styles.promptText, { color: colors.text }]}>
            {t('players.selectTwoPlayers')}
          </Text>
        </View>
      )}

      {/* Player picker modal */}
      <PlayerPickerModal
        visible={pickerTarget !== null}
        players={players}
        loading={loading}
        onSelect={handleSelect}
        onClose={() => setPickerTarget(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },

  // Selector row
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  selectorSlot: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  selectorPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorName: {
    ...typography.label,
    fontSize: 14,
    textAlign: 'center',
  },
  selectorTeam: {
    ...typography.labelSmall,
    opacity: 0.5,
    fontSize: 11,
    textTransform: 'none',
  },
  selectorHint: {
    ...typography.bodySmall,
    fontSize: 12,
  },
  vsContainer: {
    width: 40,
    alignItems: 'center',
  },
  vsText: {
    ...typography.label,
    opacity: 0.4,
  },

  // Category card
  categoryCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  categoryTitle: {
    ...typography.label,
    marginBottom: spacing.sm,
  },

  // Comparison row
  compRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  compValueCell: {
    width: 48,
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  compHighlight: {
    backgroundColor: 'rgba(0, 200, 83, 0.12)',
  },
  compValue: {
    ...typography.score,
  },
  compLabel: {
    ...typography.bodySmall,
    opacity: 0.7,
    flex: 1,
    textAlign: 'center',
  },

  // Empty / prompt
  promptText: {
    ...typography.body,
    opacity: 0.5,
    marginTop: spacing.md,
    textAlign: 'center',
  },

  // Modal
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: {
    ...typography.headlineSmall,
  },
  modalSearchWrap: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  modalSearchInput: {
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body,
  },

  // Picker list
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  pickerInfo: {
    flex: 1,
  },
  pickerName: {
    ...typography.bodySmall,
  },
  pickerLastName: {
    fontWeight: '700',
  },
  pickerMeta: {
    ...typography.labelSmall,
    opacity: 0.5,
    fontSize: 11,
    textTransform: 'none',
    marginTop: 2,
  },
  pickerListContent: {
    paddingBottom: spacing.xxl,
  },
  loadingText: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: spacing.md,
  },
  emptyText: {
    ...typography.body,
    opacity: 0.5,
  },
});

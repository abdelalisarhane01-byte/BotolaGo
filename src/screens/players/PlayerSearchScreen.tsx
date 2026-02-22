import React, { useState, useMemo } from 'react';
import { View, Text, TextInput, FlatList, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, FilterBar, FilterBarRow, AnimatedListItem, EmptyState } from '../../components/common';
import { PlayerListItem } from '../../components/player/PlayerListItem';
import { colors as staticColors, typography, spacing, borderRadius } from '../../core/theme';
import type { Position, Player } from '../../data/mockPlayerData';
import { useSquad } from '../../hooks/useFootballData';
import { useAuth } from '../../context/AuthContext';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'PlayerSearch'>;
type PosFilter = 'all' | Position;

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

export function PlayerSearchScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const { profile } = useAuth();
  const defaultTeamId = profile?.favourite_team_id ? Number(profile.favourite_team_id) : 2846;
  const [selectedTeamId, setSelectedTeamId] = useState<number>(defaultTeamId);
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<PosFilter>('all');

  const { players, loading, error } = useSquad(selectedTeamId);

  const filtered = useMemo(() => {
    let list: Player[] = [...players];
    if (posFilter !== 'all') {
      list = list.filter((p) => p.position === posFilter);
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (p) =>
          p.firstName.toLowerCase().includes(q) ||
          p.lastName.toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => a.lastName.localeCompare(b.lastName));
    return list;
  }, [players, query, posFilter]);

  const resetFilters = () => {
    setQuery('');
    setPosFilter('all');
  };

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
          >
            <Text style={[
              styles.teamChipText,
              { color: colors.text, opacity: 0.6 },
              selectedTeamId === team.id && { color: colors.textWhite, opacity: 1 },
            ]}>
              {team.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.searchWrap}>
        <TextInput
          style={[styles.searchInput, { backgroundColor: colors.background, color: colors.text }]}
          placeholder={t('players.searchForPlayer')}
          placeholderTextColor={colors.border}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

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

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('players.loadingSquad')}</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <AnimatedListItem index={index}>
              <PlayerListItem
                player={item}
                onPress={() => navigation.navigate('PlayerProfile', { playerId: item.id })}
              />
            </AnimatedListItem>
          )}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="person-outline"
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

const styles = StyleSheet.create({
  container: { flex: 1 },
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
  searchWrap: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  searchInput: {
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body,
  },
  filterRow: {
    paddingHorizontal: spacing.md,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: spacing.md,
  },
  errorText: { ...typography.body },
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

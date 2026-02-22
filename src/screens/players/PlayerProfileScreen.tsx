import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, TabBar, type TabItem } from '../../components/common';
import { PlayerHero } from '../../components/player/PlayerHero';
import { PlayerStatRow } from '../../components/player/PlayerStatRow';
import { colors as staticColors, typography, spacing } from '../../core/theme';
import { usePlayerDetail } from '../../hooks/useFootballData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'PlayerProfile'>;

type ProfileTab = 'team' | 'stats';

export function PlayerProfileScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  const TABS: TabItem<ProfileTab>[] = [
    { key: 'team', label: t('standings.team') },
    { key: 'stats', label: t('match.stats') },
  ];

  const { player, loading, error } = usePlayerDetail(route.params.playerId);
  const [tab, setTab] = useState<ProfileTab>('stats');

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.players')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
          <Text style={[styles.loadingText, { color: colors.text }]}>{t('players.loadingPlayers')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !player) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
        <Header title={t('botola.players')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error || 'Player not found'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const s = player.stats;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top']}>
      <Header title={t('botola.players')} showBack onBack={() => navigation.goBack()} />
      <PlayerHero player={player} />
      <TabBar tabs={TABS} activeKey={tab} onSelect={setTab} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'stats' ? (
          <>
            <Text style={[styles.sectionHeader, { color: colors.text, backgroundColor: colors.background }]}>General</Text>
            <PlayerStatRow label={t('players.appearances')} value={s.appearances} />
            <PlayerStatRow label={t('players.minutesPlayed')} value={s.minutesPlayed.toLocaleString()} />
            <PlayerStatRow label={t('players.yellowCards')} value={s.yellowCards} />
            <PlayerStatRow label={t('players.redCards')} value={s.redCards} />

            <Text style={[styles.sectionHeader, { color: colors.text, backgroundColor: colors.background }]}>{t('players.attack')}</Text>
            <PlayerStatRow label={t('players.goals')} value={s.goals} />
            <PlayerStatRow label={t('players.assists')} value={s.assists} />
            <PlayerStatRow label={t('players.shots')} value={s.shots} />
            <PlayerStatRow label={t('players.shotsOnTarget')} value={s.shotsOnTarget} />
            <PlayerStatRow label="Penalties Scored" value={s.penalties} />
            <PlayerStatRow label="Big Chances Missed" value={s.bigChancesMissed} />

            <Text style={[styles.sectionHeader, { color: colors.text, backgroundColor: colors.background }]}>{t('players.defence')}</Text>
            <PlayerStatRow label={t('players.cleanSheets')} value={s.cleanSheets} />
            <PlayerStatRow label={t('players.tackles')} value={s.tackles} />
            <PlayerStatRow label={t('players.interceptions')} value={s.interceptions} />
            <PlayerStatRow label="Blocked Shots" value={s.blockedShots} />
            <PlayerStatRow label={t('players.clearances')} value={s.clearances} />
          </>
        ) : (
          <View style={styles.teamTab}>
            <Text style={[styles.teamInfo, { color: colors.text }]}>
              {player.firstName} {player.lastName} plays for{' '}
              <Text style={styles.bold}>{player.team.name}</Text> as a{' '}
              <Text style={styles.bold}>{player.position}</Text>, wearing the number{' '}
              <Text style={styles.bold}>{player.jerseyNumber}</Text> shirt.
            </Text>
            <PlayerStatRow label="Nationality" value={player.nationality} />
            <PlayerStatRow label={t('players.position')} value={player.position} />
            <PlayerStatRow label="Jersey Number" value={player.jerseyNumber} />
          </View>
        )}
      </ScrollView>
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
  loadingText: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: spacing.md,
  },
  errorText: { ...typography.body },
  sectionHeader: {
    ...typography.label,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  teamTab: {
    padding: spacing.md,
  },
  teamInfo: {
    ...typography.body,
    marginBottom: spacing.lg,
    lineHeight: 24,
  },
  bold: {
    fontWeight: '700',
  },
});

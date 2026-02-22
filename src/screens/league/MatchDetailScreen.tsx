import React, { useState, useEffect } from 'react';
import { View, ScrollView, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, TabBar, type TabItem } from '../../components/common';
import { ScoreCard } from '../../components/match/ScoreCard';
import { MatchEventRow } from '../../components/match/MatchEventRow';
import { MatchStatsView } from '../../components/match/MatchStatsView';
import { LineupList } from '../../components/match/LineupList';
import { CommentaryTimeline } from '../../components/match/CommentaryTimeline';
import { colors as staticColors, typography, spacing, borderRadius } from '../../core/theme';
import { useMatchDetail } from '../../hooks/useFootballData';
import { buildCommentaryFromEvents } from '../../services/dataMappers';
import type { MatchDetail } from '../../data/mockMatchData';
import type { BotolaStackParamList } from '../../core/BotolaStack';

type Props = NativeStackScreenProps<BotolaStackParamList, 'MatchDetail'>;

type MatchTab = 'latest' | 'stats' | 'lineups' | 'commentary';

function useMatchTabs(): TabItem<MatchTab>[] {
  const { t } = useTranslation();
  return [
    { key: 'latest', label: t('match.latest') },
    { key: 'stats', label: t('match.stats') },
    { key: 'lineups', label: t('match.lineups') },
    { key: 'commentary', label: t('match.timeline') },
  ];
}

function LatestTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const goals = match.events.filter((e) => e.type === 'goal');

  return (
    <>
      {/* Goal Scorers */}
      <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('match.goals')}</Text>
        {goals.length > 0 ? (
          goals.map((e, i) => (
            <MatchEventRow key={`${e.minute}-${i}`} event={e} />
          ))
        ) : (
          <Text style={[styles.noGoalsText, { color: colors.text }]}>{t('match.noGoals')}</Text>
        )}
      </View>

      {/* Match Info */}
      <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('match.matchInfo')}</Text>
        <InfoRow label={t('match.kickOff')} value={match.kickoffTime} />
        <InfoRow label={t('match.date')} value={match.date} />
        <InfoRow label={t('match.stadium')} value={match.stadium} />
        {match.attendance > 0 && (
          <InfoRow label={t('match.attendance')} value={match.attendance.toLocaleString()} />
        )}
        {match.referee !== 'TBD' && (
          <InfoRow label={t('match.referee')} value={match.referee} />
        )}
      </View>

      {/* Man of the Match */}
      {match.motm.name && (
        <View style={[styles.motmCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Ionicons name="star" size={20} color={colors.warning} />
          <View style={styles.motmText}>
            <Text style={[styles.motmLabel, { color: colors.warning }]}>{t('match.manOfTheMatch')}</Text>
            <Text style={[styles.motmName, { color: colors.text }]}>{match.motm.name}</Text>
          </View>
        </View>
      )}
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}>
      <Text style={[styles.infoLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function StatsTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  if (match.stats.length === 0) {
    return (
      <View style={styles.emptyTab}>
        <Text style={[styles.emptyText, { color: colors.text }]}>{t('match.noStats')}</Text>
      </View>
    );
  }
  return <MatchStatsView stats={match.stats} />;
}

function LineupsTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [showHome, setShowHome] = useState(true);

  if (match.homeLineup.length === 0 && match.awayLineup.length === 0) {
    return (
      <View style={styles.emptyTab}>
        <Text style={[styles.emptyText, { color: colors.text }]}>{t('match.noLineups')}</Text>
      </View>
    );
  }

  return (
    <View>
      {/* Team toggle */}
      <View style={[styles.teamToggle, { borderColor: colors.borderLight }]}>
        <ToggleButton
          label={match.homeTeam.shortName}
          active={showHome}
          onPress={() => setShowHome(true)}
        />
        <ToggleButton
          label={match.awayTeam.shortName}
          active={!showHome}
          onPress={() => setShowHome(false)}
        />
      </View>
      {showHome ? (
        <LineupList players={match.homeLineup} teamName={match.homeTeam.name} />
      ) : (
        <LineupList players={match.awayLineup} teamName={match.awayTeam.name} />
      )}
    </View>
  );
}

function ToggleButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.toggleBtn, { backgroundColor: active ? colors.primaryAccent : colors.surface }]}>
      <Text
        style={[styles.toggleBtnText, { color: active ? colors.textWhite : colors.text }]}
        onPress={onPress}
      >
        {label}
      </Text>
    </View>
  );
}

function CountdownTimer({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    function calcTimeLeft() {
      // Parse match date (e.g. "2025-09-14") and kickoffTime (e.g. "19:00")
      const [hours, minutes] = (match.kickoffTime || '00:00').split(':').map(Number);
      const kickoff = new Date(match.date);
      kickoff.setHours(hours || 0, minutes || 0, 0, 0);

      const diff = kickoff.getTime() - Date.now();
      if (diff <= 0) {
        return { days: 0, hours: 0, mins: 0, secs: 0 };
      }
      const totalSecs = Math.floor(diff / 1000);
      return {
        days: Math.floor(totalSecs / 86400),
        hours: Math.floor((totalSecs % 86400) / 3600),
        mins: Math.floor((totalSecs % 3600) / 60),
        secs: totalSecs % 60,
      };
    }

    setTimeLeft(calcTimeLeft());
    const interval = setInterval(() => {
      setTimeLeft(calcTimeLeft());
    }, 1000);

    return () => clearInterval(interval);
  }, [match.date, match.kickoffTime]);

  return (
    <View style={[styles.countdownContainer, { backgroundColor: colors.primaryDark }]}>
      <Text style={[styles.countdownTitle, { color: colors.textWhite }]}>{t('match.kickOffIn')}</Text>
      <View style={styles.countdownRow}>
        <CountdownBox value={timeLeft.days} label={t('match.days')} />
        <CountdownBox value={timeLeft.hours} label={t('match.hours')} />
        <CountdownBox value={timeLeft.mins} label={t('match.mins')} />
        <CountdownBox value={timeLeft.secs} label={t('match.secs')} />
      </View>
    </View>
  );
}

function CountdownBox({ value, label }: { value: number; label: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.countdownBox}>
      <Text style={[styles.countdownValue, { color: colors.textWhite }]}>{String(value).padStart(2, '0')}</Text>
      <Text style={[styles.countdownLabel, { color: colors.textWhite }]}>{label}</Text>
    </View>
  );
}

function CommentaryTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const commentary = buildCommentaryFromEvents(
    match.events,
    match.homeTeam.shortName,
    match.awayTeam.shortName,
    match.status,
  );

  if (commentary.length <= 2) {
    return (
      <View style={styles.emptyTab}>
        <Text style={[styles.emptyText, { color: colors.text }]}>{t('match.noTimeline')}</Text>
      </View>
    );
  }

  return <CommentaryTimeline entries={commentary} />;
}

export function MatchDetailScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const TABS = useMatchTabs();

  const [activeTab, setActiveTab] = useState<MatchTab>('latest');
  const { match, loading, error } = useMatchDetail(route.params.matchId);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('match.matchCentre')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !match) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('match.matchCentre')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: colors.error }]}>{error || 'Match not found'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('match.matchCentre')} showBack onBack={() => navigation.goBack()} />
      {match.status === 'scheduled' && <CountdownTimer match={match} />}
      <ScoreCard match={match} />
      <TabBar tabs={TABS} activeKey={activeTab} onSelect={setActiveTab} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'latest' && <LatestTab match={match} />}
        {activeTab === 'stats' && <StatsTab match={match} />}
        {activeTab === 'lineups' && <LineupsTab match={match} />}
        {activeTab === 'commentary' && <CommentaryTab match={match} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { ...typography.body },

  // Latest tab
  sectionCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
  },
  sectionLabel: {
    ...typography.label,
    marginBottom: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  infoLabel: {
    ...typography.bodySmall,
    opacity: 0.6,
  },
  infoValue: {
    ...typography.bodySmall,
    fontWeight: '500',
  },

  // MOTM
  motmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    gap: spacing.sm,
  },
  motmText: { flex: 1 },
  motmLabel: {
    ...typography.labelSmall,
    fontSize: 10,
  },
  motmName: {
    ...typography.headline,
    fontSize: 18,
  },

  // Lineups toggle
  teamToggle: {
    flexDirection: 'row',
    margin: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  toggleBtnText: {
    ...typography.label,
  },

  // Empty state
  emptyTab: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    opacity: 0.5,
  },
  noGoalsText: {
    ...typography.bodySmall,
    opacity: 0.5,
  },

  // Countdown
  countdownContainer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  countdownTitle: {
    ...typography.labelSmall,
    opacity: 0.8,
    marginBottom: spacing.sm,
  },
  countdownRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  countdownBox: {
    width: 56,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
  },
  countdownValue: {
    ...typography.headline,
    fontSize: 22,
  },
  countdownLabel: {
    ...typography.labelSmall,
    opacity: 0.7,
    fontSize: 10,
    textTransform: 'none',
    marginTop: 2,
  },
});

import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, TabBar, type TabItem } from '../../components/common';
import { SkeletonRow } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { ScoreCard } from '../../components/match/ScoreCard';
import { MatchEventRow } from '../../components/match/MatchEventRow';
import { MatchStatsView } from '../../components/match/MatchStatsView';
import { CommentaryTimeline } from '../../components/match/CommentaryTimeline';
import { LinearGradient } from 'expo-linear-gradient';
import { PlayerPhoto } from '../../components/player/PlayerPhoto';
import { typography, spacing, borderRadius, fontFamily } from '../../core/theme';
import { useMatchDetail } from '../../hooks/useFootballData';
import { buildCommentaryFromEvents } from '../../services/dataMappers';
import type { MatchDetail, MatchEvent, PlayerLineup } from '../../data/mockMatchData';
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

/* ─── Loading skeleton ─────────────────────────────────────────────────────── */

function MatchDetailSkeleton() {
  return (
    <View style={styles.skeletonContainer}>
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </View>
  );
}

/* ─── Latest Tab ───────────────────────────────────────────────────────────── */

function LatestTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const goals = match.events.filter((e) => e.type === 'goal');

  return (
    <>
      {/* Goal Scorers */}
      <View
        style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        accessibilityLabel={t('match.goals')}
        accessibilityRole="summary"
      >
        <Text style={[styles.sectionLabel, { color: colors.text }]}>{t('match.goals')}</Text>
        {goals.length > 0 ? (
          goals.map((e, i) => (
            <MatchEventRow key={`${e.minute}-${i}`} event={e} />
          ))
        ) : (
          <Text style={[styles.noGoalsText, { color: colors.textSecondary }]}>{t('match.noGoals')}</Text>
        )}
      </View>

      {/* Match Info */}
      <View
        style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
        accessibilityLabel={t('match.matchInfo')}
        accessibilityRole="summary"
      >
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
      {match.motm?.name && (
        <View
          style={[styles.motmCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
          accessibilityLabel={`${t('match.manOfTheMatch')}: ${match.motm.name}`}
          accessibilityRole="text"
        >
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

/* ─── Info Row ─────────────────────────────────────────────────────────────── */

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[styles.infoRow, { borderBottomColor: colors.borderLight }]}
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

/* ─── Stats Tab ────────────────────────────────────────────────────────────── */

function StatsTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  if (match.stats.length === 0) {
    return (
      <EmptyState
        icon="stats-chart-outline"
        title={t('match.noStats')}
        message={t('match.noStats')}
      />
    );
  }
  return <MatchStatsView stats={match.stats} />;
}

/* ─── Lineups Helpers ──────────────────────────────────────────────────────── */

function deriveFormation(players: PlayerLineup[]): string {
  const xi = players.slice(0, 11);
  const d = xi.filter((p) => p.position === 'Defender').length;
  const m = xi.filter((p) => p.position === 'Midfielder').length;
  const f = xi.filter((p) => p.position === 'Forward').length;
  return `${d}-${m}-${f}`;
}

function buildGoalMap(events: MatchEvent[], team: 'home' | 'away'): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (const e of events) {
    if (e.type === 'goal' && e.team === team) {
      const mins = map.get(e.playerName) || [];
      mins.push(e.minute);
      map.set(e.playerName, mins);
    }
  }
  return map;
}

/* ─── Pitch Player Circle ─────────────────────────────────────────────────── */

function PitchPlayerCircle({
  player,
  isGK,
  scored,
}: {
  player: PlayerLineup;
  isGK?: boolean;
  scored?: boolean;
}) {
  const lastName = player.name.split(' ').pop() || player.name;
  return (
    <View style={lu.ppWrap}>
      <View style={[lu.ppCircle, isGK && lu.ppCircleGK]}>
        <Text style={lu.ppNum}>{player.jerseyNumber}</Text>
        {scored && (
          <View style={lu.ppGoal}>
            <Ionicons name="football" size={8} color="#fff" />
          </View>
        )}
      </View>
      <View style={lu.ppPill}>
        <Text style={lu.ppName} numberOfLines={1}>
          {lastName}
        </Text>
      </View>
    </View>
  );
}

/* ─── Lineup Player Row ───────────────────────────────────────────────────── */

function LineupRow({
  player,
  goals,
  isLast,
}: {
  player: PlayerLineup;
  goals: number[];
  isLast: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[lu.lrRow, !isLast && { borderBottomWidth: 1, borderBottomColor: colors.borderLight }]}
    >
      <Text style={[lu.lrJersey, { color: colors.textSecondary }]}>{player.jerseyNumber}</Text>
      <PlayerPhoto imageUrl={player.imagePath} playerName={player.name} size={32} />
      <View style={lu.lrInfo}>
        <View style={lu.lrNameRow}>
          <Text style={[lu.lrName, { color: colors.text }]}>{player.name}</Text>
          {player.isCaptain && (
            <View style={lu.lrCBadge}>
              <Text style={lu.lrCText}>C</Text>
            </View>
          )}
        </View>
        <Text style={[lu.lrPos, { color: colors.textSecondary }]}>{player.position}</Text>
      </View>
      {goals.length > 0 && (
        <View style={lu.lrGoal}>
          <Ionicons name="football" size={16} color="#16a34a" />
          <Text style={lu.lrGoalMin}>{goals.map((m) => `${m}'`).join(', ')}</Text>
        </View>
      )}
      {player.substitutedIn != null && (
        <View style={lu.lrSubIn}>
          <Ionicons name="arrow-up" size={14} color="#15803d" />
          <Text style={lu.lrSubInMin}>{player.substitutedIn}&apos;</Text>
        </View>
      )}
      {player.substitutedOut != null && (
        <View style={lu.lrSubOut}>
          <Ionicons name="arrow-down" size={12} color={colors.error} />
          <Text style={[lu.lrSubOutMin, { color: colors.textSecondary }]}>
            {player.substitutedOut}&apos;
          </Text>
        </View>
      )}
      {player.yellowCard && <View style={lu.lrYellow} />}
      {player.redCard && <View style={lu.lrRed} />}
    </View>
  );
}

/* ─── Lineups Tab ──────────────────────────────────────────────────────────── */

function LineupsTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [showHome, setShowHome] = useState(true);

  if (match.homeLineup.length === 0 && match.awayLineup.length === 0) {
    return (
      <EmptyState
        icon="people-outline"
        title={t('match.noLineups')}
        message={t('match.noLineups')}
      />
    );
  }

  const lineup = showHome ? match.homeLineup : match.awayLineup;
  const side: 'home' | 'away' = showHome ? 'home' : 'away';
  const homeFmt = deriveFormation(match.homeLineup);
  const awayFmt = deriveFormation(match.awayLineup);

  const starters = lineup.slice(0, 11);
  const subs = lineup.slice(11);
  const goalMap = buildGoalMap(match.events, side);

  const gk = starters.filter((p) => p.position === 'Goalkeeper');
  const def = starters.filter((p) => p.position === 'Defender');
  const mid = starters.filter((p) => p.position === 'Midfielder');
  const fwd = starters.filter((p) => p.position === 'Forward');

  const MARKING = 'rgba(255,255,255,0.2)';

  return (
    <View>
      {/* Formation Toggle */}
      <View style={lu.fmWrap}>
        <View style={[lu.fmPill, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <Pressable
            style={[lu.fmBtn, showHome && { backgroundColor: colors.primary }]}
            onPress={() => setShowHome(true)}
            accessibilityRole="tab"
            accessibilityState={{ selected: showHome }}
            accessibilityLabel={`${t('match.home')} (${homeFmt})`}
          >
            <Text style={[lu.fmTxt, { color: colors.textSecondary }, showHome && { color: colors.textWhite, fontWeight: '700' }]}>
              {t('match.home')} ({homeFmt})
            </Text>
          </Pressable>
          <Pressable
            style={[lu.fmBtn, !showHome && { backgroundColor: colors.primary }]}
            onPress={() => setShowHome(false)}
            accessibilityRole="tab"
            accessibilityState={{ selected: !showHome }}
            accessibilityLabel={`${t('match.away')} (${awayFmt})`}
          >
            <Text style={[lu.fmTxt, { color: colors.textSecondary }, !showHome && { color: colors.textWhite, fontWeight: '700' }]}>
              {t('match.away')} ({awayFmt})
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Pitch Visualization */}
      <View style={lu.pitchOuter}>
        <LinearGradient colors={['#16a34a', '#15803d']} style={lu.pitch}>
          {/* Pitch markings */}
          <View style={[lu.pitchBorder, { borderColor: MARKING }]} />
          <View style={lu.pitchMidWrap} pointerEvents="none">
            <View style={[lu.pitchMidline, { backgroundColor: MARKING }]} />
          </View>
          <View style={lu.pitchCenterWrap} pointerEvents="none">
            <View style={[lu.pitchCenter, { borderColor: MARKING }]} />
          </View>
          <View style={[lu.pitchPenTop, { borderColor: MARKING }]} />
          <View style={[lu.pitchPenBot, { borderColor: MARKING }]} />

          {/* Forwards */}
          <View style={[lu.posRow, { top: '15%', paddingHorizontal: 28 }]}>
            {fwd.map((p) => (
              <PitchPlayerCircle
                key={p.jerseyNumber}
                player={p}
                scored={(goalMap.get(p.name) || []).length > 0}
              />
            ))}
          </View>

          {/* Midfielders */}
          <View style={[lu.posRow, { top: '40%', paddingHorizontal: 48 }]}>
            {mid.map((p) => (
              <PitchPlayerCircle
                key={p.jerseyNumber}
                player={p}
                scored={(goalMap.get(p.name) || []).length > 0}
              />
            ))}
          </View>

          {/* Defenders */}
          <View style={[lu.posRow, { top: '64%', paddingHorizontal: 24 }]}>
            {def.map((p) => (
              <PitchPlayerCircle
                key={p.jerseyNumber}
                player={p}
                scored={(goalMap.get(p.name) || []).length > 0}
              />
            ))}
          </View>

          {/* Goalkeeper */}
          <View style={[lu.posRow, { top: '84%' }]}>
            {gk.map((p) => (
              <PitchPlayerCircle
                key={p.jerseyNumber}
                player={p}
                isGK
                scored={(goalMap.get(p.name) || []).length > 0}
              />
            ))}
          </View>
        </LinearGradient>
      </View>

      {/* Starting XI */}
      <View style={lu.section}>
        <Text style={[lu.secTitle, { color: colors.textSecondary }]}>
          {t('match.startingXI')}
        </Text>
        <View style={[lu.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          {starters.map((p, i) => (
            <LineupRow
              key={p.jerseyNumber}
              player={p}
              goals={goalMap.get(p.name) || []}
              isLast={i === starters.length - 1}
            />
          ))}
        </View>
      </View>

      {/* Substitutes */}
      {subs.length > 0 && (
        <View style={lu.section}>
          <Text style={[lu.secTitle, { color: colors.textSecondary }]}>
            {t('match.substitutes')}
          </Text>
          <View style={[lu.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            {subs.map((p, i) => (
              <LineupRow
                key={p.jerseyNumber}
                player={p}
                goals={goalMap.get(p.name) || []}
                isLast={i === subs.length - 1}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/* ─── Countdown Timer ──────────────────────────────────────────────────────── */

function CountdownTimer({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    function calcTimeLeft() {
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
    <View
      style={[styles.countdownContainer, { backgroundColor: colors.primaryDark }]}
      accessibilityLabel={`${t('match.kickOffIn')} ${timeLeft.days} ${t('match.days')}, ${timeLeft.hours} ${t('match.hours')}, ${timeLeft.mins} ${t('match.mins')}`}
      accessibilityRole="timer"
    >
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

/* ─── Countdown Box ────────────────────────────────────────────────────────── */

function CountdownBox({ value, label }: { value: number; label: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.countdownBox} accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.countdownValue, { color: colors.textWhite }]}>{String(value).padStart(2, '0')}</Text>
      <Text style={[styles.countdownLabel, { color: colors.textWhite }]}>{label}</Text>
    </View>
  );
}

/* ─── Commentary Tab ───────────────────────────────────────────────────────── */

function CommentaryTab({ match }: { match: MatchDetail }) {
  const { t } = useTranslation();
  const commentary = buildCommentaryFromEvents(
    match.events,
    match.homeTeam.shortName,
    match.awayTeam.shortName,
    match.status,
  );

  if (commentary.length <= 2) {
    return (
      <EmptyState
        icon="chatbubbles-outline"
        title={t('match.noTimeline')}
        message={t('match.noTimeline')}
      />
    );
  }

  return <CommentaryTimeline entries={commentary} />;
}

/* ═══════════════════════════════════════════════════════════════════════════ */
/* ─── Main Screen ──────────────────────────────────────────────────────────── */
/* ═══════════════════════════════════════════════════════════════════════════ */

export function MatchDetailScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const TABS = useMatchTabs();

  const [activeTab, setActiveTab] = useState<MatchTab>('latest');
  const { match, loading, error, refresh } = useMatchDetail(route.params.matchId);

  const handleRetry = useCallback(() => {
    refresh();
  }, [refresh]);

  /* ── Loading state with skeleton ── */
  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('match.matchCentre')} showBack onBack={() => navigation.goBack()} />
        <MatchDetailSkeleton />
      </SafeAreaView>
    );
  }

  /* ── Error state with retry ── */
  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('match.matchCentre')} showBack onBack={() => navigation.goBack()} />
        <EmptyState
          icon="alert-circle-outline"
          title={t('common.error')}
          message={error}
          actionLabel={t('common.retry')}
          onAction={handleRetry}
        />
      </SafeAreaView>
    );
  }

  /* ── Empty state (no match data) ── */
  if (!match) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('match.matchCentre')} showBack onBack={() => navigation.goBack()} />
        <EmptyState
          icon="football-outline"
          title={t('common.noData')}
          message={t('common.noData')}
          actionLabel={t('common.back')}
          onAction={() => navigation.goBack()}
        />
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
        accessibilityRole="scrollbar"
      >
        {activeTab === 'latest' && <LatestTab match={match} />}
        {activeTab === 'stats' && <StatsTab match={match} />}
        {activeTab === 'lineups' && <LineupsTab match={match} />}
        {activeTab === 'commentary' && <CommentaryTab match={match} />}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ─── Styles ───────────────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxl },

  /* Skeleton */
  skeletonContainer: {
    flex: 1,
    paddingTop: spacing.md,
  },

  /* Latest tab */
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
  },
  infoValue: {
    ...typography.bodySmall,
    fontWeight: '500',
  },

  /* MOTM */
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

  /* Empty state */
  noGoalsText: {
    ...typography.bodySmall,
    opacity: 0.5,
  },

  /* Countdown */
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
    fontSize: 24,
  },
  countdownLabel: {
    ...typography.labelSmall,
    opacity: 0.7,
    fontSize: 10,
    textTransform: 'none',
    marginTop: 2,
  },
});

/* ─── Lineup Styles ───────────────────────────────────────────────────────── */

const lu = StyleSheet.create({
  /* Formation toggle */
  fmWrap: { alignItems: 'center', marginVertical: spacing.md },
  fmPill: {
    flexDirection: 'row',
    borderRadius: borderRadius.full,
    padding: spacing.xs,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  fmBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: borderRadius.full },
  fmTxt: { ...typography.caption, fontFamily: fontFamily.bodyMedium, fontWeight: '500' },

  /* Pitch */
  pitchOuter: { marginHorizontal: spacing.md, marginBottom: spacing.lg },
  pitch: {
    aspectRatio: 3 / 4,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: '#166534',
    overflow: 'hidden',
  },
  pitchBorder: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    bottom: 16,
    borderWidth: 2,
    borderRadius: 8,
  },
  pitchMidWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  pitchMidline: { marginHorizontal: 16, height: 1 },
  pitchCenterWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pitchCenter: { width: '25%', aspectRatio: 1, borderRadius: 999, borderWidth: 2 },
  pitchPenTop: {
    position: 'absolute',
    top: 0,
    left: '30%',
    right: '30%',
    height: '13%',
    borderWidth: 2,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  pitchPenBot: {
    position: 'absolute',
    bottom: 0,
    left: '30%',
    right: '30%',
    height: '13%',
    borderWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },

  /* Position row */
  posRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
  },

  /* Pitch player */
  ppWrap: { alignItems: 'center', width: 56 },
  ppCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
    borderWidth: 2,
    borderColor: '#fff',
  },
  ppCircleGK: { backgroundColor: '#facc15' },
  ppNum: { ...typography.caption, fontFamily: fontFamily.bodyBold, fontWeight: '700', color: '#0f172a' },
  ppGoal: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  ppPill: {
    marginTop: 3,
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: spacing.xs,
    maxWidth: 68,
  },
  ppName: { ...typography.overline, fontFamily: fontFamily.bodySemiBold, fontWeight: '600', color: '#fff', textAlign: 'center', textTransform: 'none', letterSpacing: 0 },

  /* Section */
  section: { paddingHorizontal: spacing.md, marginBottom: spacing.lg },
  secTitle: {
    ...typography.labelSmall,
    fontFamily: fontFamily.bodyBold,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  card: {
    borderRadius: borderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },

  /* Lineup row */
  lrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.smd,
    paddingHorizontal: spacing.smd,
  },
  lrJersey: { width: 32, textAlign: 'center', ...typography.label },
  lrInfo: { flex: 1, marginLeft: spacing.smd },
  lrNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  lrName: { ...typography.label, fontFamily: fontFamily.bodyBold, fontWeight: '700' },
  lrPos: { ...typography.caption, marginTop: 1 },
  lrCBadge: {
    backgroundColor: '#fef9c3',
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: spacing.xs,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  lrCText: { ...typography.overline, fontFamily: fontFamily.bodyBold, fontWeight: '700', color: '#a16207', textTransform: 'none', letterSpacing: 0 },
  lrGoal: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  lrGoalMin: { ...typography.caption, fontFamily: fontFamily.bodyBold, fontWeight: '700', color: '#16a34a' },
  lrSubIn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: spacing.xs,
  },
  lrSubInMin: { ...typography.caption, fontFamily: fontFamily.bodyBold, fontWeight: '700', color: '#15803d' },
  lrSubOut: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  lrSubOutMin: { ...typography.overline, textTransform: 'none', letterSpacing: 0 },
  lrYellow: { width: 10, height: 14, borderRadius: 1, backgroundColor: '#F59E0B', marginLeft: spacing.xs },
  lrRed: { width: 10, height: 14, borderRadius: 1, backgroundColor: '#EF4444', marginLeft: spacing.xs },
});

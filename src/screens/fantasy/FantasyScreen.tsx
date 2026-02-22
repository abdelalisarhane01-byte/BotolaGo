import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useFantasyPlayers } from '../../hooks/useFantasyPlayers';
import { useFixtures } from '../../hooks/useFootballData';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { getTransferDeadline, getCurrentGameweek } from '../../services/gameweekProcessor';
import type { FantasyPlayer } from '../../data/mockFantasyData';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'FantasyHub'>;

interface FantasyTeamData {
  team_name: string;
  manager_name: string;
  player_ids: number[];
  total_points: number;
  gw_points: number;
  gameweek_points: number;
  free_transfers: number;
  current_gameweek: number;
  wildcard_used?: number;
  free_hit_used?: number;
  bench_boost_used?: number;
  triple_captain_used?: number;
}

const MAX_USES_PER_CHIP = 2;

interface ChipCardData {
  type: string;
  name: string;
  icon: string;
  color: string;
  usedKey: keyof Pick<FantasyTeamData, 'wildcard_used' | 'free_hit_used' | 'bench_boost_used' | 'triple_captain_used'>;
}

const CHIP_CARDS: ChipCardData[] = [
  { type: 'wildcard', name: 'Wildcard', icon: 'refresh-outline', color: '#FF6F00', usedKey: 'wildcard_used' },
  { type: 'free_hit', name: 'Free Hit', icon: 'flash-outline', color: '#7B1FA2', usedKey: 'free_hit_used' },
  { type: 'bench_boost', name: 'Bench Boost', icon: 'people-outline', color: '#00897B', usedKey: 'bench_boost_used' },
  { type: 'triple_captain', name: 'Triple Cpt', icon: 'trophy-outline', color: '#C62828', usedKey: 'triple_captain_used' },
];

function SectionLink({ icon, label, onPress, colors: themeColors }: { icon: string; label: string; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity style={[styles.sectionLink, { borderBottomColor: themeColors.borderLight }]} onPress={onPress} activeOpacity={0.7}>
      <Ionicons name={icon as any} size={22} color={themeColors.primaryAccent} />
      <Text style={[styles.sectionLinkLabel, { color: themeColors.text }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={themeColors.border} />
    </TouchableOpacity>
  );
}

export function FantasyScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const { players: allFantasyPlayers } = useFantasyPlayers();
  const { fixtures } = useFixtures();

  const [teamData, setTeamData] = useState<FantasyTeamData | null>(null);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deadlineCountdown, setDeadlineCountdown] = useState<string>('');
  const [deadlineDate, setDeadlineDate] = useState<Date | null>(null);

  const currentGameweek = teamData?.current_gameweek || 1;

  // Fetch deadline from gameweek processor
  useEffect(() => {
    async function fetchDeadline() {
      try {
        const gw = await getCurrentGameweek();
        const dl = await getTransferDeadline(gw + 1) || await getTransferDeadline(gw);
        setDeadlineDate(dl);
      } catch {
        setDeadlineDate(null);
      }
    }
    fetchDeadline();
  }, [currentGameweek]);

  // Countdown timer
  useEffect(() => {
    if (!deadlineDate) {
      setDeadlineCountdown('TBD');
      return;
    }

    function updateCountdown() {
      const now = new Date();
      const diff = deadlineDate!.getTime() - now.getTime();
      if (diff <= 0) {
        setDeadlineCountdown(t('transfer.windowClosed', { defaultValue: 'Deadline passed' }));
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      if (days > 0) {
        setDeadlineCountdown(`${days}d ${hours}h ${mins}m`);
      } else {
        setDeadlineCountdown(`${hours}h ${mins}m`);
      }
    }

    updateCountdown();
    const interval = setInterval(updateCountdown, 60000);
    return () => clearInterval(interval);
  }, [deadlineDate, t]);

  const loadTeamData = useCallback(async () => {
    if (!user) {
      setLoadingTeam(false);
      return;
    }
    try {
      const { data } = await supabase
        .from('fantasy_teams')
        .select('*')
        .eq('user_id', user.id)
        .single();
      setTeamData(data || null);
    } catch {
      setTeamData(null);
    } finally {
      setLoadingTeam(false);
    }
  }, [user]);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadTeamData();
    setRefreshing(false);
  }, [loadTeamData]);

  // Squad from team data
  const squadPlayers = useMemo(() => {
    if (!teamData?.player_ids || allFantasyPlayers.length === 0) return [];
    return teamData.player_ids
      .map((id) => allFantasyPlayers.find((p) => p.id === String(id)))
      .filter(Boolean) as FantasyPlayer[];
  }, [teamData, allFantasyPlayers]);

  const hasTeam = teamData !== null && teamData.player_ids && teamData.player_ids.length > 0;

  if (loadingTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
          <Text style={[styles.logoText, { color: colors.primaryDark }]}>{t('fantasy.title')}</Text>
        </View>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}>
        <Text style={[styles.logoText, { color: colors.primaryDark }]}>{t('fantasy.title')}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
      >
        {/* Gameweek Banner */}
        <LinearGradient colors={[colors.primaryDark, colors.primaryAccent]} style={styles.gwBanner}>
          <Text style={[styles.gwLabel, { color: colors.textWhite }]}>{t('fantasy.gameweek')} {currentGameweek}</Text>
          <Text style={styles.gwDeadline}>{t('fantasy.deadline')}: {deadlineCountdown}</Text>
        </LinearGradient>

        {!hasTeam ? (
          /* No Team - Create CTA */
          <View style={[styles.noTeamCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
            <Ionicons name="shield-outline" size={56} color={colors.primaryAccent} style={{ opacity: 0.7 }} />
            <Text style={[styles.noTeamTitle, { color: colors.primaryDark }]}>{t('fantasy.createTeam')}</Text>
            <Text style={[styles.noTeamSubtitle, { color: colors.text }]}>
              {t('fantasy.createTeamDesc')}
            </Text>
            <TouchableOpacity
              style={[styles.createTeamBtn, { backgroundColor: colors.primaryAccent }]}
              onPress={() => navigation.navigate('TeamName')}
              activeOpacity={0.8}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.textWhite} />
              <Text style={[styles.createTeamBtnText, { color: colors.textWhite }]}>{t('fantasy.getStarted')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Team Summary */
          <>
            {/* Quick Stats */}
            <View style={styles.quickStats}>
              <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{teamData?.free_transfers || 1}</Text>
                <Text style={[styles.quickStatLabel, { color: colors.text }]}>{t('fantasy.transfers')}</Text>
              </View>
              <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{teamData?.total_points || 0}</Text>
                <Text style={[styles.quickStatLabel, { color: colors.text }]}>{t('fantasy.totalPts')}</Text>
              </View>
              <View style={[styles.quickStatCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                <Text style={[styles.quickStatValue, { color: colors.primaryDark }]}>{teamData?.gw_points || teamData?.gameweek_points || 0}</Text>
                <Text style={[styles.quickStatLabel, { color: colors.text }]}>{t('fantasy.gwPts')}</Text>
              </View>
            </View>

            {/* Team Name */}
            <View style={[styles.teamNameCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
              <View>
                <Text style={[styles.teamNameText, { color: colors.primaryDark }]}>{teamData?.team_name}</Text>
                <Text style={[styles.managerText, { color: colors.text }]}>{teamData?.manager_name}</Text>
              </View>
              <Text style={[styles.squadCount, { color: colors.primaryAccent }]}>{t('fantasy.squadCount', { count: squadPlayers.length })}</Text>
            </View>
          </>
        )}

        {/* Chips Section */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('fantasy.chips')}</Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigation.navigate('Chips')}
        >
          <View style={styles.chipsGrid}>
            {CHIP_CARDS.map((chip) => {
              const usedCount = teamData ? (teamData[chip.usedKey] || 0) : 0;
              const remaining = MAX_USES_PER_CHIP - usedCount;
              return (
                <View key={chip.type} style={[styles.chipMiniCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
                  <View style={[styles.chipMiniIcon, { backgroundColor: chip.color }]}>
                    <Ionicons name={chip.icon as any} size={18} color={colors.textWhite} />
                  </View>
                  <Text style={[styles.chipMiniName, { color: colors.text }]} numberOfLines={1}>{chip.name}</Text>
                  <Text style={[styles.chipMiniUses, { color: colors.primaryAccent }]}>{remaining}/{MAX_USES_PER_CHIP}</Text>
                </View>
              );
            })}
          </View>
        </TouchableOpacity>

        {/* Navigation Links */}
        <View style={[styles.linksCard, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
          <SectionLink
            icon="football-outline"
            label={hasTeam ? t('fantasy.editTeam') : t('fantasy.createTeam')}
            onPress={() => hasTeam ? navigation.navigate('CreateTeam') : navigation.navigate('TeamName')}
            colors={colors}
          />
          <SectionLink
            icon="swap-horizontal-outline"
            label={t('fantasy.transfers')}
            onPress={() => navigation.navigate('Transfers')}
            colors={colors}
          />
          <SectionLink
            icon="flash-outline"
            label={t('fantasy.specialChips')}
            onPress={() => navigation.navigate('Chips')}
            colors={colors}
          />
          <SectionLink
            icon="podium-outline"
            label={t('fantasy.standings')}
            onPress={() => navigation.navigate('Leagues')}
            colors={colors}
          />
          <SectionLink
            icon="grid-outline"
            label={t('fantasy.fixtureDifficulty')}
            onPress={() => navigation.navigate('FixtureDifficulty')}
            colors={colors}
          />
          <SectionLink
            icon="football"
            label={t('fantasy.setPieceTakers')}
            onPress={() =>
              Alert.alert(t('common.comingSoon'), t('fantasy.setPieceTakersMessage'))
            }
            colors={colors}
          />
          <SectionLink
            icon="help-circle-outline"
            label={t('fantasy.helpRules')}
            onPress={() => navigation.navigate('HelpRules')}
            colors={colors}
          />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  logoText: { ...typography.headline },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.sm },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  gwBanner: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'center',
  },
  gwLabel: {
    ...typography.headlineSmall,
    letterSpacing: 1,
  },
  gwDeadline: {
    ...typography.bodySmall,
    color: 'rgba(255,255,255,0.8)',
    marginTop: spacing.xs,
  },

  // No Team CTA
  noTeamCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
  },
  noTeamTitle: {
    ...typography.headline,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  noTeamSubtitle: {
    ...typography.body,
    opacity: 0.6,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  createTeamBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.lg,
  },
  createTeamBtnText: {
    ...typography.label,
    fontSize: 16,
  },

  // Quick Stats
  quickStats: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.md,
  },
  quickStatCard: {
    flex: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  quickStatValue: { ...typography.headline, fontSize: 18 },
  quickStatLabel: {
    ...typography.labelSmall,
    opacity: 0.5,
    marginTop: spacing.xs,
    textTransform: 'none',
    fontSize: 11,
  },

  // Team Name Card
  teamNameCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
  },
  teamNameText: {
    ...typography.label,
    fontSize: 16,
  },
  managerText: {
    ...typography.bodySmall,
    opacity: 0.5,
    marginTop: 2,
  },
  squadCount: {
    ...typography.label,
    fontSize: 13,
  },

  // Chips Grid
  sectionTitle: {
    ...typography.headlineSmall,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
    marginTop: spacing.lg,
    fontSize: 16,
  },
  chipsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  chipMiniCard: {
    flex: 1,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    gap: 4,
  },
  chipMiniIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipMiniName: {
    ...typography.labelSmall,
    fontSize: 9,
    textTransform: 'none',
  },
  chipMiniUses: {
    ...typography.label,
    fontSize: 11,
  },

  // Navigation Links
  linksCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  sectionLinkLabel: { ...typography.body, flex: 1 },

  bottomSpacer: { height: spacing.xxl },
});

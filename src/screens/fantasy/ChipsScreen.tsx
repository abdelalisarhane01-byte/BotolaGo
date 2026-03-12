import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  RefreshControl,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Chips'>;

type ChipType = 'wildcard' | 'free_hit' | 'bench_boost' | 'triple_captain';

interface ChipDef {
  type: ChipType;
  nameKey: string;
  descKey: string;
  icon: string;
  color: string;
}

const CHIPS: ChipDef[] = [
  { type: 'wildcard', nameKey: 'chips.wildcard', descKey: 'chips.wildcardDesc', icon: '\u{1F0CF}', color: '#3498DB' },
  { type: 'free_hit', nameKey: 'chips.freeHit', descKey: 'chips.freeHitDesc', icon: '\u26A1', color: '#2ECC71' },
  { type: 'bench_boost', nameKey: 'chips.benchBoost', descKey: 'chips.benchBoostDesc', icon: '\u{1F4C8}', color: '#E67E22' },
  { type: 'triple_captain', nameKey: 'chips.tripleCaptain', descKey: 'chips.tripleCaptainDesc', icon: '\u{1F451}', color: '#9B59B6' },
];

const MAX_USES = 2;

export function ChipsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasTeam, setHasTeam] = useState(false);
  const [chipUsage, setChipUsage] = useState<Record<ChipType, number>>({
    wildcard: 0,
    free_hit: 0,
    bench_boost: 0,
    triple_captain: 0,
  });
  const [activeChip, setActiveChip] = useState<ChipType | null>(null);
  const [currentGameweek, setCurrentGameweek] = useState(1);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('active_chip, current_gameweek, player_ids')
        .eq('user_id', user.id)
        .maybeSingle();

      if (teamData) {
        setHasTeam((teamData.player_ids || []).length > 0);
        setActiveChip(teamData.active_chip || null);
        setCurrentGameweek(teamData.current_gameweek || 1);
      } else {
        setHasTeam(false);
      }

      const { data: chipRecords } = await supabase
        .from('fantasy_chips')
        .select('chip_type')
        .eq('user_id', user.id)
        .eq('season_id', BOTOLA_SEASON_ID);

      const counts: Record<ChipType, number> = { wildcard: 0, free_hit: 0, bench_boost: 0, triple_captain: 0 };
      for (const rec of chipRecords || []) {
        const ct = rec.chip_type as ChipType;
        if (ct in counts) counts[ct]++;
      }
      setChipUsage(counts);
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const handleChipAction = useCallback(
    (chipType: ChipType) => {
      const chip = CHIPS.find((c) => c.type === chipType)!;
      const chipName = t(chip.nameKey);
      const usesLeft = MAX_USES - (chipUsage[chipType] || 0);

      if (activeChip === chipType) {
        crossPlatformAlert(
          t('chips.deactivateTitle'),
          t('chips.deactivateMsg'),
          [
            { text: t('chips.keepActive'), style: 'cancel' },
            {
              text: t('chips.deactivate'),
              style: 'destructive',
              onPress: async () => {
                try {
                  await supabase
                    .from('fantasy_chips')
                    .delete()
                    .eq('user_id', user?.id)
                    .eq('chip_type', chipType)
                    .eq('gameweek', currentGameweek)
                    .eq('season_id', BOTOLA_SEASON_ID);

                  await supabase
                    .from('fantasy_teams')
                    .update({ active_chip: null })
                    .eq('user_id', user?.id);

                  setActiveChip(null);
                  setChipUsage((prev) => ({
                    ...prev,
                    [chipType]: Math.max(0, (prev[chipType] || 0) - 1),
                  }));
                } catch (e: any) {
                  crossPlatformAlert(t('common.error'), e?.message || 'Failed');
                }
              },
            },
          ],
        );
        return;
      }

      if (usesLeft <= 0) {
        crossPlatformAlert(t('chips.exhausted'), t('chips.exhaustedMsg'));
        return;
      }

      if (activeChip) {
        crossPlatformAlert(t('chips.anotherActive'), t('chips.anotherActiveMsg'));
        return;
      }

      crossPlatformAlert(
        t('chips.activateTitle'),
        `${t('chips.activateConfirm', { chip: chipName, gw: currentGameweek })}`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('chips.activate'),
            onPress: async () => {
              try {
                const { error: chipError } = await supabase
                  .from('fantasy_chips')
                  .insert({
                    user_id: user?.id,
                    chip_type: chipType,
                    gameweek: currentGameweek,
                    season_id: BOTOLA_SEASON_ID,
                  });
                if (chipError) throw chipError;

                await supabase
                  .from('fantasy_teams')
                  .update({ active_chip: chipType })
                  .eq('user_id', user?.id);

                setActiveChip(chipType);
                setChipUsage((prev) => ({
                  ...prev,
                  [chipType]: (prev[chipType] || 0) + 1,
                }));
              } catch (e: any) {
                crossPlatformAlert(t('common.error'), e?.message || 'Failed');
              }
            },
          },
        ],
      );
    },
    [activeChip, chipUsage, user, currentGameweek, t],
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { borderBottomColor: colors.borderLight }]}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('fantasy.chips')}</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="100%" height={100} radius={borderRadius.sm} />
          <SkeletonLoader width="100%" height={100} radius={borderRadius.sm} style={{ marginTop: spacing.sm }} />
        </View>
      </SafeAreaView>
    );
  }

  if (!hasTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={[styles.headerBar, { borderBottomColor: colors.borderLight }]}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('fantasy.chips')}</Text>
          <View style={styles.backBtn} />
        </View>
        <EmptyState
          icon="flash-outline"
          title={t('chips.noTeam')}
          actionLabel={t('fantasy.getStarted')}
          onAction={() => navigation.navigate('TeamName')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Flat header */}
      <View style={[styles.headerBar, { borderBottomColor: colors.borderLight }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('fantasy.chips')}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaryAccent} colors={[colors.primaryAccent]} />
        }
      >
        {/* 2×2 Chip Grid */}
        <View style={styles.chipGrid}>
          {[0, 1].map((row) => (
            <View key={row} style={styles.chipRow}>
              {CHIPS.slice(row * 2, row * 2 + 2).map((chip) => {
                const used = chipUsage[chip.type] || 0;
                const remaining = MAX_USES - used;
                const isExhausted = remaining <= 0;
                const isActive = activeChip === chip.type;

                return (
                  <View
                    key={chip.type}
                    style={[
                      styles.chipCard,
                      {
                        backgroundColor: chip.color + '0D', // 5% tint
                        borderColor: chip.color + '33', // 20% opacity
                      },
                      isActive && {
                        borderColor: chip.color,
                        borderWidth: 2,
                        shadowColor: chip.color,
                        shadowOffset: { width: 0, height: 0 },
                        shadowOpacity: 0.3,
                        shadowRadius: 6,
                        elevation: 4,
                      },
                      isExhausted && !isActive && { opacity: 0.4 },
                    ]}
                  >
                    {/* Emoji + Name on same line */}
                    <View style={styles.chipNameRow}>
                      <Text style={styles.chipIcon}>{chip.icon}</Text>
                      <Text style={[styles.chipName, { color: colors.text }]} numberOfLines={1}>
                        {t(chip.nameKey)}
                      </Text>
                    </View>

                    {/* 1-line description */}
                    <Text style={[styles.chipDesc, { color: colors.textSecondary }]} numberOfLines={1}>
                      {t(chip.descKey)}
                    </Text>

                    {/* Usage dots + action button */}
                    <View style={styles.chipBottom}>
                      <View style={styles.usageDots}>
                        {Array.from({ length: MAX_USES }).map((_, i) => (
                          <View
                            key={i}
                            style={[
                              styles.usageDot,
                              { backgroundColor: i < used ? colors.border : chip.color },
                            ]}
                          />
                        ))}
                      </View>
                      <Pressable
                        style={[
                          styles.chipActionBtn,
                          isActive
                            ? { backgroundColor: 'transparent', borderWidth: 1, borderColor: chip.color }
                            : isExhausted
                            ? { backgroundColor: colors.textSecondary }
                            : { backgroundColor: colors.success },
                        ]}
                        onPress={() => handleChipAction(chip.type)}
                        disabled={isExhausted && !isActive}
                      >
                        <Text
                          style={[
                            styles.chipActionText,
                            isActive && { color: chip.color },
                          ]}
                        >
                          {isActive
                            ? t('chips.deactivate')
                            : isExhausted
                            ? t('chips.used')
                            : t('chips.activate')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        {/* Bottom text */}
        <Text style={[styles.bottomText, { color: colors.textSecondary }]}>
          {t('chips.appliesToCurrentGW')}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  headerBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    textAlign: 'center',
  },

  /* Loading */
  loadingContainer: {
    padding: spacing.smd,
  },

  scrollContent: {
    padding: spacing.smd,
    paddingBottom: spacing.xl,
  },

  /* 2×2 Grid */
  chipGrid: {
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chipCard: {
    flex: 1,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    padding: spacing.smd,
    minHeight: 100,
    justifyContent: 'space-between',
  },
  chipNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  chipIcon: {
    fontSize: 16,
  },
  chipName: {
    ...typography.bodySmall,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    fontSize: 13,
    flex: 1,
  },
  chipDesc: {
    ...typography.overline,
    textTransform: 'none',
    letterSpacing: 0,
    marginTop: spacing.xs,
  },

  /* Usage dots + action */
  chipBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs + 2,
  },
  usageDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  usageDot: {
    width: spacing.sm,
    height: spacing.sm,
    borderRadius: spacing.xs,
  },
  chipActionBtn: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smd,
    borderRadius: spacing.xs,
    minHeight: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActionText: {
    ...typography.overline,
    fontWeight: '600',
    fontFamily: fontFamily.bodySemiBold,
    color: '#FFFFFF',
    letterSpacing: 0,
    textTransform: 'none',
  },

  /* Bottom text */
  bottomText: {
    ...typography.overline,
    textAlign: 'center',
    marginTop: spacing.smd,
    textTransform: 'none',
    letterSpacing: 0,
  },
});

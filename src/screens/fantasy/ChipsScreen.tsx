import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { SkeletonLoader } from '../../components/common/SkeletonLoader';
import { EmptyState } from '../../components/common/EmptyState';
import { typography, spacing, borderRadius } from '../../core/theme';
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

/* Spec: exactly 4 chips with specific colors and emoji icons */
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
      // Load team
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

      // Load chip usage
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
        // Deactivate
        Alert.alert(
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
                  Alert.alert(t('common.error'), e?.message || 'Failed');
                }
              },
            },
          ],
        );
        return;
      }

      if (usesLeft <= 0) {
        Alert.alert(t('chips.exhausted'), t('chips.exhaustedMsg'));
        return;
      }

      if (activeChip) {
        Alert.alert(t('chips.anotherActive'), t('chips.anotherActiveMsg'));
        return;
      }

      // Activate
      Alert.alert(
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
                Alert.alert(t('common.error'), e?.message || 'Failed');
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
        <LinearGradient colors={['#9B59B6', '#3498DB']} style={styles.gradientHeader}>
          <Text style={styles.gradientTitle}>{t('fantasy.chips')}</Text>
        </LinearGradient>
        <View style={styles.loadingContainer}>
          <SkeletonLoader width="90%" height={120} radius={borderRadius.md} />
          <SkeletonLoader width="90%" height={120} radius={borderRadius.md} style={{ marginTop: spacing.md }} />
        </View>
      </SafeAreaView>
    );
  }

  if (!hasTeam) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <LinearGradient colors={['#9B59B6', '#3498DB']} style={styles.gradientHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.gradientTitle}>{t('fantasy.chips')}</Text>
        </LinearGradient>
        <EmptyState
          icon="flash-outline"
          title={t('chips.noTeam', { defaultValue: 'Create your team first to use chips' })}
          actionLabel={t('fantasy.getStarted')}
          onAction={() => navigation.navigate('TeamName')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Gradient Header (purple → blue) */}
      <LinearGradient colors={['#9B59B6', '#3498DB']} style={styles.gradientHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.gradientTitle}>{t('fantasy.chips')}</Text>
      </LinearGradient>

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
                      { backgroundColor: colors.surface, borderColor: colors.borderLight },
                      isActive && { borderColor: chip.color, borderWidth: 2 },
                      isExhausted && { opacity: 0.4 },
                    ]}
                  >
                    {/* Icon + Name */}
                    <Text style={styles.chipIcon}>{chip.icon}</Text>
                    <Text style={[styles.chipName, { color: colors.text }]}>{t(chip.nameKey)}</Text>

                    {/* Description */}
                    <Text style={[styles.chipDesc, { color: colors.textSecondary || colors.text }]}>
                      {t(chip.descKey)}
                    </Text>

                    {/* Usage dots */}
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
                      <Text style={[styles.usageText, { color: colors.text }]}>
                        {remaining}/{MAX_USES}
                      </Text>
                    </View>

                    {/* Action button */}
                    <TouchableOpacity
                      style={[
                        styles.chipActionBtn,
                        isActive
                          ? { backgroundColor: 'transparent', borderWidth: 1, borderColor: chip.color }
                          : isExhausted
                          ? { backgroundColor: '#9E9E9E' }
                          : { backgroundColor: '#4CAF50' },
                      ]}
                      onPress={() => handleChipAction(chip.type)}
                      disabled={isExhausted && !isActive}
                      activeOpacity={0.7}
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
                          ? `${t('chips.used')} ${used}/${MAX_USES}`
                          : t('chips.activate')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        {/* Bottom text */}
        <Text style={[styles.bottomText, { color: colors.textSecondary || colors.text }]}>
          {t('chips.appliesToCurrentGW')}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Gradient Header */
  gradientHeader: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backBtn: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  gradientTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Loading */
  loadingContainer: {
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.md,
  },

  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },

  /* 2×2 Grid */
  chipGrid: {
    gap: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  chipCard: {
    flex: 1,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
  },
  chipIcon: {
    fontSize: 32,
    marginBottom: spacing.xs,
  },
  chipName: {
    ...typography.label,
    fontSize: 14,
    textAlign: 'center',
  },
  chipDesc: {
    ...typography.bodySmall,
    fontSize: 11,
    opacity: 0.7,
    textAlign: 'center',
    marginTop: spacing.xs,
    lineHeight: 16,
  },

  /* Usage dots */
  usageDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
  },
  usageDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  usageText: {
    ...typography.bodySmall,
    fontSize: 10,
    marginLeft: 4,
  },

  /* Action button */
  chipActionBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    width: '100%',
    alignItems: 'center',
    minHeight: 36,
    justifyContent: 'center',
  },
  chipActionText: {
    ...typography.label,
    fontSize: 12,
    color: '#FFFFFF',
  },

  /* Bottom text */
  bottomText: {
    ...typography.bodySmall,
    fontSize: 12,
    textAlign: 'center',
    marginTop: spacing.lg,
    opacity: 0.6,
  },
});

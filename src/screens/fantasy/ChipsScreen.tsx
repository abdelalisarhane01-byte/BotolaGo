import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header } from '../../components/common';
import { typography, spacing, borderRadius } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'Chips'>;

type ChipType = 'wildcard' | 'free_hit' | 'bench_boost' | 'triple_captain' | 'power_captain';

interface ChipInfo {
  type: ChipType;
  name: string;
  nameKey: string;
  icon: string;
  descriptionKey: string;
  detailDescriptionKey: string;
  color: string;
}

const CHIPS: ChipInfo[] = [
  {
    type: 'wildcard',
    name: 'Wildcard',
    nameKey: 'chips.wildcard',
    icon: 'refresh-outline',
    descriptionKey: 'chips.wildcardDesc',
    detailDescriptionKey: 'chips.wildcardDesc',
    color: '#FF6F00',
  },
  {
    type: 'free_hit',
    name: 'Free Hit',
    nameKey: 'chips.freeHit',
    icon: 'flash-outline',
    descriptionKey: 'chips.freeHitDesc',
    detailDescriptionKey: 'chips.freeHitDesc',
    color: '#7B1FA2',
  },
  {
    type: 'bench_boost',
    name: 'Bench Boost',
    nameKey: 'chips.benchBoost',
    icon: 'people-outline',
    descriptionKey: 'chips.benchBoostDesc',
    detailDescriptionKey: 'chips.benchBoostDesc',
    color: '#00897B',
  },
  {
    type: 'triple_captain',
    name: 'Triple Captain',
    nameKey: 'chips.tripleCaptain',
    icon: 'trophy-outline',
    descriptionKey: 'chips.tripleCaptainDesc',
    detailDescriptionKey: 'chips.tripleCaptainDesc',
    color: '#C62828',
  },
  {
    type: 'power_captain',
    name: 'Power Captain',
    nameKey: 'chips.powerCaptain',
    icon: 'shield-outline',
    descriptionKey: 'chips.powerCaptainDesc',
    detailDescriptionKey: 'chips.powerCaptainDesc',
    color: '#1565C0',
  },
];

const MAX_USES_PER_CHIP = 2;

export function ChipsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [chipUsage, setChipUsage] = useState<Record<ChipType, number>>({
    wildcard: 0,
    free_hit: 0,
    bench_boost: 0,
    triple_captain: 0,
    power_captain: 0,
  });
  const [activeChip, setActiveChip] = useState<ChipType | null>(null);
  const [currentGameweek, setCurrentGameweek] = useState(1);
  const [expandedChip, setExpandedChip] = useState<ChipType | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    loadChipData();
  }, [user]);

  async function loadChipData() {
    try {
      setLoading(true);

      // Load active chip and gameweek from fantasy_teams
      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('active_chip, current_gameweek')
        .eq('user_id', user?.id)
        .single();

      if (teamData) {
        setActiveChip(teamData.active_chip || null);
        setCurrentGameweek(teamData.current_gameweek || 1);
      }

      // Load chip usage counts from fantasy_chips table (source of truth)
      const { data: chipRecords } = await supabase
        .from('fantasy_chips')
        .select('chip_type')
        .eq('user_id', user?.id)
        .eq('season_id', BOTOLA_SEASON_ID);

      const counts: Record<ChipType, number> = {
        wildcard: 0,
        free_hit: 0,
        bench_boost: 0,
        triple_captain: 0,
        power_captain: 0,
      };
      for (const record of chipRecords || []) {
        const ct = record.chip_type as ChipType;
        if (ct in counts) {
          counts[ct]++;
        }
      }
      setChipUsage(counts);
    } catch (e: any) {
      console.warn('Failed to load chip data:', e?.message);
    } finally {
      setLoading(false);
    }
  }

  const handleActivateChip = useCallback(
    (chipType: ChipType) => {
      const chip = CHIPS.find((c) => c.type === chipType);
      if (!chip) return;

      const chipName = t(chip.nameKey);
      const usesLeft = MAX_USES_PER_CHIP - (chipUsage[chipType] || 0);
      if (usesLeft <= 0) {
        Alert.alert(t('chips.exhausted', { defaultValue: 'Chip Exhausted' }), t('chips.exhaustedMsg', { defaultValue: `You have already used ${chipName} ${MAX_USES_PER_CHIP} times this season.` }));
        return;
      }

      if (activeChip === chipType) {
        // Deactivate
        Alert.alert(
          t('chips.deactivateTitle', { defaultValue: `Deactivate ${chipName}?` }),
          t('chips.deactivateMsg', { defaultValue: 'This will cancel the chip for this gameweek.' }),
          [
            { text: t('chips.keepActive', { defaultValue: 'Keep Active' }), style: 'cancel' },
            {
              text: t('chips.deactivate'),
              style: 'destructive',
              onPress: async () => {
                try {
                  // Remove from fantasy_chips (source of truth)
                  await supabase
                    .from('fantasy_chips')
                    .delete()
                    .eq('user_id', user?.id)
                    .eq('chip_type', chipType)
                    .eq('gameweek', currentGameweek)
                    .eq('season_id', BOTOLA_SEASON_ID);

                  // Clear active_chip on fantasy_teams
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
                  Alert.alert(t('common.error'), e?.message || 'Failed to deactivate chip');
                }
              },
            },
          ],
        );
        return;
      }

      if (activeChip) {
        const activeChipName = t(CHIPS.find((c) => c.type === activeChip)?.nameKey || '');
        Alert.alert(
          t('chips.anotherActive', { defaultValue: 'Another Chip Active' }),
          t('chips.anotherActiveMsg', { defaultValue: `You already have ${activeChipName} active. Deactivate it first.` }),
        );
        return;
      }

      // Activate
      Alert.alert(
        t('chips.activateTitle', { defaultValue: `Activate ${chipName}?` }),
        `${t(chip.detailDescriptionKey)}\n\n${t('chips.remaining')}: ${usesLeft - 1}/${MAX_USES_PER_CHIP}`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('chips.activate'),
            onPress: async () => {
              try {
                // Insert into fantasy_chips (source of truth)
                const { error: chipError } = await supabase
                  .from('fantasy_chips')
                  .insert({
                    user_id: user?.id,
                    chip_type: chipType,
                    gameweek: currentGameweek,
                    season_id: BOTOLA_SEASON_ID,
                  });
                if (chipError) throw chipError;

                // Update active_chip on fantasy_teams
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
                Alert.alert(t('common.error'), e?.message || 'Failed to activate chip');
              }
            },
          },
        ],
      );
    },
    [activeChip, chipUsage, user, t],
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <Header title={t('fantasy.specialChips')} showBack onBack={() => navigation.goBack()} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primaryAccent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <Header title={t('fantasy.specialChips')} showBack onBack={() => navigation.goBack()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Info Banner */}
        <View style={[styles.infoBanner, { backgroundColor: colors.primaryAccent + '10', borderColor: colors.primaryAccent + '20' }]}>
          <Ionicons name="information-circle-outline" size={20} color={colors.primaryAccent} />
          <Text style={[styles.infoText, { color: colors.text }]}>
            {t('chips.infoMsg', { defaultValue: `Each chip can be used ${MAX_USES_PER_CHIP} times per season. Only one chip can be active per gameweek.` })}
          </Text>
        </View>

        {/* Gameweek Badge */}
        <View style={styles.gwBadge}>
          <Text style={[styles.gwBadgeText, { color: colors.primaryDark }]}>{t('fantasy.gameweek')} {currentGameweek}</Text>
          {activeChip && (
            <View style={[styles.activeChipIndicator, { backgroundColor: colors.success + '15' }]}>
              <Ionicons name="checkmark-circle" size={14} color={colors.success} />
              <Text style={[styles.activeChipText, { color: colors.success }]}>
                {t(CHIPS.find((c) => c.type === activeChip)?.nameKey || '')} {t('chips.active', { defaultValue: 'Active' })}
              </Text>
            </View>
          )}
        </View>

        {/* Chip Cards */}
        {CHIPS.map((chip) => {
          const usesUsed = chipUsage[chip.type] || 0;
          const usesLeft = MAX_USES_PER_CHIP - usesUsed;
          const isExhausted = usesLeft <= 0;
          const isActive = activeChip === chip.type;
          const isExpanded = expandedChip === chip.type;

          return (
            <View
              key={chip.type}
              style={[
                styles.chipCard,
                { backgroundColor: colors.surface, borderColor: colors.borderLight },
                isExhausted && styles.chipCardExhausted,
                isActive && { borderColor: colors.success, borderWidth: 2 },
              ]}
            >
              {/* Chip Header */}
              <TouchableOpacity
                style={styles.chipHeader}
                onPress={() => setExpandedChip(isExpanded ? null : chip.type)}
                activeOpacity={0.7}
              >
                <View style={[styles.chipIconWrap, { backgroundColor: isExhausted ? colors.border : chip.color }]}>
                  <Ionicons name={chip.icon as any} size={24} color={colors.textWhite} />
                </View>
                <View style={styles.chipInfo}>
                  <Text style={[styles.chipName, { color: colors.text }, isExhausted && { opacity: 0.5 }]}>
                    {t(chip.nameKey)}
                  </Text>
                  <Text style={[styles.chipDescription, { color: colors.text }]}>{t(chip.descriptionKey)}</Text>
                </View>
                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={colors.text}
                  style={{ opacity: 0.4 }}
                />
              </TouchableOpacity>

              {/* Uses Indicator */}
              <View style={styles.usesRow}>
                <Text style={[styles.usesLabel, { color: colors.text }]}>{t('chips.used', { defaultValue: 'Uses' })}:</Text>
                <View style={styles.useDots}>
                  {Array.from({ length: MAX_USES_PER_CHIP }).map((_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.useDot,
                        {
                          backgroundColor:
                            i < usesUsed
                              ? colors.border
                              : chip.color,
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={[styles.usesText, { color: colors.text }]}>
                  {usesLeft}/{MAX_USES_PER_CHIP} {t('chips.remaining')}
                </Text>
              </View>

              {/* Expanded Detail */}
              {isExpanded && (
                <View style={styles.chipDetail}>
                  <Text style={[styles.chipDetailText, { color: colors.text }]}>{t(chip.detailDescriptionKey)}</Text>
                </View>
              )}

              {/* Action Button */}
              <TouchableOpacity
                style={[
                  styles.chipButton,
                  { backgroundColor: colors.primaryAccent },
                  isActive && { backgroundColor: colors.error },
                  isExhausted && { backgroundColor: colors.border },
                ]}
                onPress={() => handleActivateChip(chip.type)}
                disabled={isExhausted && !isActive}
                activeOpacity={0.7}
              >
                {isActive ? (
                  <>
                    <Ionicons name="close-circle-outline" size={18} color={colors.textWhite} />
                    <Text style={[styles.chipButtonText, { color: colors.textWhite }]}>{t('chips.deactivate')}</Text>
                  </>
                ) : isExhausted ? (
                  <>
                    <Ionicons name="lock-closed-outline" size={18} color={colors.textWhite} />
                    <Text style={[styles.chipButtonText, { color: colors.textWhite }]}>{t('chips.exhausted', { defaultValue: 'Exhausted' })}</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="flash-outline" size={18} color={colors.textWhite} />
                    <Text style={[styles.chipButtonText, { color: colors.textWhite }]}>{t('chips.activate')}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          );
        })}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  infoText: {
    ...typography.bodySmall,
    flex: 1,
    fontSize: 13,
  },
  gwBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  gwBadgeText: {
    ...typography.headlineSmall,
    fontSize: 16,
  },
  activeChipIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  activeChipText: {
    ...typography.labelSmall,
    textTransform: 'none',
    fontSize: 12,
  },
  chipCard: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  chipCardExhausted: {
    opacity: 0.6,
  },
  chipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  chipIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipInfo: {
    flex: 1,
    gap: 2,
  },
  chipName: {
    ...typography.label,
    fontSize: 16,
  },
  chipDescription: {
    ...typography.bodySmall,
    opacity: 0.6,
    fontSize: 12,
  },
  usesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  usesLabel: {
    ...typography.labelSmall,
    opacity: 0.5,
    textTransform: 'none',
    fontSize: 11,
  },
  useDots: {
    flexDirection: 'row',
    gap: 4,
  },
  useDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  usesText: {
    ...typography.bodySmall,
    opacity: 0.5,
    fontSize: 11,
  },
  chipDetail: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  chipDetailText: {
    ...typography.bodySmall,
    opacity: 0.7,
    lineHeight: 20,
  },
  chipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  chipButtonText: {
    ...typography.label,
    fontSize: 14,
  },
  bottomSpacer: { height: spacing.xxl },
});

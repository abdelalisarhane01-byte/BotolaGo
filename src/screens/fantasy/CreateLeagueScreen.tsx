import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  Share,
  ActivityIndicator,
} from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { spacing, borderRadius, typography, fontFamily } from '../../core/theme';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../services/supabase';
import { BOTOLA_SEASON_ID } from '../../config/env';
import type { FantasyStackParamList } from '../../core/FantasyStack';

type Props = NativeStackScreenProps<FantasyStackParamList, 'CreateLeague'>;
type LeagueType = 'classic' | 'h2h';
type Step = 'form' | 'success';

const GAMEWEEKS = [22, 23, 24];

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function CreateLeagueScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<Step>('form');
  const [leagueName, setLeagueName] = useState('');
  const [leagueType, setLeagueType] = useState<LeagueType>('classic');
  const [startGW, setStartGW] = useState(GAMEWEEKS[0]);
  const [creating, setCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState('');

  /* ── Gameweek picker via Alert ── */

  const handleGWSelect = useCallback(() => {
    crossPlatformAlert(t('leagues.startGameweek'), undefined, [
      ...GAMEWEEKS.map((gw) => ({
        text: `${t('fantasy.gameweek')} ${gw}`,
        onPress: () => setStartGW(gw),
      })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }, [t]);

  /* ── Create League ── */

  const handleCreate = useCallback(async () => {
    if (!user) {
      crossPlatformAlert(t('leagues.signInRequired'), t('leagues.signInToCreate'));
      return;
    }
    const name = leagueName.trim();
    if (name.length < 3 || name.length > 30) {
      crossPlatformAlert(t('leagues.invalidName'), t('leagues.enterLeagueName'));
      return;
    }

    setCreating(true);
    try {
      const code = generateCode();

      const { data: teamData } = await supabase
        .from('fantasy_teams')
        .select('season_id')
        .eq('user_id', user.id)
        .single();
      const seasonId = teamData?.season_id || BOTOLA_SEASON_ID;

      const { data: league, error: createErr } = await supabase
        .from('fantasy_leagues')
        .insert({
          name,
          code,
          league_type: 'private',
          created_by: user.id,
          season_id: seasonId,
        })
        .select()
        .single();

      if (createErr) throw createErr;

      if (league) {
        await supabase.from('fantasy_league_members').insert({
          league_id: league.id,
          user_id: user.id,
        });
      }

      setCreatedCode(code);
      setStep('success');
    } catch (e: any) {
      crossPlatformAlert(t('common.error'), e?.message || t('leagues.createFailed'));
    } finally {
      setCreating(false);
    }
  }, [user, leagueName, t]);

  /* ── Share Code ── */

  const handleShareCode = useCallback(async () => {
    try {
      await Share.share({ message: `${t('leagues.leagueCode')}: ${createdCode}` });
    } catch {
      /* cancelled */
    }
  }, [createdCode, t]);

  /* ── Progress Dots — Stitch: 3 dots, first wider ── */

  const renderProgress = (activeIdx: number) => (
    <View style={styles.progressRow}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[
            i === activeIdx ? styles.dotActive : styles.dotInactive,
            { backgroundColor: i <= activeIdx ? colors.primary : colors.primary + '33' },
          ]}
        />
      ))}
    </View>
  );

  /* ══════════════════════════════════════════════════
     SUCCESS STEP
     ══════════════════════════════════════════════════ */

  if (step === 'success') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <View style={styles.headerSide} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t('leagues.leagueCreated')}</Text>
          <View style={styles.headerSide} />
        </View>

        {renderProgress(2)}

        <View style={styles.successBody}>
          <Ionicons name="checkmark-circle" size={64} color={colors.success} />
          <Text style={[styles.successTitle, { color: colors.text }]}>{t('leagues.leagueCreated')}</Text>
          <Text style={[styles.codeDisplay, { color: colors.primary }]}>{createdCode}</Text>
          <Text style={[styles.shareHint, { color: colors.textSecondary }]}>
            {t('leagues.shareCodeMsg')}
          </Text>
          <Pressable
            style={[styles.shareBtn, { backgroundColor: colors.primary }]}
            onPress={handleShareCode}
            accessibilityLabel={t('leagues.shareCode')}
          >
            <Ionicons name="share-outline" size={20} color={colors.textWhite} />
            <Text style={styles.shareBtnText}>{t('leagues.shareCode')}</Text>
          </Pressable>
        </View>

        {/* Fixed Footer */}
        <View
          style={[
            styles.footer,
            { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom + spacing.md },
          ]}
        >
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            onPress={() => navigation.goBack()}
            accessibilityLabel={t('common.done')}
          >
            <Text style={styles.primaryBtnText}>{t('common.done')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  /* ══════════════════════════════════════════════════
     FORM STEP
     ══════════════════════════════════════════════════ */

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header — Stitch: Cancel left, centered title, spacer right */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.headerSide}
          accessibilityLabel={t('common.cancel')}
        >
          <Text style={[styles.cancelText, { color: colors.textSecondary }]}>{t('common.cancel')}</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t('leagues.createALeague')}</Text>
        <View style={styles.headerSide} />
      </View>

      {renderProgress(0)}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── League Details ── */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.leagueDetails')}</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('leagues.leagueName')}</Text>
            <View style={styles.inputWrap}>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
                ]}
                placeholder={t('leagues.enterLeagueName')}
                placeholderTextColor={colors.textSecondary}
                value={leagueName}
                onChangeText={setLeagueName}
                maxLength={30}
                accessibilityLabel={t('leagues.leagueName')}
              />
              <Ionicons name="pencil" size={18} color={colors.textSecondary} style={styles.inputIcon} />
            </View>
          </View>
        </View>

        {/* ── League Type ── */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.leagueType')}</Text>

          {/* Classic League */}
          <Pressable
            style={[
              styles.typeCard,
              {
                backgroundColor: colors.card,
                borderColor: leagueType === 'classic' ? colors.primary : colors.border,
                borderWidth: leagueType === 'classic' ? 2 : 1,
              },
            ]}
            onPress={() => setLeagueType('classic')}
            accessibilityLabel={t('leagues.classicLeague')}
          >
            <View style={[styles.typeIcon, { backgroundColor: colors.primary + '1A' }]}>
              <Ionicons name="podium-outline" size={24} color={colors.primary} />
            </View>
            <View style={styles.typeContent}>
              <View style={styles.typeRow}>
                <Text style={[styles.typeTitle, { color: colors.text }]}>{t('leagues.classicLeague')}</Text>
                <View
                  style={[
                    styles.radio,
                    { borderColor: leagueType === 'classic' ? colors.primary : colors.border },
                  ]}
                >
                  {leagueType === 'classic' && (
                    <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />
                  )}
                </View>
              </View>
              <Text style={[styles.typeDesc, { color: colors.textSecondary }]}>
                {t('leagues.classicLeagueDesc')}
              </Text>
            </View>
          </Pressable>

          {/* Head-to-Head */}
          <Pressable
            style={[
              styles.typeCard,
              {
                backgroundColor: colors.card,
                borderColor: leagueType === 'h2h' ? colors.primary : colors.border,
                borderWidth: leagueType === 'h2h' ? 2 : 1,
              },
            ]}
            onPress={() => setLeagueType('h2h')}
            accessibilityLabel={t('leagues.headToHead')}
          >
            <View style={[styles.typeIcon, { backgroundColor: colors.warning + '1A' }]}>
              <Ionicons name="football-outline" size={24} color={colors.warning} />
            </View>
            <View style={styles.typeContent}>
              <View style={styles.typeRow}>
                <Text style={[styles.typeTitle, { color: colors.text }]}>{t('leagues.headToHead')}</Text>
                <View
                  style={[
                    styles.radio,
                    { borderColor: leagueType === 'h2h' ? colors.primary : colors.border },
                  ]}
                >
                  {leagueType === 'h2h' && (
                    <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />
                  )}
                </View>
              </View>
              <Text style={[styles.typeDesc, { color: colors.textSecondary }]}>
                {t('leagues.headToHeadDesc')}
              </Text>
            </View>
          </Pressable>
        </View>

        {/* ── Scoring Starts ── */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('leagues.scoringStarts')}</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              {t('leagues.startGameweek')}
            </Text>
            <Pressable
              style={[styles.selectBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
              onPress={handleGWSelect}
              accessibilityLabel={`${t('leagues.startGameweek')}: ${t('fantasy.gameweek')} ${startGW}`}
            >
              <Text style={[styles.selectValue, { color: colors.text }]}>
                {t('fantasy.gameweek')} {startGW}
              </Text>
              <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Fixed Footer — Stitch: full-width primary "Next Step" + arrow */}
      <View
        style={[
          styles.footer,
          { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom + spacing.md },
        ]}
      >
        <Pressable
          style={[styles.primaryBtn, { backgroundColor: colors.primary }, creating && { opacity: 0.6 }]}
          onPress={handleCreate}
          disabled={creating}
          accessibilityLabel={t('leagues.nextStep')}
        >
          {creating ? (
            <ActivityIndicator size="small" color={colors.textWhite} />
          ) : (
            <>
              <Text style={styles.primaryBtnText}>{t('leagues.nextStep')}</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.textWhite} />
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

/* ── Styles ── */

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header — Stitch: h-14, Cancel left, title center, spacer right */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
  },
  headerSide: {
    width: 60,
  },
  headerTitle: {
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    textAlign: 'center',
    flex: 1,
  },
  cancelText: {
    ...typography.bodySmall,
    fontWeight: '500',
    fontFamily: fontFamily.bodyMedium,
  },

  /* Progress — Stitch: 3 dots, active = wider pill */
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  dotActive: {
    height: 8,
    width: 32,
    borderRadius: borderRadius.full,
  },
  dotInactive: {
    height: 8,
    width: 8,
    borderRadius: borderRadius.full,
  },

  /* Sections */
  section: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.score,
    fontFamily: fontFamily.displayBold,
    fontWeight: '700',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },

  /* Card wrapper */
  card: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  fieldLabel: {
    ...typography.label,
    fontWeight: '500',
    fontFamily: fontFamily.bodyMedium,
    marginBottom: spacing.sm,
  },
  inputWrap: {
    position: 'relative' as const,
  },
  input: {
    height: spacing.xxl,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingRight: 40,
    ...typography.bodySmall,
  },
  inputIcon: {
    position: 'absolute' as const,
    right: spacing.sm,
    top: 14,
  },

  /* Type Cards — Stitch: row layout, icon circle + content + radio */
  typeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  typeIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeContent: {
    flex: 1,
  },
  typeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  typeTitle: {
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.displayBold,
    fontSize: 15,
  },
  typeDesc: {
    ...typography.bodySmall,
    fontSize: 13,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: borderRadius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: borderRadius.full,
  },

  /* Select / Dropdown */
  selectBtn: {
    height: 48,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectValue: {
    ...typography.bodySmall,
  },

  /* Footer — Stitch: fixed bottom, full-width primary button */
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  primaryBtn: {
    height: 48,
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  primaryBtnText: {
    ...typography.body,
    fontWeight: '700',
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },

  /* Success */
  successBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  successTitle: {
    ...typography.headlineSmall,
    marginTop: spacing.sm,
  },
  codeDisplay: {
    ...typography.headlineLarge,
    fontSize: 32,
    letterSpacing: 4,
    marginVertical: spacing.sm,
  },
  shareHint: {
    ...typography.bodySmall,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  shareBtnText: {
    ...typography.label,
    color: '#FFFFFF',
  },
});

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, Button } from '../../components/common';
import { TeamLogo } from '../../components/league/TeamLogo';
import { typography, spacing, borderRadius } from '../../core/theme';
import { ALL_TEAMS_FOR_PICKER } from '../../data/teams';
import { useAuth } from '../../context/AuthContext';
import { getOnboardingPrefs, setFavouriteTeam } from '../../store/onboardingStorage';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'FavouriteTeam'>;

export function FavouriteTeamScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { updateProfile } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    getOnboardingPrefs().then((p) => {
      if (p.favouriteTeamId) setSelectedId(p.favouriteTeamId);
    });
  }, []);

  const handleContinue = async () => {
    if (selectedId) {
      await setFavouriteTeam(selectedId);
      await updateProfile({ favourite_team_id: selectedId }).catch(() => {});
      navigation.navigate('OtherTeams');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      <Header
        title={t('onboarding.favouriteTeam')}
        showBack
        onBack={() => navigation.goBack()}
      />

      {/* Header illustration */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primaryAccent]}
        style={styles.headerIllustration}
      >
        <Ionicons name="people" size={32} color="rgba(255,255,255,0.3)" />
        <Ionicons name="football" size={48} color="rgba(255,255,255,0.4)" />
        <Ionicons name="trophy" size={32} color="rgba(255,255,255,0.3)" />
      </LinearGradient>

      <Text style={[styles.subtitle, { color: colors.text }]}>{t('onboarding.favouriteTeam')}</Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {ALL_TEAMS_FOR_PICKER.map((team) => {
            const isSelected = selectedId === team.id;
            return (
              <TouchableOpacity
                key={team.id}
                style={[styles.card, isSelected && { borderColor: colors.primaryAccent, backgroundColor: colors.background }]}
                onPress={() => setSelectedId(team.id)}
                activeOpacity={0.8}
              >
                <TeamLogo team={team} size={44} />
                <Text style={[styles.teamName, { color: colors.text }]} numberOfLines={2}>
                  {team.name}
                </Text>
                {isSelected && (
                  <View style={styles.checkmark}>
                    <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.borderLight }]}>
        <Button
          title={t('onboarding.continue')}
          onPress={handleContinue}
          disabled={!selectedId}
          fullWidth
          style={[styles.continueBtn, { backgroundColor: colors.accentPink }, !selectedId ? styles.continueBtnDisabled : undefined]}
          textStyle={[styles.continueBtnText, { color: colors.textWhite }]}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerIllustration: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
  },
  subtitle: {
    ...typography.body,
    paddingHorizontal: spacing.md,
    marginVertical: spacing.md,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -spacing.xs,
  },
  card: {
    width: '33.33%',
    padding: spacing.xs,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: borderRadius.md,
  },
  teamName: {
    ...typography.labelSmall,
    marginTop: spacing.xs,
    textAlign: 'center',
    textTransform: 'none',
  },
  checkmark: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  continueBtn: {},
  continueBtnDisabled: {
    opacity: 0.5,
  },
  continueBtnText: {},
});

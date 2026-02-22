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
import { typography, spacing } from '../../core/theme';
import { BOTOLA_TEAMS } from '../../data/teams';
import { useAuth } from '../../context/AuthContext';
import { getOnboardingPrefs, setFollowedTeams } from '../../store/onboardingStorage';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'OtherTeams'>;

export function OtherTeamsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { updateProfile } = useAuth();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    getOnboardingPrefs().then((p) => {
      if (p.followedTeamIds?.length) setSelectedIds(new Set(p.followedTeamIds));
    });
  }, []);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      <Header title={t('onboarding.otherTeams')} showBack onBack={() => navigation.goBack()} />

      {/* Header illustration */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primaryAccent]}
        style={styles.headerIllustration}
      >
        <Ionicons name="shield" size={28} color="rgba(255,255,255,0.25)" />
        <Ionicons name="shield" size={36} color="rgba(255,255,255,0.35)" />
        <Ionicons name="shield" size={44} color="rgba(255,255,255,0.45)" />
        <Ionicons name="shield" size={36} color="rgba(255,255,255,0.35)" />
        <Ionicons name="shield" size={28} color="rgba(255,255,255,0.25)" />
      </LinearGradient>

      <Text style={[styles.subtitle, { color: colors.text }]}>{t('onboarding.otherTeamsSubtitle')}</Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {BOTOLA_TEAMS.map((team) => {
          const isSelected = selectedIds.has(team.id);
          return (
            <TouchableOpacity
              key={team.id}
              style={[styles.row, { borderBottomColor: colors.borderLight }]}
              onPress={() => toggle(team.id)}
              activeOpacity={0.7}
            >
              <TeamLogo team={team} size={40} />
              <Text style={[styles.teamName, { color: colors.text }]}>{team.name}</Text>
              {isSelected && (
                <Ionicons name="checkmark-circle" size={24} color={colors.primaryAccent} />
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.borderLight }]}>
        <Button
          title={t('onboarding.continue')}
          onPress={async () => {
            const ids = Array.from(selectedIds);
            await setFollowedTeams(ids);
            await updateProfile({ followed_team_ids: ids }).catch(() => {});
            navigation.navigate('Notifications');
          }}
          style={[styles.continueBtn, { backgroundColor: colors.accentPink }]}
          textStyle={[styles.continueBtnText, { color: colors.textWhite }]}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerIllustration: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  subtitle: {
    ...typography.body,
    paddingHorizontal: spacing.md,
    marginVertical: spacing.md,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
  },
  teamName: {
    ...typography.body,
    flex: 1,
    marginLeft: spacing.md,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  continueBtn: {},
  continueBtnText: {},
});

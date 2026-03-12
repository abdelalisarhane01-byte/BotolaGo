import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { crossPlatformAlert } from '../../utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../context/ThemeContext';
import { Header, Button, ToggleRow } from '../../components/common';
import { typography, spacing } from '../../core/theme';
import { BOTOLA_TEAMS } from '../../data/teams';
import { useAuth } from '../../context/AuthContext';
import { getOnboardingPrefs, setNotificationPrefs } from '../../store/onboardingStorage';
import type { OnboardingStackParamList } from '../../core/navigation';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { updateProfile } = useAuth();
  const [fantasy, setFantasy] = useState(false);
  const [botola, setBotola] = useState(false);
  const [favouriteTeam, setFavouriteTeam] = useState(true);
  const [allTeams, setAllTeams] = useState(false);
  const [teamToggles, setTeamToggles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    getOnboardingPrefs().then((p) => {
      if (p.notificationPrefs) {
        setFantasy(p.notificationPrefs.fantasy);
        setBotola(p.notificationPrefs.botola);
        setFavouriteTeam(p.notificationPrefs.favouriteTeam);
        setAllTeams(p.notificationPrefs.allTeams);
        setTeamToggles(
          Object.fromEntries(
            BOTOLA_TEAMS.map((tm) => [tm.id, p.notificationPrefs![tm.id] ?? false])
          )
        );
      }
    });
  }, []);

  const setTeam = (id: string, value: boolean) => {
    setTeamToggles((prev) => ({ ...prev, [id]: value }));
  };

  const saveAndGoToEmail = async () => {
    const prefs = { fantasy, botola, favouriteTeam, allTeams, ...teamToggles };
    await setNotificationPrefs(prefs);
    await updateProfile({ notification_prefs: prefs }).catch(() => {});
    navigation.navigate('EmailPrefs');
  };

  const handleContinue = () => {
    crossPlatformAlert(
      t('onboarding.notificationsAlert'),
      t('onboarding.notificationsAlertMessage'),
      [
        { text: t('onboarding.notNow'), onPress: saveAndGoToEmail, style: 'cancel' },
        { text: t('onboarding.allow'), onPress: saveAndGoToEmail },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Header
        title={t('onboarding.notificationsTitle')}
        showBack
        onBack={() => navigation.goBack()}
      />

      {/* Header illustration */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primaryAccent]}
        style={styles.headerIllustration}
      >
        <Ionicons name="notifications" size={44} color="rgba(255,255,255,0.4)" />
        <Ionicons name="football-outline" size={24} color="rgba(255,255,255,0.3)" style={{ position: 'absolute', right: '30%', top: 8 }} />
      </LinearGradient>

      <Text style={[styles.subtitle, { color: colors.text }]}>{t('onboarding.notificationsSubtitle')}</Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ToggleRow
          label={t('onboarding.fantasyBotolaGo')}
          value={fantasy}
          onValueChange={setFantasy}
        />
        <ToggleRow
          label={t('onboarding.botolaGo')}
          value={botola}
          onValueChange={setBotola}
        />
        <ToggleRow
          label={t('onboarding.favouriteTeamNotif')}
          value={favouriteTeam}
          onValueChange={setFavouriteTeam}
        />

        <Text style={[styles.sectionHeader, { color: colors.text }]}>{t('onboarding.otherTeamsSection')}</Text>
        <ToggleRow
          label={t('onboarding.allTeams')}
          value={allTeams}
          onValueChange={setAllTeams}
        />
        {BOTOLA_TEAMS.map((team) => (
          <ToggleRow
            key={team.id}
            label={team.name}
            value={teamToggles[team.id] ?? false}
            onValueChange={(v) => setTeam(team.id, v)}
          />
        ))}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.borderLight, backgroundColor: colors.surface }]}>
        <Button
          title={t('onboarding.continue')}
          onPress={handleContinue}
          style={[styles.continueBtn, { backgroundColor: colors.accentPink }]}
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  subtitle: {
    ...typography.body,
    paddingHorizontal: spacing.md,
    marginVertical: spacing.sm,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  sectionHeader: {
    ...typography.label,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  continueBtn: {},
  continueBtnText: {},
});

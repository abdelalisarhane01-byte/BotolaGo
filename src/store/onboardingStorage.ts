import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  FAVOURITE_TEAM_ID: '@botolago/favouriteTeamId',
  FOLLOWED_TEAM_IDS: '@botolago/followedTeamIds',
  NOTIFICATION_PREFS: '@botolago/notificationPrefs',
  EMAIL_PREFS: '@botolago/emailPrefs',
  ONBOARDING_COMPLETE: '@botolago/onboardingComplete',
  QUIZ_ANSWERS: '@botolago/quizAnswers',
} as const;

export interface NotificationPrefs {
  fantasy: boolean;
  botola: boolean;
  favouriteTeam: boolean;
  allTeams: boolean;
  [teamId: string]: boolean;
}

export interface EmailPrefs {
  [sponsor: string]: boolean;
}

export interface OnboardingPrefs {
  favouriteTeamId: string | null;
  followedTeamIds: string[];
  notificationPrefs: NotificationPrefs | null;
  emailPrefs: EmailPrefs | null;
}

const defaultNotificationPrefs: NotificationPrefs = {
  fantasy: false,
  botola: false,
  favouriteTeam: true,
  allTeams: false,
};

export async function getOnboardingPrefs(): Promise<OnboardingPrefs> {
  try {
    const [favouriteTeamId, followedTeamIds, notificationPrefs, emailPrefs] =
      await Promise.all([
        AsyncStorage.getItem(KEYS.FAVOURITE_TEAM_ID),
        AsyncStorage.getItem(KEYS.FOLLOWED_TEAM_IDS).then((s) =>
          s ? JSON.parse(s) : []
        ),
        AsyncStorage.getItem(KEYS.NOTIFICATION_PREFS).then((s) =>
          s ? { ...defaultNotificationPrefs, ...JSON.parse(s) } : null
        ),
        AsyncStorage.getItem(KEYS.EMAIL_PREFS).then((s) => (s ? JSON.parse(s) : null)),
      ]);
    return {
      favouriteTeamId: favouriteTeamId ?? null,
      followedTeamIds: Array.isArray(followedTeamIds) ? followedTeamIds : [],
      notificationPrefs,
      emailPrefs,
    };
  } catch {
    return {
      favouriteTeamId: null,
      followedTeamIds: [],
      notificationPrefs: null,
      emailPrefs: null,
    };
  }
}

export async function setFavouriteTeam(teamId: string | null): Promise<void> {
  if (teamId) {
    await AsyncStorage.setItem(KEYS.FAVOURITE_TEAM_ID, teamId);
  } else {
    await AsyncStorage.removeItem(KEYS.FAVOURITE_TEAM_ID);
  }
}

export async function setFollowedTeams(teamIds: string[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.FOLLOWED_TEAM_IDS, JSON.stringify(teamIds));
}

export async function setNotificationPrefs(
  prefs: Partial<NotificationPrefs>
): Promise<void> {
  const current = await AsyncStorage.getItem(KEYS.NOTIFICATION_PREFS).then((s) =>
    s ? { ...defaultNotificationPrefs, ...JSON.parse(s) } : defaultNotificationPrefs
  );
  await AsyncStorage.setItem(
    KEYS.NOTIFICATION_PREFS,
    JSON.stringify({ ...current, ...prefs })
  );
}

export async function setEmailPrefs(prefs: EmailPrefs): Promise<void> {
  await AsyncStorage.setItem(KEYS.EMAIL_PREFS, JSON.stringify(prefs));
}

export async function setOnboardingComplete(): Promise<void> {
  await AsyncStorage.setItem(KEYS.ONBOARDING_COMPLETE, 'true');
}

export async function getOnboardingComplete(): Promise<boolean> {
  const v = await AsyncStorage.getItem(KEYS.ONBOARDING_COMPLETE);
  return v === 'true';
}

// --- Quiz persistence ---

export async function getQuizAnswers(quizId: string): Promise<(number | null)[]> {
  try {
    const raw = await AsyncStorage.getItem(`${KEYS.QUIZ_ANSWERS}/${quizId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function setQuizAnswers(quizId: string, answers: (number | null)[]): Promise<void> {
  await AsyncStorage.setItem(`${KEYS.QUIZ_ANSWERS}/${quizId}`, JSON.stringify(answers));
}

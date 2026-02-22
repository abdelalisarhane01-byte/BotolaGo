import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type OnboardingStackParamList = {
  Welcome: undefined;
  FavouriteTeam: undefined;
  OtherTeams: undefined;
  Notifications: undefined;
  EmailPrefs: undefined;
  CreatePassword: undefined;
  VerifyEmail: { email?: string };
  Login: undefined;
  MainTabs: undefined;
};

export type OnboardingStackScreenProps<T extends keyof OnboardingStackParamList> =
  NativeStackScreenProps<OnboardingStackParamList, T>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends OnboardingStackParamList {}
  }
}

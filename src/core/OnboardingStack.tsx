import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WelcomeScreen } from '../screens/onboarding/WelcomeScreen';
import { FavouriteTeamScreen } from '../screens/onboarding/FavouriteTeamScreen';
import { OtherTeamsScreen } from '../screens/onboarding/OtherTeamsScreen';
import { NotificationsScreen } from '../screens/onboarding/NotificationsScreen';
import { EmailPrefsScreen } from '../screens/onboarding/EmailPrefsScreen';
import { CreatePasswordScreen } from '../screens/auth/CreatePasswordScreen';
import { VerifyEmailScreen } from '../screens/auth/VerifyEmailScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { MainTabNavigator } from './MainTabNavigator';
import type { OnboardingStackParamList } from './navigation';

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

export function OnboardingStack() {
  return (
    <Stack.Navigator
      initialRouteName="Welcome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="FavouriteTeam" component={FavouriteTeamScreen} />
      <Stack.Screen name="OtherTeams" component={OtherTeamsScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="EmailPrefs" component={EmailPrefsScreen} />
      <Stack.Screen name="CreatePassword" component={CreatePasswordScreen} />
      <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen
        name="MainTabs"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

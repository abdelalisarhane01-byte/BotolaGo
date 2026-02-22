import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useAppTheme } from '../context/ThemeContext';
import { OfflineProvider } from '../context/OfflineContext';
import { OnboardingStack } from './OnboardingStack';
import { MainTabNavigator } from './MainTabNavigator';
import { colors } from './theme';
import '../i18n'; // initialize i18n

function RootNavigator() {
  const { user, loading, profile } = useAuth();

  if (loading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={colors.primaryAccent} />
      </View>
    );
  }

  // Not signed in → show onboarding / auth screens
  if (!user) {
    return <OnboardingStack />;
  }

  // Signed in but onboarding not complete → show onboarding
  if (!profile?.onboarding_complete) {
    return <OnboardingStack />;
  }

  // Fully authenticated → show main app
  return <MainTabNavigator />;
}

function ThemedStatusBar() {
  const { isDark } = useAppTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <OfflineProvider>
          <AuthProvider>
            <NavigationContainer>
              <ThemedStatusBar />
              <RootNavigator />
            </NavigationContainer>
          </AuthProvider>
        </OfflineProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surfaceWhite,
  },
});

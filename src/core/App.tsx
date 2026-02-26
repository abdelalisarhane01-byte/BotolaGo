import React, { useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useAppTheme } from '../context/ThemeContext';
import { OfflineProvider } from '../context/OfflineContext';
import { OnboardingStack } from './OnboardingStack';
import { MainTabNavigator } from './MainTabNavigator';
import { AnimatedSplashScreen } from '../screens/AnimatedSplashScreen';
import '../i18n'; // initialize i18n

function RootNavigator() {
  const { user, loading, profile } = useAuth();
  const { colors } = useAppTheme();

  if (loading) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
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
  const [splashDone, setSplashDone] = useState(false);

  if (!splashDone) {
    return <AnimatedSplashScreen onAnimationComplete={() => setSplashDone(true)} />;
  }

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
  },
});

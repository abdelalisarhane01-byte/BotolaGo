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

// ─── Custom Fonts ────────────────────────────────────────────────────────────
import { useFonts as useTajawal } from '@expo-google-fonts/tajawal';
import { useFonts as useRubik } from '@expo-google-fonts/rubik';
import {
  Tajawal_400Regular,
  Tajawal_500Medium,
  Tajawal_700Bold,
  Tajawal_800ExtraBold,
  Tajawal_900Black,
} from '@expo-google-fonts/tajawal';
import {
  Rubik_400Regular,
  Rubik_500Medium,
  Rubik_600SemiBold,
  Rubik_700Bold,
  Rubik_800ExtraBold,
} from '@expo-google-fonts/rubik';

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

  // Load custom fonts
  const [tajawalLoaded] = useTajawal({
    Tajawal_400Regular,
    Tajawal_500Medium,
    Tajawal_700Bold,
    Tajawal_800ExtraBold,
    Tajawal_900Black,
  });
  const [rubikLoaded] = useRubik({
    Rubik_400Regular,
    Rubik_500Medium,
    Rubik_600SemiBold,
    Rubik_700Bold,
    Rubik_800ExtraBold,
  });

  const fontsLoaded = tajawalLoaded && rubikLoaded;

  // Show splash until animation completes. Fonts load in parallel.
  if (!splashDone) {
    return <AnimatedSplashScreen onAnimationComplete={() => setSplashDone(true)} />;
  }

  // If splash is done but fonts still loading, show a minimal loading screen
  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color="#0055FF" />
      </View>
    );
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

import React, { useEffect, useRef } from 'react';
import {
  Text,
  Animated,
  Easing,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { useTranslation } from 'react-i18next';

interface AnimatedSplashScreenProps {
  onAnimationComplete: () => void;
}

/**
 * Branded 2.5-second launch animation — Option B (full icon).
 *
 * Sequence:
 *   0-800ms   Icon scales 0.3→1.0 + fades in (spring)
 *   600-1200ms "BOTOLA GO" text reveals (translateY + opacity)
 *   1000-1400ms Tagline fades in
 *   1400-2200ms Hold
 *   2200-2500ms Entire screen fades out → onAnimationComplete()
 */
export function AnimatedSplashScreen({ onAnimationComplete }: AnimatedSplashScreenProps) {
  const { t } = useTranslation();

  // Phase 1 — Icon
  const iconScale = useRef(new Animated.Value(0.3)).current;
  const iconOpacity = useRef(new Animated.Value(0)).current;

  // Phase 2 — Title
  const titleTranslateY = useRef(new Animated.Value(20)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;

  // Phase 3 — Tagline
  const taglineOpacity = useRef(new Animated.Value(0)).current;

  // Phase 5 — Screen fade out
  const screenOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Phase 1 (0ms → 800ms): Icon fades + scales in
    Animated.parallel([
      Animated.spring(iconScale, {
        toValue: 1,
        damping: 12,
        stiffness: 100,
        useNativeDriver: true,
      }),
      Animated.timing(iconOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();

    // Phase 2 (600ms → 1200ms): "BOTOLA GO" text reveal
    const titleTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }, 600);

    // Phase 3 (1000ms → 1400ms): Tagline fade
    const taglineTimer = setTimeout(() => {
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }, 1000);

    // Phase 5 (2200ms → 2500ms): Fade out entire screen
    const fadeOutTimer = setTimeout(() => {
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          onAnimationComplete();
        }
      });
    }, 2200);

    return () => {
      clearTimeout(titleTimer);
      clearTimeout(taglineTimer);
      clearTimeout(fadeOutTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
      <StatusBar hidden />

      {/* App icon */}
      <Animated.Image
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        source={require('../assets/images/icon_1024x1024.png')}
        style={[
          styles.icon,
          {
            opacity: iconOpacity,
            transform: [{ scale: iconScale }],
          },
        ]}
        resizeMode="contain"
      />

      {/* BOTOLA GO text — hardcoded, never translated */}
      <Animated.View
        style={{
          opacity: titleOpacity,
          transform: [{ translateY: titleTranslateY }],
        }}
      >
        <Text style={styles.titleRow}>
          <Text style={styles.titleWhite}>BOTOLA </Text>
          <Text style={styles.titleBlue}>GO</Text>
        </Text>
      </Animated.View>

      {/* Tagline — localized */}
      <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
        {t('splash.tagline')}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A1A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    width: 120,
    height: 120,
    marginBottom: 24,
  },
  titleRow: {
    textAlign: 'center',
  },
  titleWhite: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 6,
  },
  titleBlue: {
    color: '#0055FF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 6,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 2,
    marginTop: 12,
  },
});

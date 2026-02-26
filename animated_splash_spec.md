# BOTOLA GO — Animated Splash Screen Spec

## OVERVIEW
A 2.5-second branded launch animation that plays every time the app opens, before showing the Welcome or Main screen. Uses React Native Animated API only (no Lottie, no Reanimated dependency).

## FILE: src/screens/AnimatedSplashScreen.tsx

## BACKGROUND
- Full screen, backgroundColor: '#0A0A1A' (near-black with blue tint)
- StatusBar: hidden during animation
- No safe area insets — truly full screen edge-to-edge

## ANIMATION SEQUENCE (total: 2500ms)

### Phase 1: Football rolls in (0ms → 600ms)
- The football from icon_1024x1024.png enters from the RIGHT edge of the screen
- Start position: translateX = screenWidth (off-screen right)
- End position: translateX = 0 (centered)
- Uses Animated.spring with damping: 12, stiffness: 100 (slight bounce on arrival)
- Ball also rotates: from 0deg → 720deg (2 full spins) during the travel
- Ball size: 120px × 120px
- NOTE: Extract just the football as a separate asset (football_icon.png). If not available, use the full icon_1024x1024.png scaled to show just the ball portion, OR use a clean football emoji ⚽ at 120px as fallback.

### Phase 2: "G" letter fades in (400ms → 800ms)
- Starts at 400ms (overlaps slightly with ball landing)
- The blue "G" fades in from opacity 0 → 1
- Simultaneously scales from 0.7 → 1.0
- Position: to the LEFT of the football (like the icon layout)
- Uses Animated.timing with duration: 400, easing: Easing.out(Easing.cubic)
- "G" rendered as Text: fontSize 140, fontWeight '900', color '#0055FF', fontStyle 'italic'

### Phase 3: Speed lines sweep (600ms → 1000ms)
- 3 curved lines (like the swoosh above "GO" in the icon) sweep from left to right
- Each line is a thin View (height: 2, backgroundColor: '#0055FF', opacity: 0.6)
- Staggered: line 1 at 600ms, line 2 at 700ms, line 3 at 800ms
- Each line: translateX from -screenWidth → screenWidth over 400ms
- Lines positioned above and to the right of the "G", mimicking the icon's speed streaks

### Phase 4: "BOTOLA GO" text reveal (1000ms → 1600ms)
- Below the icon area, centered
- "BOTOLA" in white, "GO" in #0055FF
- Font: fontSize 32, fontWeight '800', letterSpacing 6
- Animation: translateY from 20 → 0 + opacity 0 → 1
- Duration: 600ms, easing: Easing.out(Easing.cubic)

### Phase 5: Tagline fade (1400ms → 1800ms)
- Below "BOTOLA GO"
- Text: "Moroccan Football. Your Way." (or localized via t())
- fontSize 13, fontWeight '400', color: 'rgba(255,255,255,0.5)', letterSpacing 2
- Simple opacity 0 → 1 over 400ms

### Phase 6: Hold + fade out (1800ms → 2500ms)
- Hold everything visible for 400ms (1800-2200ms)
- Then entire screen fades out: opacity 1 → 0 over 300ms (2200-2500ms)
- On fade complete: call onAnimationComplete() prop

## LAYOUT STRUCTURE
```
<View style={{ flex: 1, backgroundColor: '#0A0A1A', justifyContent: 'center', alignItems: 'center' }}>
  <StatusBar hidden />
  
  {/* Speed lines layer (behind icon) */}
  <View style={{ position: 'absolute', top: '40%', left: 0, right: 0 }}>
    {speedLines}
  </View>
  
  {/* Icon row: G + Football */}
  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
    <Animated.Text style={gLetterAnimStyle}>G</Animated.Text>
    <Animated.Image source={footballIcon} style={[{ width: 120, height: 120 }, ballAnimStyle]} />
  </View>
  
  {/* BOTOLA GO text */}
  <Animated.View style={titleAnimStyle}>
    <Text>
      <Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '800', letterSpacing: 6 }}>BOTOLA </Text>
      <Text style={{ color: '#0055FF', fontSize: 32, fontWeight: '800', letterSpacing: 6 }}>GO</Text>
    </Text>
  </Animated.View>
  
  {/* Tagline */}
  <Animated.Text style={[taglineStyle, taglineAnimStyle]}>
    {t('splash.tagline')}
  </Animated.Text>
</View>
```

## INTEGRATION IN App.tsx
```typescript
const [splashDone, setSplashDone] = useState(false);

if (!splashDone) {
  return <AnimatedSplashScreen onAnimationComplete={() => setSplashDone(true)} />;
}

// ... rest of app (NavigationContainer, etc.)
```

## ASSET REQUIREMENTS
Option A (preferred): Create a cropped `football_only.png` from icon_1024x1024.png — just the black & white football, transparent background. Place in assets/.
Option B (fallback): Use the full icon_1024x1024.png as a single animated element (no separate G + ball, just the whole icon scales/fades in). Simpler but less dynamic.

If Option A is not feasible without image editing tools, use Option B:
- Full icon fades + scales in: scale 0.3 → 1.0, opacity 0 → 1, duration 800ms with spring
- Then "BOTOLA GO" text reveals below
- Then tagline
- Same hold + fade out timing

## TRANSLATION KEYS
```json
// en.json
"splash.tagline": "Moroccan Football. Your Way."

// fr.json  
"splash.tagline": "Le Football Marocain. À Votre Façon."

// ar.json
"splash.tagline": "الكرة المغربية. على طريقتك."
```

## RULES
- Use React Native `Animated` API only. No react-native-reanimated. No Lottie.
- Animated.parallel and Animated.sequence for orchestration
- useNativeDriver: true on ALL animations (opacity, transform only)
- Total duration exactly 2500ms — not longer
- No skip button. No tap to dismiss. It always plays fully.
- Background stays '#0A0A1A' (not theme-dependent — splash is always dark)
- "BOTOLA GO" is NEVER translated — hardcoded string, not from t()
- Only the tagline uses t()
- If the app was already loaded (hot reload / dev), splash still plays

## EXPO STATIC SPLASH (app.json)
Keep the existing static splash screen in app.json as-is — it shows during JS bundle load. The AnimatedSplashScreen takes over immediately after React mounts. The transition should feel seamless: static splash (white/brand) → animated splash (dark) → app.

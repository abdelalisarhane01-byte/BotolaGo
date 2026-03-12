# BotolaGo Design Audit

**Date:** 2026-03-12
**Scope:** Full UI layer audit — 40 screens, 38 components, theme system, navigation

---

## 1. Architecture Overview

| Layer | Count | Notes |
|-------|-------|-------|
| Screens | 40 | 5 stacks: Botola, Fantasy, Latest, Stats, More + Onboarding + Auth |
| Shared Components | 38 | Good component library in `src/components/` |
| Theme System | 2 files | Static tokens (`core/theme.ts`) + Dynamic context (`ThemeContext.tsx`) |
| Navigation | 6 stacks | Bottom tabs: Latest, Botola, Fantasy, Stats, More |
| Icon Library | Ionicons | Consistent usage via `@expo/vector-icons` |

### What's Working Well

- **Theme infrastructure exists**: Light/dark mode via `ThemeContext.tsx` with `useAppTheme()` hook
- **Token system defined**: `spacing` (xs-xxl), `borderRadius` (sm-full), `typography` (8 presets), `colors` (28+ tokens per mode)
- **Shared components**: Button (4 variants), Card, Header, TabBar, FilterBar, SkeletonLoader, EmptyState, RatingBadge
- **Headers consistent**: All screens use the shared `Header` component
- **Loading states consistent**: All screens use `SkeletonLoader`
- **Accessibility**: Button has `accessibilityRole` and `accessibilityLabel`

---

## 2. Critical Inconsistencies

### 2.1 No Custom Fonts

**Severity: HIGH** | Every screen uses system fonts. No `fontFamily` declarations anywhere.

For an app targeting premium feel (FPL, Sorare, OneFootball tier), system fonts are the single biggest factor making it look generic. The typography *scale* is well-defined but the *typeface* is default.

**Fix:** Add a branded display font (for headlines/scores) and a clean body font. Load via `expo-font`.

### 2.2 Hardcoded Colors Outside Theme System (30+ instances)

**Severity: HIGH** | Several screens define their own color palettes instead of using `useAppTheme()`.

| File | Issue |
|------|-------|
| `WelcomeScreen.tsx:71-80` | 9 local color constants (`BG`, `CARD_BG`, `TEXT_PRIMARY`, etc.) bypassing theme |
| `FantasyScreen.tsx:383-385` | Hardcoded gradient `['#0f172a', '#1e293b']` identical in both modes |
| `BotolaScreen.tsx:259` | `color: '#FFFFFF'` instead of `colors.textWhite` |
| `LatestScreen.tsx:40-42` | Inline hardcoded colors in MovementArrow |

### 2.3 Hardcoded Font Sizes (30+ violations)

**Severity: HIGH** | Screens use arbitrary font sizes not from the typography scale.

Values found that don't map to any token: `9, 10, 11, 13, 15, 17, 22, 30`

Worst offenders:
- **FantasyScreen.tsx**: 12 hardcoded font sizes (9 uses of `fontSize: 10-13`)
- **WelcomeScreen.tsx**: 7 hardcoded font sizes
- **FixturesScreen.tsx**: `fontSize: 15`, `fontSize: 16 fontWeight: '800'`
- **Header.tsx**: `fontSize: 18` for title (should use typography.headlineSmall)

### 2.4 Hardcoded Spacing (40+ violations)

**Severity: MEDIUM** | Padding/margin values not from spacing tokens.

Non-token values found: `2, 6, 10, 12, 14, 18, 20, 28, 32, 36`

Pattern of `spacing.sm + 4` (= 12) appearing frequently in FantasyScreen suggests a missing `spacing.smd` (small-medium) token.

Worst offenders:
- **WelcomeScreen.tsx**: 17 hardcoded spacing values
- **FantasyScreen.tsx**: 15+ hardcoded or calculated spacing values
- **FixturesScreen.tsx**: `paddingVertical: 10`, `paddingVertical: 12`

### 2.5 Alert.alert() Still Used on 15+ Screens

**Severity: MEDIUM** | `crossPlatformAlert` was created but only applied to `NotificationsScreen`. All other screens still use `Alert.alert()` which is a no-op on web.

| File | Alert.alert() calls |
|------|-------------------|
| `LoginScreen.tsx` | 6 calls |
| `MoreScreen.tsx` | 10+ calls |
| `CreateTeamScreen.tsx` | Multiple calls |
| + ~12 other files | Various |

---

## 3. Design System Gaps

### 3.1 Missing Tokens

| Gap | Current State | Recommendation |
|-----|--------------|----------------|
| No `fontFamily` token | System fonts only | Add display + body font family |
| No `fontSize: 10-11` token | Used in 12+ places | Add `caption` typography preset |
| No `spacing: 12` token | Screens use `spacing.sm + 4` | Add `spacing.smd: 12` |
| No `shadow` tokens | Ad-hoc shadows per component | Standardize elevation levels |
| No `animation` tokens | Varied durations/easings | Define motion presets |
| No `iconSize` tokens | Sizes vary: 16, 20, 24, 28, 32 | Define sm/md/lg icon sizes |

### 3.2 Duplicate Token Systems

The app has TWO color systems:
1. **Static**: `core/theme.ts` exports `colors` object (no dark mode)
2. **Dynamic**: `ThemeContext.tsx` exports `lightColors`/`darkColors` via `useAppTheme()`

Some components import from `core/theme.ts` (static), which means they don't respond to dark mode. The static `theme.ts` should only export `spacing`, `borderRadius`, and `typography` — color should always come from `useAppTheme()`.

### 3.3 Missing Component Variants

| Component | Missing Variant |
|-----------|----------------|
| Button | `danger` variant (for destructive actions) |
| Button | `ghost` variant (text-only, used ad-hoc via Pressable) |
| Button | `small` size variant |
| Input | No shared TextInput component (each screen rolls its own) |
| Badge | No shared badge component (live indicators, status pills) |
| Modal | No shared modal/bottom sheet |
| Divider | No shared divider/separator |

---

## 4. Screen-by-Screen Quality

### Tier 1: Well-Built (follow patterns)
- `StatsScreen.tsx` — clean theme usage, shared components
- `RatingsScreen.tsx` — consistent with design system
- `PlayerProfileScreen.tsx` — good component composition
- `TablesScreen.tsx` — clean data display
- `MatchDetailScreen.tsx` — well-structured tabs

### Tier 2: Minor Issues (need cleanup)
- `FixturesScreen.tsx` — hardcoded font sizes, custom date display
- `BotolaScreen.tsx` — hardcoded white color, fontSize: 11
- `LatestScreen.tsx` — hardcoded constants, custom mini-components

### Tier 3: Major Issues (need redesign or significant refactor)
- `WelcomeScreen.tsx` — completely bypasses theme system, 17 hardcoded spacing values
- `FantasyScreen.tsx` — 900+ line file, 27+ hardcoded values, hardcoded gradients
- `LoginScreen.tsx` — 6 Alert.alert calls, no shared input component
- `MoreScreen.tsx` — 10+ Alert.alert calls

---

## 5. Visual Identity Assessment

### What Exists
- Brand blue: `#0055FF` (strong, distinctive)
- Gold accent: `#FFD700` (underused)
- Pink accent: `#FF2882` (onboarding only)
- Gradient: `#0044CC` to `#0055FF` (subtle, same-hue)

### What's Missing for "Moroccan Identity"
- No cultural visual elements (patterns, motifs, textures)
- No Moroccan color palette influence (zellige greens, terracotta, saffron)
- No Arabic/Darija typography consideration
- No distinctive visual language separating BotolaGo from generic football apps
- The gold accent (#FFD700) could be leveraged more as a Moroccan identity marker
- No team-themed customization (favorite team colors influencing UI)

### What's Missing for "Premium Feel"
- System fonts throughout — biggest gap
- No depth/layering effects beyond basic card shadows
- No micro-interactions or haptic feedback patterns
- No branded illustrations or empty state graphics
- Gradients are too subtle (same-hue blue)
- No editorial-quality typography treatment

---

## 6. Recommendations Priority

### P0 — Do First (Foundation)
1. Add custom fonts (display + body) via `expo-font`
2. Consolidate color system — remove static `theme.ts` colors, use only `useAppTheme()`
3. Add missing typography tokens (`caption`, `overline`)
4. Add missing spacing tokens (`smd: 12`)

### P1 — Do Next (Consistency)
5. Replace all `Alert.alert()` with `crossPlatformAlert` (15 files)
6. Create shared `TextInput` component
7. Fix all hardcoded colors in WelcomeScreen, FantasyScreen, BotolaScreen
8. Fix all hardcoded font sizes to use typography tokens

### P2 — Do Later (Polish)
9. Add Moroccan visual identity elements
10. Add micro-interactions and motion design
11. Create shared Modal/BottomSheet component
12. Break up FantasyScreen.tsx (900+ lines) into sub-components
13. Add branded empty state illustrations

---

*This audit was performed before any design changes. All findings are based on the codebase as of 2026-03-12.*

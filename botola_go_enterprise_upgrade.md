# BOTOLA GO — Enterprise Quality Upgrade

You are upgrading this app to App Store production quality. Every screen must feel polished, consistent, and professional — like it was built by a funded startup, not a side project.

Go through the ENTIRE codebase systematically and apply these standards.

---

## 1. VISUAL CONSISTENCY (Every Screen)

### Color System
- Primary: #0055FF (blue from logo)
- Primary Dark: #0044CC
- Primary Light: #3B82F6
- Accent: #FFD700 (gold, for highlights/badges)
- Success: #10B981
- Error: #EF4444
- Warning: #F59E0B
- Surface Light: #F8FAFC
- Surface Dark: #111827
- Text Primary Light: #1A1A2E / Dark: #F0F6FC
- Text Secondary Light: #6B7280 / Dark: #9CA3AF
- Border Light: #E5E7EB / Dark: #1F2937

Audit EVERY screen and component. Replace any random colors with these exact tokens from the theme. No hardcoded hex values anywhere except in ThemeContext.tsx.

### Typography
- All headers: Bold (700 or 800), NO italic except the BOTOLA GO logo text
- Body text: Regular (400) or Medium (500)
- Captions: 11-12px, color textSecondary
- Numbers/stats: Bold (700), tabular figures
- Consistent fontSize scale: 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32
- No random font sizes like 15px or 17px — snap to the scale

### Spacing
- Standard padding: 16px horizontal on all screens
- Section spacing: 24px between major sections
- Card padding: 12-16px internal
- List item height: minimum 48px (accessibility)
- Button height: 48px minimum
- Bottom safe area: always respect with SafeAreaView or bottom padding

### Border Radius
- Small (badges, pills): 6-8px
- Medium (cards, buttons): 12-14px
- Large (modals, hero cards): 16-20px
- Consistent — don't mix 10px and 12px and 15px randomly

---

## 2. LOADING STATES (Every Data Screen)

Every screen that fetches data MUST have:

a) **Skeleton loading** — Not a spinner. Use SkeletonLoader component showing the layout shape:
   - Standings: 10 grey rows with shimmer
   - Fixtures: 3 grey match cards with shimmer
   - Articles: 1 large hero skeleton + 2 small card skeletons
   - Player list: 5 grey rows with circle + text blocks
   - Fantasy hub: skeleton for each section

b) **Error state** — If API call fails:
   - Show EmptyState with error icon
   - "Something went wrong" message
   - "Try Again" button that calls refresh()
   - Log error to console for debugging

c) **Empty state** — If data returns empty array:
   - Show EmptyState with relevant icon
   - Descriptive message (not just "No data")
   - Action button where relevant (e.g., "View Fixtures" if no results)

d) **Pull-to-refresh** — RefreshControl on every ScrollView/FlatList

Audit EVERY screen. Any screen showing a blank white page, a raw spinner, or no loading feedback is a bug.

---

## 3. ANIMATIONS & MICRO-INTERACTIONS

Add subtle polish animations (use React Native Animated or LayoutAnimation):

a) **Screen transitions**: Ensure all stack navigators use smooth slide transitions (default React Navigation is fine)

b) **List items**: Stagger fade-in when list loads (use existing AnimatedListItem, make sure it's applied on ALL lists)

c) **Tab switches**: Smooth opacity transition when switching tabs (TabBar component)

d) **Button press**: All buttons should have opacity feedback (activeOpacity={0.7} on TouchableOpacity)

e) **Pull-to-refresh**: Smooth spring animation on release

f) **Cards**: Subtle scale-down on press (transform: [{ scale: 0.98 }]) for tappable cards

g) **Rating badges**: Quick pop-in animation when they appear

h) **Live indicator**: Pulsing animation for LIVE match badges (2s cycle, opacity 0.3 → 1.0)

DO NOT add heavy animations. Keep everything under 200ms. Respect "Reduce Motion" accessibility setting.

---

## 4. ERROR HANDLING & RESILIENCE

a) **Every Supabase call** must be wrapped in try/catch:
   ```typescript
   try {
     const { data, error } = await supabase.from('table').select();
     if (error) throw error;
     return data;
   } catch (err) {
     console.error('[TableName] fetch error:', err);
     // Return empty array or null, don't crash
     return [];
   }
   ```

b) **Every SportMonks API call** must handle:
   - Network timeout (set 10s timeout on axios)
   - 429 rate limit (show "Please wait" toast)
   - 404 not found (return null gracefully)
   - Empty response (return empty array)

c) **Image loading**: Every Image component must have:
   - A fallback/placeholder (colored circle with initials for players, grey box for articles)
   - onError handler that shows fallback
   - No broken image icons ever

d) **Navigation safety**: Every navigation.navigate() call should be wrapped:
   ```typescript
   try {
     navigation.navigate('ScreenName', params);
   } catch {
     // Silently fail rather than crash
   }
   ```

e) **Null safety**: Audit every screen for potential `undefined` crashes:
   - player?.name instead of player.name
   - data?.length ?? 0 instead of data.length
   - Optional chaining on ALL nested objects from API responses

---

## 5. PERFORMANCE

a) **FlatList optimization** on every list screen:
   ```typescript
   <FlatList
     data={data}
     renderItem={renderItem}
     keyExtractor={(item) => String(item.id)}
     initialNumToRender={10}
     maxToRenderPerBatch={10}
     windowSize={5}
     removeClippedSubviews={true}
     getItemLayout={(data, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
   />
   ```

b) **Memoization**: Wrap expensive list items in React.memo:
   ```typescript
   const PlayerRow = React.memo(({ player }: Props) => { ... });
   ```

c) **useCallback** for all onPress handlers passed to list items

d) **Image caching**: Use `{ cache: 'force-cache' }` on Image source for team logos and player photos

e) **Debounce search**: All search inputs should debounce with 300ms delay before triggering API calls

f) **Avoid re-renders**: Check that context providers don't cause unnecessary re-renders. Split contexts if needed.

---

## 6. ACCESSIBILITY

a) **Every touchable** must have `accessibilityLabel` and `accessibilityRole`:
   ```typescript
   <TouchableOpacity
     accessibilityLabel="View match details, Wydad vs Raja"
     accessibilityRole="button"
   >
   ```

b) **Every image** must have `accessibilityLabel`:
   ```typescript
   <Image accessibilityLabel="Wydad AC team logo" ... />
   ```

c) **Color contrast**: Text on colored backgrounds must have 4.5:1 contrast ratio minimum

d) **Touch targets**: Every button/touchable must be at least 44x44 points

e) **Screen reader support**: Headers should use `accessibilityRole="header"`

---

## 7. CONSISTENT EMPTY/PLACEHOLDER STATES

Replace ALL generic placeholders with branded ones:

- No team logo → Show colored circle with team initials (NEVER grey shield)
- No player photo → Show colored circle with player initials in team color
- No articles → "No news yet — check back soon!" with newspaper icon
- No fixtures → "No upcoming matches" with calendar icon
- No results → "No results yet this season" with football icon
- No fantasy team → "Create your dream team!" with trophy icon + CTA button
- No leagues → "Join a league to compete!" with users icon + Join button
- No ratings → "Ratings available after matches are played" with star icon
- Loading failed → "Couldn't load data. Pull down to refresh." with wifi-off icon

---

## 8. HEADER & NAVIGATION POLISH

a) **All stack headers** should use consistent styling:
   - Background: theme surface color
   - Title: 18px bold, centered or left-aligned (pick ONE and apply to all)
   - Back button: standard chevron-left icon
   - No shadow on header (or very subtle 1px shadow)

b) **Tab bar**:
   - Icons should be filled when active, outlined when inactive
   - Active color: #0055FF
   - Inactive color: #9CA3AF
   - Height: 49px + safe area bottom
   - Subtle top border (1px, borderColor from theme)

c) **Status bar**: 
   - Light mode: dark-content
   - Dark mode: light-content
   - Set via StatusBar component in root App

---

## 9. DATA DISPLAY FORMATTING

a) **Numbers**: Use locale formatting:
   - 1247 → "1,247"
   - Points: "54 pts"
   - Prices: "6.5M" (not "6.5m" or "£6.5m")

b) **Dates**: 
   - Fixtures: "Sat, 22 Feb • 20:00"
   - Articles: "2 hours ago" (relative) or "22 Feb 2026" (absolute)
   - Never show raw ISO dates

c) **Positions**: Always abbreviated consistently:
   - GKP (not GK, Goalkeeper, G)
   - DEF (not D, Defender, CB, LB)
   - MID (not M, Midfielder, CM)
   - FWD (not F, Forward, ST)

d) **Team names**: Use short names from teamLookup:
   - "WAC" not "Wydad Athletic Club"
   - Full name only on team detail/profile screens

---

## 10. FORM POLISH

a) **All TextInputs** must have:
   - Placeholder text (using t())
   - Clear button (X icon) when text is entered
   - Keyboard type appropriate to content (email-address, default, number-pad)
   - Return key type (done, next, search)
   - Auto-capitalize appropriate (none for email, words for names)
   - Border color change on focus (primary blue)

b) **All buttons** must have:
   - Loading state (ActivityIndicator replacing text)
   - Disabled state (reduced opacity, no onPress)
   - Consistent height (48px)

c) **Validation**: 
   - Show errors inline below the field (red text)
   - Don't use alerts for validation errors
   - Validate on blur, not on every keystroke

---

## 11. SPECIFIC SCREEN FIXES

Go through each screen and apply the enterprise standards above. Additionally:

### LatestScreen (Home)
- Hero article must have gradient overlay on image
- Category badges must use consistent colors (blue=match report, orange=transfer, green=preview, purple=fantasy)
- "View All" links must be tappable and navigate correctly

### FixturesScreen / ResultsScreen
- Group by date with sticky section headers
- Show team logos (not just text abbreviations)
- Finished matches show score in bold
- Upcoming matches show time in primary blue

### MatchDetailScreen
- Tab indicator should be blue line (not default)
- Events timeline should have proper icons (⚽ goal, 🟨 yellow, 🟥 red, 🔄 sub)
- Stats bars should animate in when tab is selected

### StandingsScreen (Tables)
- Top 3 positions highlighted (subtle green/blue background)
- Bottom 3 positions highlighted (subtle red background)
- Current user's favourite team highlighted with team color left border

### Fantasy Hub
- Gradient header must use brand blue (not random colors)
- Action buttons grid must have equal sizing
- Chips section must show actual remaining count from DB

### CreateTeamScreen
- Pitch must be visually clean — green with white lines
- Player names must not overflow their containers (truncate with ...)
- Budget display must update in real-time as players are added/removed

### PlayerSearchScreen
- Results should show player photo (or initials fallback)
- Position badges should use consistent colors (GKP=yellow, DEF=green, MID=blue, FWD=red)

### SettingsScreen
- Group settings by category with section headers
- Toggle switches must use primary blue when active
- Current language should show flag emoji + name

---

## EXECUTION ORDER

1. Theme audit — fix all colors to use theme tokens
2. Typography audit — fix all font sizes to scale
3. Loading/error/empty state audit — every screen
4. Animation pass — add micro-interactions
5. Error handling pass — try/catch everything
6. Performance pass — FlatList optimization, memoization
7. Accessibility pass — labels, roles, contrast
8. Screen-by-screen polish — apply specific fixes
9. Final: npx tsc --noEmit = 0 errors
10. Final: npx expo export --platform ios = clean bundle

Report every change made.

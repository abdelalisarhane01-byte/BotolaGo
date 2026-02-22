# Botola Go — Phase 4: Premium, Localization & Final Features

> **Date:** February 22, 2026
> **Run AFTER Phase 3 (FPL Gap Analysis) is complete and tested**
> **This is the final feature phase before App Store submission**

---

## FEATURE 1: PREMIUM SUBSCRIPTION & PAID LEAGUE SYSTEM

### 1A: Premium Tier Design

**Free Tier (everyone gets):**
- Full fixtures, results, standings
- Basic fantasy league (Overall, Club, Private)
- Standard 4 chips (Wildcard, Free Hit, Bench Boost, Triple Captain × 2 each)
- Player ratings: number + color badge only
- Basic match details
- Articles & news
- 1 free transfer per gameweek

**Premium Tier ("Botola Pro+" — ~$2.99/month or $19.99/year):**
- Everything in Free, PLUS:
- Player rating 4-component breakdown (Attacking, Defending, Possession, Discipline scores)
- Rating match history graph (last 10 matches trend line)
- Player comparison tool (unlimited — free users get 3/day)
- Advanced match stats (xG, pass maps, heat maps when available)
- **Access to the PREMIUM LEAGUE** (see 1B below)
- Premium-exclusive chips (see 1C below)
- Ad-free experience
- Priority data refresh (live scores poll every 30s vs 60s for free)
- Export fantasy team as image for social sharing
- Early access to new features

### 1B: Premium League — "Botola Pro+ League"

This is the key differentiator. Think of it as a separate, more competitive fantasy league ONLY for paying users.

**How it works:**

1. **Separate League, Same Players:** Premium users play in BOTH the free Overall League AND the exclusive "Botola Pro+ League." Same squad, same gameweeks, but a separate leaderboard only among premium users.

2. **Monthly Prize Pool:** 
   - Each month, top 3 in the Botola Pro+ League get rewards
   - 1st place: Free 3-month subscription extension + "Champion" badge
   - 2nd place: Free 1-month extension + "Elite" badge  
   - 3rd place: "Top 3" badge
   - These badges display next to their name in ALL leagues (bragging rights)

3. **Season Grand Prize:**
   - End-of-season #1 in Botola Pro+ League gets a special permanent "Season Champion 2025-26" badge
   - Consider partnering with Botola Pro for real prizes later (jerseys, match tickets)

4. **Premium League Features:**
   - Dedicated leaderboard with premium badge icons
   - Weekly premium-only stats digest (auto-generated: "Your team scored 12% above average this week")
   - Head-to-head matchups each gameweek (paired against another premium user, winner gets bonus badge points)
   - Premium league chat/discussion (Phase 5 — just add placeholder now)

5. **Competitive Integrity:**
   - Premium users get the SAME player pool and prices as free users
   - No pay-to-win advantage in player selection
   - The advantage is better TOOLS (rating breakdowns, advanced stats) that help make smarter decisions
   - Plus exclusive chips (see 1C)

**Supabase Schema:**
```sql
-- Premium subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) UNIQUE,
  plan TEXT NOT NULL, -- 'monthly', 'yearly'
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'cancelled', 'expired'
  started_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  platform TEXT, -- 'ios', 'android', 'web'
  store_transaction_id TEXT, -- Apple/Google receipt
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Premium league (auto-created per season)
CREATE TABLE IF NOT EXISTS premium_league (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id INT NOT NULL UNIQUE,
  name TEXT DEFAULT 'Botola Pro+ League',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Premium league standings (updated after each GW)
CREATE TABLE IF NOT EXISTS premium_league_standings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  season_id INT NOT NULL,
  gameweek INT NOT NULL,
  gw_points INT DEFAULT 0,
  total_points INT DEFAULT 0,
  overall_rank INT,
  previous_rank INT,
  badges JSONB DEFAULT '[]', -- ['champion_oct', 'elite_nov', 'top3_dec']
  UNIQUE(user_id, season_id, gameweek)
);

-- Head-to-head matchups
CREATE TABLE IF NOT EXISTS premium_h2h_matchups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id INT NOT NULL,
  gameweek INT NOT NULL,
  user1_id UUID REFERENCES auth.users(id),
  user2_id UUID REFERENCES auth.users(id),
  user1_points INT,
  user2_points INT,
  winner_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- User badges
CREATE TABLE IF NOT EXISTS user_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  badge_type TEXT NOT NULL, -- 'champion', 'elite', 'top3', 'season_champion'
  badge_period TEXT, -- 'oct_2025', 'nov_2025', 'season_2025_26'
  awarded_at TIMESTAMPTZ DEFAULT now()
);
```

### 1C: Premium-Exclusive Chips

Premium users get 2 ADDITIONAL chips that free users don't have:

1. **Power Captain** (usable once per season)
   - Your captain earns 4x points instead of 2x for one gameweek
   - More powerful than Triple Captain
   - UI: Captain badge shows "4x", gold glow effect

2. **Second Chance** (usable once per season)
   - After a gameweek ends, you can retroactively change your captain to whoever scored the most in your team
   - Must be activated within 24 hours after the gameweek deadline
   - UI: After GW results come in, a "Use Second Chance?" prompt appears showing potential points difference

**These chips are ONLY available in Premium and ONLY affect the Premium League standings — not the free Overall League.** This is important for competitive fairness.

### 1D: Implementation — In-App Purchase

**For iOS (RevenueCat SDK — works with Expo):**
```bash
npx expo install react-native-purchases
```

Note: This requires a **development build** (not Expo Go). This is the point where the app graduates from Expo Go to EAS Build.

**Screens to create:**
- `PremiumScreen.tsx` — Marketing page showing free vs premium comparison, subscribe buttons
- `SubscriptionManager.tsx` — Manage/cancel subscription
- Premium badge/lock icons throughout app on gated features
- Premium upsell modals (when free user taps a premium feature, show "Upgrade to Pro+" modal)

**Premium gate check:**
```typescript
// Hook: usePremium.ts
const usePremium = () => {
  const { user } = useAuth();
  const [isPremium, setIsPremium] = useState(false);
  
  useEffect(() => {
    // Check Supabase subscriptions table
    // OR check RevenueCat entitlements
  }, [user]);
  
  return { isPremium, showUpgradeModal };
};
```

---

## FEATURE 2: LOCALIZATION (Arabic, French, English)

### 2A: Setup i18n Framework

**Use `i18next` + `react-i18next` (works with Expo Go):**
```bash
npx expo install i18next react-i18next expo-localization
```

**File structure:**
```
src/
  i18n/
    index.ts          -- i18n config
    locales/
      en.json         -- English (default)
      fr.json         -- French
      ar.json         -- Arabic
```

### 2B: Translation Files

Every piece of user-facing text must be in all 3 languages. Key sections:

**Navigation & Tabs:**
- Latest / Dernières / الأخيرة
- Botola / Botola / البطولة
- Fantasy / Fantasy / فانتازي
- Stats / Statistiques / إحصائيات
- More / Plus / المزيد

**Onboarding:**
- Welcome to Botola Go / Bienvenue sur Botola Go / مرحبا بك في بطولة قو
- Who is your favourite team? / Quelle est votre équipe préférée? / ما هو فريقك المفضل؟
- etc.

**Match/Football Terms:**
- Fixtures / Calendrier / المباريات القادمة
- Results / Résultats / النتائج
- Standings / Classement / الترتيب
- Goals / Buts / أهداف
- Assists / Passes décisives / تمريرات حاسمة
- Clean Sheets / Clean Sheets / شباك نظيفة
- Yellow Card / Carton Jaune / بطاقة صفراء
- Red Card / Carton Rouge / بطاقة حمراء
- Matchweek / Journée / الجولة
- Half-time / Mi-temps / الشوط الأول
- Full-time / Fin du match / نهاية المباراة

**Fantasy Terms:**
- Create Team / Créer une équipe / أنشئ فريقك
- Transfers / Transferts / الانتقالات
- Wildcard / Joker / جوكر
- Free Hit / Coup Franc / ضربة حرة
- Bench Boost / Bonus Banc / تعزيز الاحتياط
- Triple Captain / Triple Capitaine / الكابتن الثلاثي
- Gameweek / Journée / الجولة
- Deadline / Date limite / الموعد النهائي

### 2C: Arabic RTL Support

Arabic requires Right-to-Left layout. This affects:
- Text alignment (right-aligned)
- Flexbox direction (row-reverse)
- Navigation (back button on right)
- Number display (keep Western numerals, don't convert to Arabic numerals)
- Icons that imply direction (arrows) need to be mirrored

**Implementation:**
```typescript
import { I18nManager } from 'react-native';

// When language changes to Arabic:
I18nManager.forceRTL(true);
// When switching back to English/French:
I18nManager.forceRTL(false);

// App needs to reload after RTL change
import * as Updates from 'expo-updates';
Updates.reloadAsync();
```

**Style adjustments:**
- Use `start`/`end` instead of `left`/`right` in styles
- Use `writingDirection: 'rtl'` for text
- Test every screen in RTL mode

### 2D: Language Picker

**In Onboarding (first screen before Welcome):**
- Show 3 language options with flags:
  - 🇬🇧 English
  - 🇫🇷 Français  
  - 🇲🇦 العربية
- Save selection to AsyncStorage + Supabase profile

**In Settings:**
- Language option with current selection shown
- Tap → same 3-option picker
- Changing language reloads the app with new translations

### 2E: Team Names in Multiple Languages

Team names should display in the user's chosen language:
```json
// en.json
"teams": {
  "WAC": "Wydad AC",
  "RCA": "Raja CA",
  "FAR": "FAR Rabat",
  ...
}

// fr.json
"teams": {
  "WAC": "Wydad AC",
  "RCA": "Raja CA", 
  "FAR": "AS FAR",
  ...
}

// ar.json
"teams": {
  "WAC": "الوداد الرياضي",
  "RCA": "الرجاء الرياضي",
  "FAR": "الجيش الملكي",
  ...
}
```

---

## FEATURE 3: PUSH NOTIFICATIONS

### 3A: Setup

**Use Expo Notifications (works with dev build):**
```bash
npx expo install expo-notifications expo-device
```

**Note:** Push notifications require a development build, not Expo Go. Bundle with premium feature requiring EAS Build.

### 3B: Notification Types

| Notification | Trigger | Default |
|---|---|---|
| Match Reminder | 30 min before your team's match | ON |
| Kickoff Alert | Match starts | ON |
| Goal Alert | Goal scored in live match you follow | ON |
| Full-time Score | Match ends | ON |
| Transfer Deadline | 1 hour before GW deadline | ON |
| Fantasy GW Results | Gameweek points calculated | ON |
| League Rank Change | You move up/down in a league | OFF |
| Transfer Window | New transfers announced | OFF |
| Article Published | New article posted | OFF |

### 3C: Notification Settings Screen

In Settings, show toggle for each notification type. Group by category:
- **Match Alerts:** Reminder, Kickoff, Goals, Full-time
- **Fantasy Alerts:** Deadline, Results, Rank
- **News:** Transfers, Articles

Also let users pick which teams they get alerts for (favourite team is always on).

### 3D: Supabase + Expo Push

Store push tokens in Supabase:
```sql
CREATE TABLE IF NOT EXISTS push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  expo_push_token TEXT NOT NULL,
  platform TEXT, -- 'ios', 'android'
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, expo_push_token)
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id),
  match_reminder BOOLEAN DEFAULT true,
  kickoff_alert BOOLEAN DEFAULT true,
  goal_alert BOOLEAN DEFAULT true,
  fulltime_score BOOLEAN DEFAULT true,
  transfer_deadline BOOLEAN DEFAULT true,
  fantasy_results BOOLEAN DEFAULT true,
  league_rank BOOLEAN DEFAULT false,
  transfer_news BOOLEAN DEFAULT false,
  article_published BOOLEAN DEFAULT false
);
```

Send notifications via Supabase Edge Functions + Expo Push API.

---

## FEATURE 4: DARK MODE

### 4A: Theme System

Create a theme context that provides light/dark colors:

```typescript
// themes.ts
export const lightTheme = {
  background: '#FFFFFF',
  surface: '#F5F5F5',
  card: '#FFFFFF',
  text: '#1A1A2E',
  textSecondary: '#666666',
  primary: '#003399',
  accent: '#FFD700',
  border: '#E0E0E0',
  tabBar: '#FFFFFF',
  statusBar: 'dark-content',
};

export const darkTheme = {
  background: '#0D1117',
  surface: '#161B22',
  card: '#21262D',
  text: '#F0F6FC',
  textSecondary: '#8B949E',
  primary: '#4D8FFF',
  accent: '#FFD700',
  border: '#30363D',
  tabBar: '#161B22',
  statusBar: 'light-content',
};
```

### 4B: Theme Provider

```typescript
// ThemeContext.tsx
const ThemeContext = createContext({ theme: lightTheme, isDark: false, toggle: () => {} });

// Persist choice to AsyncStorage
// Default: follow system setting (Appearance.getColorScheme())
// User can override in Settings: System / Light / Dark
```

### 4C: Apply to ALL Screens

Every screen must use `theme.background`, `theme.text`, etc. instead of hardcoded colors. This is a big refactor — every `StyleSheet.create` needs to reference theme values.

**Strategy for Claude Code:**
1. Create ThemeContext + themes.ts
2. Wrap app in ThemeProvider
3. Create a `useTheme()` hook
4. Go screen by screen, replace hardcoded colors with theme values
5. Test both modes

### 4D: Settings UI

In Settings screen add:
- **Appearance:** System (default) / Light / Dark
- Use a 3-option selector

---

## FEATURE 5: FAVOURITE TEAM PERSONALIZATION

### 5A: Home Screen Priority

When user has a favourite team:
- Home screen fixtures section shows their team's next match FIRST, highlighted with team color border
- Home screen results shows their team's last result FIRST
- "Your Team" section at top of home screen: next match countdown, last result, league position

### 5B: Personalized Content

- Stats screen: team's top performers shown first
- Notifications default ON for favourite team matches
- Fantasy: when browsing players, favourite team players highlighted with subtle badge

### 5C: Implementation

```typescript
// In LatestScreen, filter/sort fixtures and results to prioritize favourite team
const { favouriteTeam } = useAuth(); // from profile
const sortedFixtures = [...fixtures].sort((a, b) => {
  const aIsFav = a.homeTeamId === favouriteTeam || a.awayTeamId === favouriteTeam;
  const bIsFav = b.homeTeamId === favouriteTeam || b.awayTeamId === favouriteTeam;
  if (aIsFav && !bIsFav) return -1;
  if (!aIsFav && bIsFav) return 1;
  return 0;
});
```

---

## FEATURE 6: PLAYER INJURY/SUSPENSION INDICATORS

### 6A: Data Source

SportMonks API includes player sidelined data:
- `/v3/football/sidelined/teams/{team_id}` — injuries and suspensions
- Returns: player_id, type (injury/suspension), description, start_date, end_date

### 6B: UI Indicators

Show small colored icons next to player names:
- 🔴 Red circle = Injured/unavailable
- 🟡 Yellow circle = Doubtful/minor concern  
- 🟠 Orange circle = Suspended
- Tooltip on tap showing: "Hamstring injury — Expected return: Dec 15"

### 6C: Where to Show

- Fantasy squad view (critical for transfers)
- Player search results
- Player profile/detail screen
- Fantasy player picker modal
- Team squad list in match detail

---

## FEATURE 7: LIVE SCORE UPDATES

### 7A: Polling Strategy

- **Free users:** Poll every 60 seconds during live matches
- **Premium users:** Poll every 30 seconds
- **No live match:** Don't poll at all (save API calls)

### 7B: Implementation

```typescript
// useLiveScores.ts
const useLiveScores = () => {
  const { isPremium } = usePremium();
  const interval = isPremium ? 30000 : 60000;
  
  useEffect(() => {
    const poll = setInterval(async () => {
      const liveFixtures = await fetchLiveFixtures(); // SportMonks livescores endpoint
      setScores(liveFixtures);
    }, interval);
    
    return () => clearInterval(poll);
  }, [isPremium]);
};
```

### 7C: Live Match UI

- Pulsing red "LIVE" badge next to ongoing matches
- Score updates in real-time on home screen and fixtures
- Goal flash animation (brief highlight when score changes)
- Match minute display ("67'")
- Live match events feed (goals, cards, subs as they happen)

---

## FEATURE 8: SOCIAL SHARING

### 8A: Share Fantasy Team

- Button on fantasy squad view: "Share Team"
- Generates an image of the pitch with jerseys, player names, total points, team name
- Uses `react-native-view-shot` to capture the pitch view as an image
- Opens native share sheet (WhatsApp, Instagram Stories, Twitter, etc.)

### 8B: Share Match Results

- Share button on match detail screen
- Generates formatted text: "⚽ WAC 2-1 RCA | Botola Pro Matchweek 9 | via Botola Go"
- Or generates an image card with team logos, score, and scorers

### 8C: Share League Rank

- "Share" button on league standings
- Text: "I'm ranked #47 in the Botola Go Overall League with 156 points! 🏆"
- Include app download link

### 8D: Implementation

```bash
npx expo install expo-sharing react-native-view-shot
```

---

## FEATURE 9: OFFLINE CACHING

### 9A: Strategy

Cache last-loaded data so the app isn't blank without internet:

| Data | Cache Duration | Storage |
|---|---|---|
| Standings | 1 hour | AsyncStorage |
| Fixtures | 1 hour | AsyncStorage |
| Results | 1 hour | AsyncStorage |
| Team logos | Permanent | Image cache |
| Player photos | 24 hours | Image cache |
| Articles | 30 minutes | AsyncStorage |
| Fantasy squad | Session | AsyncStorage |
| User profile | Session | AsyncStorage |

### 9B: Implementation

```typescript
// cacheService.ts
const CACHE_KEYS = {
  STANDINGS: 'cache_standings',
  FIXTURES: 'cache_fixtures',
  // etc.
};

export const getCachedData = async (key: string, maxAge: number) => {
  const cached = await AsyncStorage.getItem(key);
  if (!cached) return null;
  const { data, timestamp } = JSON.parse(cached);
  if (Date.now() - timestamp > maxAge) return null; // expired
  return data;
};

export const setCachedData = async (key: string, data: any) => {
  await AsyncStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
};
```

### 9C: Offline Banner

When no internet detected, show a subtle banner at top:
"You're offline — showing cached data"

Use `@react-native-community/netinfo` to detect connectivity.

```bash
npx expo install @react-native-community/netinfo
```

---

## FEATURE 10: NEWS ARTICLE SCRAPING

### 10A: Sources to Scrape

Moroccan football news sources (Arabic + French):

| Source | Language | URL Pattern |
|---|---|---|
| Hespress Sport | Arabic | hespress.com/sport |
| Le360 Sport | French | le360.ma/sport |
| MaghribFoot | French | maghribfoot.com |
| KooraPress | Arabic | koorapress.com |
| Botola.com | French/Arabic | botola.com |
| FilGoal Morocco | Arabic | filgoal.com |

### 10B: Architecture — Supabase Edge Function Scraper

Do NOT scrape from the mobile app. Scrape server-side using Supabase Edge Functions on a schedule:

```
Mobile App → Supabase articles table → Edge Function (runs every 30 min) → Scrapes sources
```

**Edge Function: `scrape-articles`**
```typescript
// supabase/functions/scrape-articles/index.ts
// Runs on cron: every 30 minutes

import { DOMParser } from 'https://deno.land/x/deno_dom/deno-dom-wasm.ts';

const SOURCES = [
  {
    name: 'Hespress Sport',
    url: 'https://www.hespress.com/sport',
    language: 'ar',
    selector: 'article.post', // CSS selector for article cards
    titleSelector: 'h2.post-title',
    imageSelector: 'img.post-image',
    linkSelector: 'a.post-link',
    category: 'news'
  },
  {
    name: 'Le360 Sport',
    url: 'https://sport.le360.ma/football/botola',
    language: 'fr',
    selector: '.article-card',
    titleSelector: '.article-title',
    imageSelector: '.article-image img',
    linkSelector: 'a',
    category: 'news'
  },
  // ... more sources
];

// For each source:
// 1. Fetch HTML
// 2. Parse with DOMParser
// 3. Extract title, image, link, date
// 4. Filter for Botola-related content (keyword matching)
// 5. Deduplicate (check if URL already in DB)
// 6. Insert new articles into Supabase
```

### 10C: Supabase Articles Schema (Enhanced)

```sql
-- Enhanced articles table
CREATE TABLE IF NOT EXISTS articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  title_ar TEXT, -- Arabic title if available
  title_fr TEXT, -- French title if available
  subtitle TEXT,
  source_name TEXT NOT NULL, -- 'Hespress', 'Le360', etc.
  source_url TEXT NOT NULL UNIQUE, -- original URL (for dedup + linking)
  image_url TEXT,
  category TEXT DEFAULT 'news', -- 'news', 'match_report', 'transfer', 'fantasy', 'interview'
  language TEXT NOT NULL, -- 'ar', 'fr', 'en'
  published_at TIMESTAMPTZ,
  scraped_at TIMESTAMPTZ DEFAULT now(),
  is_featured BOOLEAN DEFAULT false,
  teams_mentioned TEXT[], -- ['WAC', 'RCA'] for filtering by team
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for fast queries
CREATE INDEX idx_articles_published ON articles(published_at DESC);
CREATE INDEX idx_articles_language ON articles(language);
CREATE INDEX idx_articles_category ON articles(category);
CREATE INDEX idx_articles_teams ON articles USING GIN(teams_mentioned);
```

### 10D: Article Filtering by Team

When user has a favourite team, prioritize articles mentioning that team:

```typescript
const fetchArticles = async (language: string, favouriteTeam?: string) => {
  let query = supabase
    .from('articles')
    .select('*')
    .eq('language', language)
    .order('published_at', { ascending: false })
    .limit(20);
    
  // If favourite team, get team articles first then general
  if (favouriteTeam) {
    const teamArticles = await supabase
      .from('articles')
      .select('*')
      .contains('teams_mentioned', [favouriteTeam])
      .order('published_at', { ascending: false })
      .limit(5);
    // Merge: team articles first, then general
  }
  
  return query;
};
```

### 10E: Keyword Matching for Botola Content

When scraping general sports pages, filter for Botola-related content:

```typescript
const BOTOLA_KEYWORDS = [
  // Team names
  'Wydad', 'الوداد', 'Raja', 'الرجاء', 'FAR', 'الجيش الملكي',
  'FUS', 'الفتح', 'RSB', 'برشيد', 'IRT', 'اتحاد طنجة',
  'HUSA', 'حسنية أكادير', 'OCK', 'أولمبيك خريبكة',
  'MAT', 'المغرب التطواني', 'DHJ', 'الدفاع الجديدي',
  'OCS', 'أولمبيك آسفي', 'MCO', 'مولودية وجدة',
  // League names
  'Botola', 'البطولة', 'Botola Pro', 'Inwi Botola',
  // General football terms in context
  'championnat marocain', 'الدوري المغربي',
];

const isBotolaRelated = (title: string, content: string) => {
  const text = (title + ' ' + content).toLowerCase();
  return BOTOLA_KEYWORDS.some(kw => text.includes(kw.toLowerCase()));
};
```

### 10F: Article Display in App

- Home screen shows articles in user's selected language
- If no articles in user's language, show all languages with a language badge
- Tapping article opens in-app WebView of the source URL
- Pull-to-refresh fetches latest from Supabase
- Show source attribution: "via Hespress" / "via Le360"

### 10G: Cron Setup

In Supabase Dashboard → Edge Functions → Schedule:
- `scrape-articles` runs every 30 minutes
- Each run scrapes all sources, inserts new articles, skips duplicates

---

## FEATURE 11: EAS BUILD MIGRATION

Several features above require native modules that don't work in Expo Go:
- Push notifications (expo-notifications)
- In-app purchases (react-native-purchases/RevenueCat)
- Possibly view-shot for social sharing

### 11A: Migrate to Development Build

```bash
# Install EAS CLI
npm install -g eas-cli

# Login
eas login

# Configure
eas build:configure

# Build for iOS simulator (testing)
eas build --platform ios --profile development

# Build for physical device
eas build --platform ios --profile development --local
```

### 11B: app.json Changes

```json
{
  "expo": {
    "plugins": [
      "expo-notifications",
      ["expo-build-properties", {
        "ios": { "deploymentTarget": "15.0" }
      }]
    ],
    "ios": {
      "bundleIdentifier": "com.botolago.app",
      "buildNumber": "1",
      "supportsTablet": false
    }
  }
}
```

---

## EXECUTION ORDER

**This spec should be run AFTER Phase 3 (FPL Gap Analysis) is complete and tested.**

**Round 1 — Localization (can do in Expo Go):**
1. Install i18next + react-i18next + expo-localization
2. Create en.json, fr.json, ar.json translation files
3. Wrap all user-facing text in `t()` function
4. Create language picker in Settings + onboarding
5. Implement RTL support for Arabic
6. Test all 3 languages

**Round 2 — Dark Mode (can do in Expo Go):**
7. Create ThemeContext + light/dark themes
8. Refactor ALL screens to use theme colors
9. Add appearance setting (System/Light/Dark)
10. Test both modes

**Round 3 — Data Features (can do in Expo Go):**
11. Favourite team personalization (home screen priority)
12. Player injury/suspension indicators from SportMonks
13. Offline caching service + offline banner
14. Live score polling (30s/60s based on tier)
15. Article scraping Edge Function + enhanced articles table

**Round 4 — Requires Dev Build (EAS):**
16. Migrate from Expo Go to EAS development build
17. Push notifications setup + preferences screen
18. RevenueCat in-app purchase integration
19. Premium subscription screen + paywall gates
20. Premium League system (leaderboard, H2H, badges)
21. Premium chips (Power Captain, Second Chance)
22. Social sharing (view-shot + share sheet)

**Total: 22 items across 4 rounds**
**Estimated Claude Code sessions: 4-5**

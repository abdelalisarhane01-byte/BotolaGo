# Botola Go ⚽ - Complete App Build Plan

## 🎯 Overview
Build a **Botola Go** (Moroccan Football League) iOS/Android app modeled after the Premier League official app. This document maps every screen and feature from the reference app (218 screenshots) adapted for Botola Go.

---

## 🎨 Design System

### Brand Colors
| Token | PL Original | Botola Go Adaptation |
|-------|------------|----------------------|
| Primary Dark | `#37003C` (deep purple) | `#003399` (deep blue) |
| Primary Gradient | Purple → Cyan/Blue | Blue → Light Blue gradient |
| Accent CTA | `#FF2882` (hot pink) | `#0066FF` (Botola Go blue) or keep pink |
| Accent Cyan | `#00FF87` (bright cyan) | Keep or adapt |
| Text White | `#FFFFFF` | Same |
| Surface White | `#FFFFFF` | Same |
| Text Primary | `#37003C` | `#003399` (deep blue) |
| Score Badge | `#37003C` | `#003399` (deep blue) |

### Typography
- **Headlines**: Bold, large (24-32pt)
- **Body**: Regular, 14-16pt
- **Labels**: Semi-bold, 12-14pt, uppercase for categories like "Feature", "Transfers"
- **Scores**: Bold, 18-20pt inside purple rounded badges

### Components Library
- **Bottom Tab Bar**: 5 tabs with icons + labels
- **Card Components**: Featured article (large), Two-column article cards, List article items
- **Score Card**: Team logos + score badge + half-time score
- **League Table Row**: Position, movement indicator, team logo, abbreviation, stats
- **Player Card**: Photo + name badge + price (for Fantasy)
- **Toggle Row**: Label + switch toggle
- **Team Grid Card**: Logo + team name in bordered card (3-column grid)
- **CTA Buttons**: Full-width rounded, hot pink gradient or white

---

## 📱 App Architecture

### Bottom Navigation (5 Tabs)
```
[ Latest ] [ Botola ] [ Fantasy ] [ Stats ] [ More ]
   📰         ⚽          🏆         📊       •••
```

### Tech Stack Recommendation
- **Framework**: React Native or Flutter (cross-platform)
- **State Management**: Redux Toolkit or Riverpod
- **Navigation**: React Navigation (stack + bottom tabs) or GoRouter
- **Backend**: Firebase or Supabase (auth, database, push notifications)
- **API**: Custom REST API for match data, or integrate with football-data.org / API-Football for Botola data

---

## 📋 Screen-by-Screen Build Plan

---

### PHASE 1: Onboarding & Authentication (Screens 0-27)

#### 1.1 Welcome Screen (Screen 0)
- Full-screen gradient background (brand colors)
- Centered **Botola Go logo** (large)
- "Welcome!" title text
- "Help us tailor your experience by answering a few quick and easy questions" subtitle
- **"Get Started →"** button (white, full-width)
- "Already have an account?" text
- **"Log In →"** button (dark, full-width)

#### 1.2 Favourite Team Picker (Screens 1-4)
- Header: "Favourite Team" + Back button
- "Who is your favourite team?" subtitle
- **3-column scrollable grid** of all 16 Botola Go teams
- Each card: Team logo + team name, bordered card
- Selected state: checkmark overlay + highlighted border (team color)
- Include "General Botola Go Fan" option with league logo
- **"Continue →"** button (pink, disabled until selection)

**Botola Go Teams (2024-25):**
Wydad AC, Raja CA, FAR Rabat, FUS Rabat, RS Berkane, HUSA Agadir, MAT Tétouan, Moghreb Fès, Difaâ El Jadidi, Ittihad Tanger, Olympic Safi, Renaissance Zemamra, Chabab Mohammedia, Rapide Oued Zem, Jeunesse Sportive Soualem, Maghreb de Fès

#### 1.3 Other Teams to Follow (Screens 5-6)
- Header: "Other Teams" + Back button
- "Select the teams you would like to follow" subtitle
- **Scrollable list** with team logo + team name per row
- Multi-select with checkmarks
- **"Continue →"** button

#### 1.4 Notification Preferences (Screens 7-8, 17-21)
- Header: "Notifications" + Back button
- "What would you like to receive notifications about?"
- Toggle sections:
  - "Fantasy Botola Go" toggle
  - "Botola Go" toggle
  - **Favourite team** toggle (pre-enabled, green)
  - "Other Teams" section header
  - "All Teams" toggle
  - Individual team toggles (all 16 teams)
- iOS system notification permission dialog overlay

#### 1.5 Email Preferences (Screens 9-10)
- Header: "Emails" + Back button
- "What would you like to receive emails about?"
- Sponsor/partner toggle list (adapt for Botola Go sponsors):
  - e.g., Inwi, Maroc Telecom, Bank of Africa, etc.
- **"Continue →"** button

#### 1.6 Authentication Screens (Screens 22-27)
- **Create Password screen**:
  - Social login buttons: Facebook, Twitter/X, Google, Apple (2x2 grid)
  - "or" divider
  - Email Address field (required)
  - Create Password field with Show/Hide toggle
  - Password requirements checklist (✓/✗ indicators):
    - At least 8 characters
    - Mix of upper/lower case
    - At least one number
    - At least one special character
  - **"Confirm Password →"** button

- **Email Verification screen**:
  - Mail icon (large, centered)
  - "Verify your email address" title
  - Confirmation message with email address
  - **"I'll do this later"** button (white)
  - **"Log in →"** button (pink)

- **Login screen**: Email + password fields, social login options, forgot password link

---

### PHASE 2: Latest Tab - Home Feed (Screens 28-35)

#### 2.1 Home Feed Layout
- **Header**: Botola Go logo centered
- **Featured Article Card** (full-width):
  - Large hero image
  - Category label (e.g., "Feature", "Match Preview")
  - Bold headline text
  - Subtitle/description text
- **Two-Column Article Grid**:
  - Two smaller article cards side by side
  - Image + category badge + title
  - Categories: "Fantasy Botola Go", "Transfers", "Match Report"
- **Article List Items**:
  - Icon + headline text (compact rows)
- **Horizontal Fixtures Scroll**:
  - Upcoming match cards (team abbrev + logo + time)
  - "View all fixtures →" link
- **League Table Preview** (Top 5):
  - Gradient header "League Table"
  - Columns: Pos, movement arrow, Club logo+name, PL, GD, PTS
  - "View full table →" link
- **Latest Videos Section**:
  - Video thumbnail + duration badge + title
  - Multiple video rows

---

### PHASE 3: Botola Tab - League Hub (Screens 36-78)

#### 3.1 Team Page (Screens 36-45, 70)
- **Header**: Botola Go logo
- **Team Section Header**: "[Team Name] Matches"
- **Horizontal Match Scroll**: Upcoming/recent matches
- **Sections with arrow links**:
  - **Fixtures** → fixture list (date + teams + kickoff time)
  - **Results** → results list (date + teams + score)
  - **Tables** → league position snapshot (position + team + points)
  - **News** →
  - **Videos** →
  - **Watch Live** →

#### 3.2 Fixtures Screen (Screens 71-74)
- Header: "Fixtures" + Back button
- Grouped by date (e.g., "Sat 20 Jan 2024")
- Each fixture row: Team Name + Logo | Kickoff Time | Logo + Team Name
- Full-width list, scrollable

#### 3.3 Results Screen (Screens 75-78)
- Header: "Results" + Back button
- Grouped by date with "Blog →" link per date
- Each result row: Team Name + Logo | Score Badge (e.g., "2 - 1") | Logo + Team Name
- Score in purple rounded badge
- Arrow indicator for match detail

#### 3.4 Match Detail Screen (Screens 79-92)
**Tab bar**: Latest | Stats | Line-ups | Related

**Latest tab**:
- Score card header:
  - Team logos on each side
  - Team abbreviations in colored banners
  - Score in center (e.g., "3 - 1")
  - "Half-time: 1-0" below score
  - Sponsor badge (e.g., "Official Timekeeper")
  - "FT" / "LIVE" indicator
- Goal scorers list:
  - Minute + ⚽ icon + Player Name (bold)
  - Assist info below
- "View all cards ▼" expandable
- **Match Info**: Kick Off time, Date, Stadium, Attendance, Referee
- **Match Highlights**: Card links to club news/highlights
- **Man of the Match / Fan Vote**: Player photo + name + "MAN OF THE MATCH" badge
- **Live Match Commentary** (timeline):
  - Timestamp + event icon + description
  - Special events (Half-time, Full-time, Start) in gradient orange/pink cards
  - Regular events: Comments, Corners, Fouls, Free kicks
  - Substitution events: Player off (red arrow) / Player on (green arrow)

**Stats tab** (Screen 86-87):
- Head-to-head stat bars:
  - Possession %, Shots, Shots on Target, Corners, Fouls, etc.
  - Team A value | bar | Team B value

**Line-ups tab** (Screens 88-92):
- Team toggle: [Team A] | [Team B]
- Grouped by position: Goalkeeper, Defenders, Midfielders, Forwards
- Each player row:
  - Jersey number
  - Player photo (circular)
  - Player Name (bold surname)
  - Country flag + nationality
  - Substitution indicator (red arrow + minute) or yellow card
  - Arrow to player profile

**Related tab**: Related articles/news

---

### PHASE 4: Tables (Screens 55-65)

#### 4.1 League Table
- Header: "Tables" + Back button
- **Tab bar**: First Team | Reserve/Youth
- Competition dropdown selector
- **Filter row**: Season | Home/Away | Sort by
- **Table columns**: Pos, movement indicator (▲▼•), Club logo+abbrev, PL, W, D, L, GD, Pts
- Alternating row styling
- Scrollable, full-width

---

### PHASE 5: Player System (Screens 46-54, 165-175)

#### 5.1 Player Profile (Screens 46-54)
- **Hero section** (full-width gradient):
  - Player name (large, bold)
  - Position subtitle
  - Jersey number (huge)
  - Player photo (right-aligned cutout)
  - "Buy Player Shirt 🔗" CTA button
- **Tab bar**: Team | Stats
- **Team dropdown**: First / Reserve / U18
- **Stats sections**:
  - **Attack**: Goals, Goals With Header, Goals With Left/Right Foot, Shots, Shots On Target, Penalties Scored, Big Chances Missed, Hit Woodwork
  - **Defence**: Clean Sheets, Tackles, Interceptions, Blocked Shots, Clearances
  - Each stat: Label + value (right-aligned)

#### 5.2 Player Search/Browser (Screen 170)
- Search bar: "Search for a player"
- **Filter row**: Season | Club | Position (dropdowns)
- Reset button (top-right)
- **Player list**:
  - Player photo (circle) + Name (bold) + Position
  - "+" button to add (for Fantasy)
  - Alphabetical order

---

### PHASE 6: Stats Tab (Screens 95-115)

#### 6.1 Stats Hub
- Various stat sections accessible:
  - **Man of the Match** (Screen 110):
    - Tabs: Matchweek Overview | MOTM Explained
    - Filter dropdown
    - Matchweek header
    - Table: Fixture (score) | Player photo + name
    - Arrow to detail
  - **Managers** (Screens 97-102):
    - Header with filter icon
    - Filters sheet: Filter by Season, Filter by Club
    - Apply Filters / Reset Filters buttons
  - **Transfers** (Screens 113-115):
    - "All deals" header
    - Grouped by club (club banner with logo + name in team colors)
    - Table per club: Player | Transfer Type | Club
    - Transfer types: Loan Out, Loan Recall, etc.

#### 6.2 Quizzes (Screen 95-96)
- Quiz header with gradient: "QUIZ" + description
- Score display (e.g., "5 out of 10")
- "Retake Quiz" button
- "Hide/Show Your Answers" toggle
- Question cards:
  - Color bar (red = wrong, green = correct)
  - Question text
  - "Your answer: [X]" + "Correct answer: [Y]"

---

### PHASE 7: Fantasy Tab (Screens 125-165)

#### 7.1 Fantasy Team Creator (Screen 130)
- Header: "Create Team" + Back button
- **Gameweek Deadline** banner
- **"Squad is complete"** status bar (green)
- Team Name + Bank balance + Undo button
- **Pitch Visualization**:
  - Green football pitch background
  - Goal area at top
  - Players arranged by formation (2 GK, 5 DEF, 5 MID, 3 FWD)
  - Each player: Jersey image + Name badge + Price badge
- **"Confirm team"** + **"Save"** button

#### 7.2 Fixture Difficulty Rating (Screen 150)
- Header: "Fixture Difficulty Rating" + Back button
- **Grid layout**:
  - Rows: Teams (with logos)
  - Columns: Gameweeks (GW24, GW25, GW26, GW27...)
  - Each cell: Opponent abbreviation + (H)/(A)
  - **Color coding**: Green = Easy, Gray = Medium, Red = Hard, Pink = Very Hard
- Horizontal scroll for gameweeks

#### 7.3 Fantasy Help & Rules (Screen 160)
- Header: "Help and Rules" + Back button
- "How can we help?" text
- **FAQ accordion sections**:
  - Category badges (e.g., "Your account", "Choosing your initial squad", "Managing your team")
  - Expandable Q&A items with chevron

---

### PHASE 8: History & Records (Screen 120-125)

#### 8.1 History Page
- **Hero section**: Trophy/stadium photo with "History" overlay badge
- **Records Carousel**:
  - Botola Go logo + "Records" heading
  - Swipeable record cards
  - Each card: Record title (e.g., "Fewest defeats in a season")
  - Value (large number) + Team + Season
- "View Records →" button

---

### PHASE 9: More Tab & Settings (Screens 175-217)

#### 9.1 More Menu
- List of navigation items with arrows:
  - History
  - Transfers
  - Help & Rules
  - Manage Account
  - Settings

#### 9.2 Manage Account (Screen 180)
- **Personal Details** section + "Update personal details" button
- **Update Email Address** section + button
- **Preferences** section + "Update preferences" button
- **Account Security** section + "Account Security" button
- **Delete Account** section (with warning text)

#### 9.3 Account Deletion (Screens 195-210)
- Web view flow for account deletion
- Confirmation page: "Account removal confirmation"
- 21-day deletion window notice
- "Go to homepage" button

---

## 🗄️ Data Models

### Team
```
{
  id: string,
  name: string,            // "Wydad AC"
  shortName: string,       // "WAC"
  logo: string,            // URL to team crest
  primaryColor: string,    // "#FF0000"
  secondaryColor: string,  // "#FFFFFF"
  stadium: string,
  city: string,
  founded: number
}
```

### Player
```
{
  id: string,
  firstName: string,
  lastName: string,
  position: "Goalkeeper" | "Defender" | "Midfielder" | "Forward",
  jerseyNumber: number,
  nationality: string,
  nationalityFlag: string,
  photo: string,
  teamId: string,
  stats: {
    goals: number,
    assists: number,
    appearances: number,
    shots: number,
    shotsOnTarget: number,
    tackles: number,
    cleanSheets: number,
    // ... more stats
  }
}
```

### Match
```
{
  id: string,
  homeTeamId: string,
  awayTeamId: string,
  matchweek: number,
  date: DateTime,
  kickoffTime: string,
  stadium: string,
  attendance: number,
  referee: string,
  status: "scheduled" | "live" | "finished",
  homeScore: number | null,
  awayScore: number | null,
  halfTimeScore: string | null,
  events: MatchEvent[],
  stats: MatchStats,
  lineups: { home: PlayerLineup[], away: PlayerLineup[] }
}
```

### MatchEvent
```
{
  minute: number,
  type: "goal" | "assist" | "yellowCard" | "redCard" | "substitution" | "halfTime" | "fullTime" | "comment",
  playerId: string | null,
  playerName: string,
  assistPlayerId: string | null,
  description: string
}
```

### Article/News
```
{
  id: string,
  title: string,
  subtitle: string,
  category: string,      // "Feature", "Transfers", "Match Report", etc.
  heroImage: string,
  content: string,        // Rich text / HTML
  publishedAt: DateTime,
  teamIds: string[]       // Related teams
}
```

### FantasyTeam
```
{
  id: string,
  userId: string,
  teamName: string,
  bank: number,
  players: FantasyPlayer[],
  formation: string,      // "4-4-2", "3-5-2", etc.
  gameweek: number
}
```

---

## 📂 Recommended File Structure

```
botola-go-app/
├── src/
│   ├── app/                    # App entry, navigation setup
│   │   ├── App.tsx
│   │   ├── MainTabNavigator.tsx
│   │   └── theme.ts            # Colors, typography, spacing
│   ├── screens/
│   │   ├── onboarding/
│   │   │   ├── WelcomeScreen.tsx
│   │   │   ├── FavouriteTeamScreen.tsx
│   │   │   ├── OtherTeamsScreen.tsx
│   │   │   ├── NotificationsScreen.tsx
│   │   │   └── EmailPrefsScreen.tsx
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   ├── CreatePasswordScreen.tsx
│   │   │   └── VerifyEmailScreen.tsx
│   │   ├── latest/
│   │   │   ├── HomeScreen.tsx
│   │   │   ├── ArticleDetailScreen.tsx
│   │   │   └── VideoPlayerScreen.tsx
│   │   ├── league/
│   │   │   ├── TeamHubScreen.tsx
│   │   │   ├── FixturesScreen.tsx
│   │   │   ├── ResultsScreen.tsx
│   │   │   ├── MatchDetailScreen.tsx
│   │   │   ├── TablesScreen.tsx
│   │   │   └── TransfersScreen.tsx
│   │   ├── players/
│   │   │   ├── PlayerProfileScreen.tsx
│   │   │   └── PlayerSearchScreen.tsx
│   │   ├── fantasy/
│   │   │   ├── FantasyHomeScreen.tsx
│   │   │   ├── CreateTeamScreen.tsx
│   │   │   ├── FixtureDifficultyScreen.tsx
│   │   │   └── QuizScreen.tsx
│   │   ├── stats/
│   │   │   ├── StatsHubScreen.tsx
│   │   │   ├── ManOfMatchScreen.tsx
│   │   │   └── ManagersScreen.tsx
│   │   └── more/
│   │       ├── MoreMenuScreen.tsx
│   │       ├── HistoryScreen.tsx
│   │       ├── ManageAccountScreen.tsx
│   │       └── HelpRulesScreen.tsx
│   ├── components/
│   │   ├── common/
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Header.tsx
│   │   │   ├── TabBar.tsx
│   │   │   ├── ToggleRow.tsx
│   │   │   └── FilterBar.tsx
│   │   ├── match/
│   │   │   ├── ScoreCard.tsx
│   │   │   ├── MatchEvent.tsx
│   │   │   ├── MatchStats.tsx
│   │   │   ├── LineupList.tsx
│   │   │   └── LiveCommentary.tsx
│   │   ├── league/
│   │   │   ├── LeagueTableRow.tsx
│   │   │   ├── FixtureRow.tsx
│   │   │   ├── ResultRow.tsx
│   │   │   └── TeamGridCard.tsx
│   │   ├── player/
│   │   │   ├── PlayerHero.tsx
│   │   │   ├── PlayerStatRow.tsx
│   │   │   └── PlayerListItem.tsx
│   │   ├── fantasy/
│   │   │   ├── PitchView.tsx
│   │   │   ├── PlayerSlot.tsx
│   │   │   └── DifficultyGrid.tsx
│   │   └── news/
│   │       ├── FeaturedArticle.tsx
│   │       ├── ArticleCard.tsx
│   │       ├── ArticleListItem.tsx
│   │       └── VideoCard.tsx
│   ├── services/
│   │   ├── api.ts
│   │   ├── auth.ts
│   │   ├── matchService.ts
│   │   ├── teamService.ts
│   │   ├── playerService.ts
│   │   ├── newsService.ts
│   │   └── fantasyService.ts
│   ├── store/                  # State management
│   ├── hooks/
│   ├── utils/
│   └── assets/
│       ├── images/
│       │   ├── logo.png        # Botola Go logo
│       │   └── teams/          # 16 team crests
│       └── fonts/
├── package.json
└── README.md
```

---

## 🚀 Build Order (for Coding Agent)

### Sprint 1: Foundation
1. Project setup (React Native / Flutter)
2. Theme system (colors, typography, spacing)
3. Bottom tab navigation
4. Common components (Button, Card, Header, ToggleRow)

### Sprint 2: Onboarding + Auth
5. Welcome screen
6. Favourite team picker (grid)
7. Other teams selector (list)
8. Notification & email preferences
9. Auth screens (login, register, verify email)

### Sprint 3: Latest Tab (Home)
10. Home feed layout
11. Featured article card
12. Article grid + list items
13. Fixtures horizontal scroll
14. League table preview
15. Video cards

### Sprint 4: League Hub + Match Center
16. Team hub page
17. Fixtures list screen
18. Results list screen
19. Match detail screen (score card, goals, match info)
20. Match commentary timeline
21. Match stats (head-to-head bars)
22. Match lineups

### Sprint 5: Tables + Players
23. Full league table with filters
24. Player profile screen (hero + stats)
25. Player search/browser

### Sprint 6: Stats + Fantasy
26. Stats hub
27. Man of the Match screen
28. Transfers screen
29. Fantasy team creator (pitch view)
30. Fixture difficulty rating grid
31. Quizzes

### Sprint 7: More + Settings
32. More menu
33. History & records
34. Manage account
35. Help & rules (FAQ accordion)
36. Account deletion flow

### Sprint 8: Polish
37. Push notifications integration
38. Animations & transitions
39. Error states & loading skeletons
40. Performance optimization

---

## 📝 Instructions for Coding Agent

When feeding this plan to your coding agent (Cline, Cursor, Claude Code, etc.):

1. **Share this entire document** as the master reference
2. **Work one sprint at a time** — don't try to build everything at once
3. **Reference specific screenshot numbers** — the screenshots are numbered 0-217 in the project files at `/mnt/project/Premier_League_ios_Jan_2024_[NUMBER].png`
4. **Key screenshot references**:
   - Onboarding: 0-27
   - Home feed: 28-35
   - Team pages: 36-45, 70
   - Player profiles: 46-54
   - Tables: 55-65
   - Match center: 70-92
   - Quizzes: 93-96
   - Stats/Managers: 97-115
   - History: 120-125
   - Fantasy: 125-165
   - Players browser: 165-175
   - Settings/Account: 175-217

5. **Replace all "Premier League" branding** with "Botola Go"
6. **Replace all team data** with Botola Go teams
7. **Use the user's Botola Go logo** for all branding
8. **Adapt sponsor references** to Moroccan/Botola sponsors
9. **Use Arabic language support** where needed (RTL considerations)

---

## 🖼️ Brand Assets

| Asset | Path |
|-------|------|
| Full Logo (wordmark) | `/mnt/user-data/uploads/botolago-01.jpg` |
| App Icon (1024x1024) | `/mnt/user-data/uploads/icon_1024x1024.png` |

**Brand Colors (from logo):**
- Primary Blue: `#0066FF` (approximate from logo)
- Black: `#000000` (football icon)
- White: `#FFFFFF`

---

## ⚠️ Important Notes

- The reference screenshots are from Mobbin (January 2024 capture of the Premier League iOS app)
- Some screens show web views (account management) — decide if you want native screens or web views
- Fantasy feature is complex — consider building as a Phase 2 feature
- Live match data requires a real-time backend (WebSockets or polling)
- Video content requires a streaming solution (consider embedding YouTube or a CDN)

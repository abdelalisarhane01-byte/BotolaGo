/**
 * seedArticles.ts — Seed Botola Pro articles into Supabase
 *
 * Usage:  npx tsx scripts/seedArticles.ts
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing env vars. Ensure .env has SUPABASE_URL, SUPABASE_ANON_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const articles = [
  {
    title: 'Botola Pro 2025-26 Season Preview',
    subtitle: 'Everything you need to know about the new season',
    content:
      'The new Botola Pro season kicks off with 16 teams competing for Morocco\'s top football prize. Wydad AC enter as defending champions, looking to retain their crown against fierce rivals Raja CA, FAR Rabat, and RS Berkane. Key transfers have shaken up squad dynamics across the league, with several European-based Moroccan players returning home. The season promises to be the most competitive in recent memory, with at least six teams considered genuine title contenders.',
    category: 'news',
    published_at: new Date(Date.now() - 1 * 86400000).toISOString(),
  },
  {
    title: 'Top Transfers This Window',
    subtitle: 'Key signings across the league',
    content:
      'The winter transfer window has brought several exciting deals to Botola Pro. Wydad AC strengthened their midfield with a key signing from the Belgian league, while Raja CA focused on defensive reinforcements. FAR Rabat made headlines with the loan of a promising young striker from Ligue 1. RS Berkane continue their impressive recruitment strategy with two under-23 internationals joining the squad.',
    category: 'transfers',
    published_at: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
  {
    title: 'Wydad vs Raja: The Eternal Derby',
    subtitle: "History of Morocco's biggest rivalry",
    content:
      'The Casablanca derby between Wydad AC and Raja CA is one of Africa\'s most passionate football rivalries. Dating back to 1949, the derby has produced countless memorable moments. The atmosphere at Stade Mohammed V during derby day is electric, with both sets of fans creating an incredible spectacle. Recent years have seen the rivalry intensify, with both clubs competing for continental honors.',
    category: 'feature',
    published_at: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
  {
    title: 'Fantasy Botola: Gameweek Tips',
    subtitle: 'Best picks for the upcoming round',
    content:
      'Looking ahead to the next gameweek of Fantasy Botola, here are our top recommendations. Captain picks: the in-form striker from FAR Rabat leads our list with 3 goals in his last 4 matches. Differential pick: a budget midfielder from Ittihad Tanger has been quietly racking up points. Transfer targets: consider players with favorable upcoming schedules.',
    category: 'fantasy',
    published_at: new Date(Date.now() - 4 * 86400000).toISOString(),
  },
  {
    title: 'Rising Stars of Botola Pro',
    subtitle: 'Young players making their mark',
    content:
      'Several talented youngsters are establishing themselves in Botola Pro this season. A 19-year-old forward at RS Berkane has burst onto the scene with his pace and finishing ability. Meanwhile, a technically gifted midfielder at FUS Rabat is drawing comparisons to some of Morocco\'s greatest playmakers. Defensively, a young centre-back at Difaa El Jadida has been one of the standout performers.',
    category: 'feature',
    published_at: new Date(Date.now() - 5 * 86400000).toISOString(),
  },
  {
    title: 'Matchweek Review: Goals Galore',
    subtitle: 'All the action from the latest round of fixtures',
    content:
      'What a matchweek it was in Botola Pro! A total of 24 goals were scored across 8 matches, making it the highest-scoring round of the season so far. Wydad AC cruised to a comfortable home victory, while Raja CA needed a late equalizer to salvage a point away from home. The surprise result came from Olympic Safi, who secured a stunning upset against title contenders FAR Rabat.',
    category: 'news',
    published_at: new Date(Date.now() - 6 * 86400000).toISOString(),
  },
  {
    title: "Stadium Guide: Morocco's Football Venues",
    subtitle: "A tour of Botola Pro's home grounds",
    content:
      'Morocco boasts some impressive football stadiums that serve as the battlegrounds for Botola Pro action. The Grand Stade de Marrakech, with its stunning architecture, is one of Africa\'s finest venues. Stade Mohammed V in Casablanca remains the spiritual home of Moroccan football, hosting both Wydad and Raja.',
    category: 'feature',
    published_at: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
  {
    title: 'Raja CA Strengthen Squad for Title Push',
    subtitle: 'Three new signings unveiled at Stade Mohammed V',
    content:
      'Raja Club Athletic have confirmed the signing of three new players ahead of the second half of the season. The Casablanca giants have brought in a Ghanaian central midfielder, a Moroccan international right-back returning from Spain, and a young forward from the academy ranks. President Anis Mahfoud described the signings as "strategic additions to our title challenge."',
    category: 'transfers',
    published_at: new Date(Date.now() - 8 * 86400000).toISOString(),
  },
  {
    title: 'Botola Pro Top Scorers: Midseason Update',
    subtitle: 'Who leads the golden boot race?',
    content:
      'At the halfway point of the Botola Pro season, the golden boot race is heating up. The FAR Rabat striker leads with 11 goals, followed closely by a Wydad AC forward on 9. RS Berkane\'s new signing has made an immediate impact with 7 goals in 8 appearances. The race is wide open and promises an exciting second half of the campaign.',
    category: 'stats',
    published_at: new Date(Date.now() - 9 * 86400000).toISOString(),
  },
  {
    title: 'FRMF Announces New Referee Standards',
    subtitle: 'VAR to be introduced in key matches',
    content:
      'The Royal Moroccan Football Federation (FRMF) has announced sweeping changes to refereeing standards in Botola Pro. VAR technology will be used in all matches from the second half of the season. A dedicated referee training center has been established in Rabat, and international referees will mentor local officials. The changes are part of Morocco\'s broader football development program ahead of the 2030 World Cup.',
    category: 'news',
    published_at: new Date(Date.now() - 10 * 86400000).toISOString(),
  },
  {
    title: 'RS Berkane: The Model Club',
    subtitle: 'How a small city club became a continental force',
    content:
      'RS Berkane have become one of the most admired clubs in African football. From a modest eastern Moroccan city, the club has won the CAF Confederation Cup twice and consistently challenges for the Botola Pro title. Their secret? A clear identity, smart recruitment, and a passionate fanbase that punches well above its weight. We look at how Berkane became the blueprint for mid-sized clubs across the continent.',
    category: 'feature',
    published_at: new Date(Date.now() - 11 * 86400000).toISOString(),
  },
  {
    title: 'Hassania Agadir Fight Relegation Battle',
    subtitle: 'HUSA look to turn their season around',
    content:
      'Hassania Agadir find themselves in unfamiliar territory near the bottom of the Botola Pro standings. The Souss-based club, traditionally a mid-table fixture, have struggled with injuries and inconsistent form. A change of manager has brought renewed energy, and back-to-back wins have given the fans hope. The next five fixtures will be crucial in determining their fate.',
    category: 'news',
    published_at: new Date(Date.now() - 12 * 86400000).toISOString(),
  },
  {
    title: 'Fantasy Botola: Wildcard Strategy Guide',
    subtitle: 'When and how to play your wildcard chip',
    content:
      'The wildcard is the most powerful chip in Fantasy Botola, allowing you to make unlimited transfers in a single gameweek without point penalties. Timing is everything — most experts recommend saving it for double gameweeks or after a significant form swing. We break down the optimal strategies for deploying your wildcard to maximize points over the rest of the season.',
    category: 'fantasy',
    published_at: new Date(Date.now() - 13 * 86400000).toISOString(),
  },
  {
    title: 'Moroccan Players Abroad: Europe Roundup',
    subtitle: 'How the Atlas Lions are performing in top leagues',
    content:
      'Moroccan players continue to shine across European football. Hakim Ziyech leads the way with a strong season at his club, while Achraf Hakimi remains one of the best right-backs in the world. Several younger talents are breaking through — a 20-year-old winger recently made his debut in La Liga, and a promising goalkeeper earned his first cap in Serie A. The depth of Moroccan talent has never been greater.',
    category: 'feature',
    published_at: new Date(Date.now() - 14 * 86400000).toISOString(),
  },
  {
    title: 'Match Preview: FAR Rabat vs Wydad AC',
    subtitle: 'Top-of-the-table clash this weekend',
    content:
      'This weekend\'s headline fixture pits FAR Rabat against Wydad AC in a top-of-the-table showdown at Stade Prince Moulay Abdellah. FAR, unbeaten at home this season, welcome a Wydad side riding a five-match winning streak. Both teams boast the league\'s best defensive records, suggesting this could be a tight, tactical affair. The winner will take a significant step towards the title.',
    category: 'news',
    published_at: new Date(Date.now() - 0.5 * 86400000).toISOString(),
  },
  {
    title: 'Botola Pro Academy Rankings',
    subtitle: 'Which clubs produce the best young talent?',
    content:
      'We rank the top youth academies in Botola Pro based on first-team graduates, national team call-ups, and international transfers. FAR Rabat\'s military-style academy leads the way, followed by Wydad and Raja. Smaller clubs like RS Berkane and Olympic Safi have also made strides, producing players who go on to European careers. Investment in youth development is transforming the landscape of Moroccan football.',
    category: 'feature',
    published_at: new Date(Date.now() - 15 * 86400000).toISOString(),
  },
  {
    title: 'CODM Meknes: Back in the Top Flight',
    subtitle: 'The historic club returns to Botola Pro',
    content:
      'CODM Meknes are back in Botola Pro after earning promotion from the second division. The Meknes-based club, founded in 1950, has a proud history but spent several years outside the top flight. Backed by passionate local support and a revamped squad, they are determined to make their return a lasting one. Early results have been encouraging, with the team showing they belong at this level.',
    category: 'news',
    published_at: new Date(Date.now() - 16 * 86400000).toISOString(),
  },
  {
    title: 'Fantasy Botola: Budget Gems Under 5.5M',
    subtitle: 'Affordable players delivering big points',
    content:
      'You don\'t need to spend big to score big in Fantasy Botola. Several budget-friendly picks under 5.5M have been outperforming their price tags. A defensive midfielder from UTS Rabat tops the value chart with the most points per million. A young defender from Olympique Dcheira offers clean sheet potential at rock-bottom price. We highlight the best budget options for each position.',
    category: 'fantasy',
    published_at: new Date(Date.now() - 17 * 86400000).toISOString(),
  },
  {
    title: 'Ittihad Tanger Eye Continental Spot',
    subtitle: 'IRT target a top-four finish',
    content:
      'Ittihad Riyadi de Tanger are quietly putting together an impressive campaign. Sitting in fourth place at the midseason break, IRT are well positioned to secure a continental competition spot for the first time in years. Their success is built on a solid defensive record and the goals of their Senegalese striker, who has scored in five consecutive matches.',
    category: 'news',
    published_at: new Date(Date.now() - 18 * 86400000).toISOString(),
  },
  {
    title: '2030 World Cup: What It Means for Moroccan Football',
    subtitle: 'Morocco prepares to co-host the biggest event in sport',
    content:
      'Morocco\'s successful bid to co-host the 2030 FIFA World Cup with Spain and Portugal is set to transform the country\'s football infrastructure. Six Moroccan cities will host matches, with new and renovated stadiums planned. The impact on Botola Pro will be significant — improved facilities, increased investment, and a spotlight on Moroccan football that will benefit clubs and players for decades to come.',
    category: 'feature',
    published_at: new Date(Date.now() - 19 * 86400000).toISOString(),
  },
];

async function main() {
  console.log('=== Botola Go Article Seeder ===\n');

  // Check existing articles
  const { count } = await supabase.from('articles').select('id', { count: 'exact', head: true });
  console.log(`Existing articles: ${count ?? 0}`);

  if (count && count >= 7) {
    console.log('Articles already seeded — skipping.');
    process.exit(0);
  }

  // Insert articles
  const { data, error } = await supabase.from('articles').insert(articles).select('id');

  if (error) {
    console.error('Failed to seed articles:', error.message);
    process.exit(1);
  }

  console.log(`Inserted ${data?.length ?? 0} articles.`);
  console.log('\n=== Done! ===');
  process.exit(0);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});

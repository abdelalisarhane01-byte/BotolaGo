// Supabase Edge Function: scrape-articles
// Schedule: every 30 minutes via Supabase Dashboard → Edge Functions → Schedule
// Scrapes Moroccan football news sources for Botola-related content

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { DOMParser } from 'https://deno.land/x/deno_dom@v0.1.38/deno-dom-wasm.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

// ─── Botola keywords for content filtering ──────────────────────────────────

const BOTOLA_KEYWORDS = [
  // Team names (French/Arabic)
  'Wydad', 'الوداد', 'Raja', 'الرجاء', 'FAR', 'الجيش الملكي',
  'FUS', 'الفتح', 'RSB', 'برشيد', 'IRT', 'اتحاد طنجة',
  'HUSA', 'حسنية أكادير', 'OCS', 'أولمبيك آسفي',
  'MAS', 'المغرب الفاسي', 'KAC', 'القنيطري',
  // League names
  'Botola', 'البطولة', 'Botola Pro', 'Inwi',
  // General terms
  'championnat marocain', 'الدوري المغربي',
];

function isBotolaRelated(title: string): boolean {
  const lower = title.toLowerCase();
  return BOTOLA_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()));
}

// ─── Source definitions ─────────────────────────────────────────────────────

interface Source {
  name: string;
  url: string;
  language: 'ar' | 'fr';
  articleSelector: string;
  titleSelector: string;
  imageSelector: string;
  linkSelector: string;
  category: string;
}

const SOURCES: Source[] = [
  {
    name: 'Hespress Sport',
    url: 'https://www.hespress.com/sport',
    language: 'ar',
    articleSelector: 'article.post, .card-post, .overlay-post',
    titleSelector: 'h2, .card-title, .post-title',
    imageSelector: 'img',
    linkSelector: 'a',
    category: 'news',
  },
  {
    name: 'Le360 Sport',
    url: 'https://sport.le360.ma/football/botola',
    language: 'fr',
    articleSelector: '.article-card, article, .node',
    titleSelector: 'h2, h3, .title, .article-title',
    imageSelector: 'img',
    linkSelector: 'a',
    category: 'news',
  },
];

// ─── Scraper logic ──────────────────────────────────────────────────────────

interface ScrapedArticle {
  title: string;
  source_name: string;
  source_url: string;
  image_url: string | null;
  category: string;
  language: string;
  teams_mentioned: string[];
}

function extractTeamsMentioned(title: string): string[] {
  const teams: string[] = [];
  const teamMap: Record<string, string> = {
    'wydad': 'WAC', 'الوداد': 'WAC',
    'raja': 'RCA', 'الرجاء': 'RCA',
    'far': 'FAR', 'الجيش الملكي': 'FAR',
    'fus': 'FUS', 'الفتح': 'FUS',
    'rsb': 'RSB', 'berkane': 'RSB', 'برشيد': 'RSB',
    'husa': 'HUSA', 'hassania': 'HUSA', 'حسنية': 'HUSA',
    'irt': 'IRT', 'tanger': 'IRT', 'طنجة': 'IRT',
    'ocs': 'OCS', 'safi': 'OCS', 'آسفي': 'OCS',
    'mas': 'MAS', 'fez': 'MAS', 'فاس': 'MAS',
    'kac': 'KAC', 'kenitra': 'KAC', 'القنيطري': 'KAC',
  };
  const lower = title.toLowerCase();
  for (const [keyword, code] of Object.entries(teamMap)) {
    if (lower.includes(keyword) && !teams.includes(code)) {
      teams.push(code);
    }
  }
  return teams;
}

async function scrapeSource(source: Source): Promise<ScrapedArticle[]> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const res = await fetch(source.url, {
      headers: { 'User-Agent': 'BotolaGo-Scraper/1.0' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return [];
    const html = await res.text();
    if (html.length > 5_000_000) {
      console.warn(`Skipping ${source.name}: response too large (${html.length} bytes)`);
      return [];
    }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    if (!doc) return [];

    const articles: ScrapedArticle[] = [];
    const elements = doc.querySelectorAll(source.articleSelector);

    for (const el of elements) {
      const titleEl = el.querySelector(source.titleSelector);
      const title = titleEl?.textContent?.trim();
      if (!title || !isBotolaRelated(title)) continue;

      const linkEl = el.querySelector(source.linkSelector);
      let href = linkEl?.getAttribute('href') || '';
      if (href && !href.startsWith('http')) {
        const baseUrl = new URL(source.url);
        href = `${baseUrl.origin}${href}`;
      }
      if (!href) continue;

      const imgEl = el.querySelector(source.imageSelector);
      const imageUrl = imgEl?.getAttribute('src') || imgEl?.getAttribute('data-src') || null;

      articles.push({
        title,
        source_name: source.name,
        source_url: href,
        image_url: imageUrl,
        category: source.category,
        language: source.language,
        teams_mentioned: extractTeamsMentioned(title),
      });
    }

    return articles.slice(0, 10); // Max 10 per source per run
  } catch (e) {
    console.error(`Failed to scrape ${source.name}:`, e);
    return [];
  }
}

// ─── Main handler ───────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  // Auth check: require service role key or CRON secret
  const authHeader = req.headers.get("authorization");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cronSecret = Deno.env.get("CRON_SECRET");

  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const token = authHeader.replace("Bearer ", "");
  if (token !== serviceKey && !(cronSecret && token === cronSecret)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  let inserted = 0;
  let skipped = 0;

  for (const source of SOURCES) {
    const articles = await scrapeSource(source);
    for (const article of articles) {
      // Validate article data
      if (!article.title || article.title.length < 5) { skipped++; continue; }
      if (!article.source_url || !article.source_url.startsWith('http')) { skipped++; continue; }
      if (article.title.length > 500) article.title = article.title.substring(0, 500);

      // Check for duplicate by source_url
      const { data: existing } = await supabase
        .from('articles')
        .select('id')
        .eq('source_url', article.source_url)
        .limit(1);

      if (existing && existing.length > 0) {
        skipped++;
        continue;
      }

      const { error } = await supabase.from('articles').insert({
        title: article.title,
        source_name: article.source_name,
        source_url: article.source_url,
        image_url: article.image_url,
        category: article.category,
        language: article.language,
        teams_mentioned: article.teams_mentioned,
        published_at: new Date().toISOString(),
      });

      if (!error) inserted++;
    }
  }

  console.log(JSON.stringify({
    type: 'scraper_run',
    inserted,
    skipped,
    timestamp: new Date().toISOString(),
  }));

  return new Response(
    JSON.stringify({ success: true, inserted, skipped }),
    { headers: { 'Content-Type': 'application/json' } },
  );
});

// DeryCode Search — ranking, intent detection and result enrichment
// Pure helpers shared by the search endpoints. No network calls here.

const STOP = new Set(['the','a','an','is','are','was','were','be','been','am','do','does','did',
  'how','to','of','in','on','at','for','with','from','by','about','into','over','after','before',
  'what','who','whom','whose','which','when','where','why','can','could','should','would','will',
  'i','you','he','she','it','we','they','my','your','his','her','its','our','their','me','us','them',
  'and','or','but','not','no','yes','if','then','than','so','such','this','that','these','those',
  'tell','explain','describe','show','give','want','need','like','please','get','got','latest',
  'today','now','current','currently','best','top','near','nearby','find','search','info',
  'information','details','much','many','more','most','some','any','all','also','just','very']);

const SOURCE_LABEL = {
  startpage: 'Google',
  bing: 'Bing',
  wikipedia: 'Wikipedia',
  news: 'News',
  'google-news': 'News',
  github: 'GitHub',
  reddit: 'Reddit',
  hackernews: 'Hacker News',
  stackexchange: 'Stack Overflow',
  'google-books': 'Google Books',
  openlibrary: 'Open Library',
  gutenberg: 'Gutenberg',
  archive: 'Internet Archive',
  'archive-advanced': 'Internet Archive',
  arxiv: 'arXiv',
  pubmed: 'PubMed',
  scholar: 'Google Scholar',
  'semantic-scholar': 'Semantic Scholar',
  wikidata: 'Wikidata',
  core: 'CORE',
  worldbank: 'World Bank',
  ahmia: 'Ahmia',
  unpaywall: 'Unpaywall',
  derycode: 'DeryCode',
  'derycode-site': 'DeryCode'
};

const ENGINE_ORDER = ['startpage','bing','wikipedia','news','google-news','github','stackexchange',
  'reddit','hackernews','google-books','openlibrary','gutenberg','archive','archive-advanced',
  'arxiv','scholar','pubmed','semantic-scholar','core','wikidata','worldbank','unpaywall','ahmia','derycode'];

const OFFICIAL_DOMAIN = /\.(gov|mil|int|edu|ac\.[a-z]{2}|go\.[a-z]{2}|gov\.[a-z]{2})(\/|$)/;
const SOCIAL_HOSTS = ['youtube.com','tiktok.com','facebook.com','instagram.com','pinterest.com',
  'x.com','twitter.com','threads.net','snapchat.com','linkedin.com'];

const LOW_VALUE_HOSTS = ['pinterest.','quora.com','answers.com','tripadvisor.com/ShowTopic',
  'sites.google.com','blogspot.com/p/search','.blogspot.com/search'];

function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s.'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tokens used for matching. Keeps numbers and words of 2+ chars.
export function tokenize(q) {
  const raw = normalize(q).split(' ').filter(Boolean);
  const out = [];
  for (const w of raw) {
    const bare = w.replace(/^[.'-]+|[.'-]+$/g, '');
    if (!bare) continue;
    if (bare.length < 2) continue;
    if (STOP.has(bare)) continue;
    if (!out.includes(bare)) out.push(bare);
  }
  // If the query was nothing but stopwords, fall back to the raw words
  if (out.length === 0) return raw.filter(w => w.length > 1).slice(0, 6);
  return out.slice(0, 12);
}

function tokenHit(token, haystack) {
  if (!haystack) return false;
  if (haystack.includes(token)) return true;
  // light stemming: compare shared prefixes for longer words
  if (token.length >= 5) {
    const stem = token.replace(/(ing|ies|es|ed|s)$/, '');
    if (stem.length >= 4 && haystack.includes(stem)) return true;
  }
  return false;
}

export function detectIntent(q) {
  const lower = ' ' + normalize(q) + ' ';
  const has = (list) => list.some(w => lower.includes(' ' + w));
  return {
    news: has(['news','latest','breaking','today','2026','2025','update','updates','election','match','results','price','prices','rate','exchange']),
    academic: has(['research','paper','papers','study','studies','theory','algorithm','analysis','physics','chemistry','biology','mathematics','maths','quantum','neural','experiment','hypothesis','thesis','dissertation','journal','publication','scientific','citation','doi']),
    code: has(['code','api','python','javascript','java','react','node','npm','error','bug','function','library','framework','git','docker','sql','css','html','typescript','php','kotlin','swift','rust','golang','regex','install','compile','exception','stack']),
    books: has(['book','books','novel','author','read','reading','literature','poem','poetry','story','stories','isbn','chapter','pdf','ebook']),
    local: has(['near','nearby','in','around','hotel','hotels','restaurant','school','schools','hospital','clinic','shop','market','town','city','district','directions','map','address']),
    people: has(['who','biography','profile','born','age','networth','height','wife','husband','family'])
  };
}

export function sourceWeight(engine, intent) {
  switch (engine) {
    case 'startpage':
    case 'bing':
      return 1.0;
    case 'derycode':
      return 1.0;
    case 'wikipedia':
      return 0.92;
    case 'news':
    case 'google-news':
      return intent.news ? 1.0 : 0.82;
    case 'github':
      return intent.code ? 1.0 : 0.62;
    case 'stackexchange':
      return intent.code ? 0.95 : 0.55;
    case 'reddit':
      return 0.82;
    case 'hackernews':
      return intent.code ? 0.8 : 0.6;
    case 'google-books':
    case 'openlibrary':
    case 'gutenberg':
      return intent.books ? 1.0 : 0.4;
    case 'arxiv':
    case 'scholar':
    case 'pubmed':
    case 'semantic-scholar':
    case 'core':
    case 'unpaywall':
      return intent.academic ? 1.0 : 0.32;
    case 'wikidata':
      return 0.7;
    case 'worldbank':
      return intent.academic || intent.news ? 0.75 : 0.35;
    case 'archive':
    case 'archive-advanced':
      return intent.books || intent.academic ? 0.8 : 0.45;
    case 'ahmia':
      return 0.3;
    default:
      return 0.8;
  }
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}

export function cleanUrl(url) {
  try {
    const u = new URL(url);
    // unwrap common redirectors
    const wrapped = u.searchParams.get('url') || u.searchParams.get('u') || u.searchParams.get('q');
    if (wrapped && /^https?:\/\//i.test(wrapped)) return cleanUrl(wrapped);
    const drop = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','fbclid','gclid','ref','ref_src','s','t','si'];
    for (const d of drop) u.searchParams.delete(d);
    u.hash = '';
    let out = u.toString();
    out = out.replace(/\/$/, '');
    return out;
  } catch {
    return String(url || '');
  }
}

function canonicalKey(url) {
  return cleanUrl(url)
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .toLowerCase();
}

// Google-style breadcrumb: host › segment › segment
export function displayUrl(url) {
  try {
    const u = new URL(cleanUrl(url));
    const host = u.hostname.replace(/^www\./, '');
    const segs = u.pathname.split('/').filter(Boolean)
      .filter(s => !/^\d{4,}$/.test(s))
      .map(s => {
        let t = s;
        try { t = decodeURIComponent(s); } catch {}
        t = t.replace(/\.(html?|php|aspx?|jsp)$/i, '').replace(/[-_+]+/g, ' ');
        return t.length > 28 ? t.slice(0, 28) + '…' : t;
      })
      .filter(Boolean)
      .slice(0, 2);
    return segs.length ? host + ' › ' + segs.join(' › ') : host;
  } catch {
    return String(url || '');
  }
}

export function titleCaseHost(host) {
  const base = String(host || '').replace(/^www\./, '').split('.')[0];
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : host;
}

function recencyBonus(published) {
  if (!published) return 0;
  const t = Date.parse(published);
  if (Number.isNaN(t)) return 0;
  const days = (Date.now() - t) / 86400000;
  if (days < 0) return 0;
  if (days <= 2) return 8;
  if (days <= 14) return 5;
  if (days <= 60) return 2;
  return 0;
}

export function scoreResult(r, tokens, phrase, intent) {
  const title = normalize(r.title);
  const content = normalize(r.content);
  const url = normalize(r.url);
  const domain = normalize(hostOf(r.url));

  let score = 0;
  let matched = 0;

  for (const t of tokens) {
    const inTitle = tokenHit(t, title);
    const inUrl = tokenHit(t, url) || tokenHit(t, domain);
    const inContent = tokenHit(t, content);
    if (inTitle) score += 10;
    else if (inUrl) score += 6;
    else if (inContent) score += 3;
    if (inTitle || inUrl || inContent) matched++;
  }

  const coverage = tokens.length ? matched / tokens.length : 0;

  if (phrase && phrase.length > 3) {
    if (title.includes(phrase)) score += 18;
    else if (content.includes(phrase)) score += 8;
    else if (url.includes(phrase.replace(/\s+/g, '-'))) score += 6;
  }
  if (tokens.length > 1 && tokens.every(t => tokenHit(t, title))) score += 14;

  // Where the engine itself placed the result — first hits are usually the best
  const pos = Number.isFinite(r._pos) ? r._pos : 6;
  score += Math.max(0, 6 - pos) * 0.9;

  // A title that opens with what was asked for is a strong signal
  if (tokens.length && title.startsWith(tokens[0])) score += 4;
  // Thin snippets are usually auto-generated listings
  if (content.length > 120) score += 2;

  score += recencyBonus(r.published);

  const engine = r.engine || 'web';
  score = score * sourceWeight(engine, intent);

  if (coverage < 0.5) score *= 0.25;
  if (coverage === 0) score = 0;

  const full = normalize(hostOf(r.url) + ' ' + r.url);
  for (const bad of LOW_VALUE_HOSTS) {
    if (full.includes(bad)) { score *= 0.5; break; }
  }

  // Official sources first: a ministry page beats a video of the same procedure
  if (OFFICIAL_DOMAIN.test(domain)) score = score * 1.35 + 10;
  const bare = domain.replace(/\.[a-z.]+$/, '');
  if (tokens.some(t => t.length > 3 && (domain.includes(t) || bare.includes(t)))) score += 5;
  if (SOCIAL_HOSTS.includes(domain) && !intent.people) score *= 0.85;

  // Sponsored / advertorial noise
  if (/\b(sponsored|advertorial|promoted)\b/.test(title)) score *= 0.6;

  return { score, coverage };
}

function engineRank(engine) {
  const i = ENGINE_ORDER.indexOf(engine);
  return i === -1 ? 99 : i;
}

// Rank, filter, dedupe and diversify. Deterministic for the same input.
export function rankResults(rawResults, query, opts = {}) {
  const tokens = tokenize(query);
  const phrase = normalize(query).replace(/\s+/g, ' ');
  const intent = opts.intent || detectIntent(query);
  const limit = opts.limit || 40;

  const seen = new Map();
  const posByEngine = new Map();

  for (const r of rawResults) {
    if (!r || !r.url || !/^https?:\/\//i.test(r.url)) continue;
    if (!r.title || r.title.trim().length < 3) continue;
    const key = canonicalKey(r.url);
    if (!key) continue;

    const eng = r.engine || 'web';
    const pos = posByEngine.get(eng) || 0;
    posByEngine.set(eng, pos + 1);
    r._pos = pos;

    const scored = scoreResult(r, tokens, phrase, intent);
    const enriched = {
      title: r.title.replace(/\s+/g, ' ').trim().slice(0, 200),
      url: cleanUrl(r.url),
      content: String(r.content || '').replace(/\s+/g, ' ').trim().slice(0, 600),
      engine: r.engine || 'web',
      source: r.source || SOURCE_LABEL[r.engine] || 'Web',
      sourceLabel: SOURCE_LABEL[r.engine] || (r.source || 'Web'),
      domain: hostOf(r.url),
      displayUrl: displayUrl(r.url),
      siteName: r.siteName || titleCaseHost(hostOf(r.url)),
      published: r.published || '',
      _score: Math.round(scored.score),
      _coverage: scored.coverage
    };

    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, enriched);
    } else if (enriched._score > prev._score || (enriched._score === prev._score && enriched.content.length > prev.content.length)) {
      // keep the richer of two copies, but remember the other source too
      enriched.alsoFrom = (prev.alsoFrom || []).concat(prev.engine).filter(e => e !== enriched.engine);
      seen.set(key, enriched);
    } else {
      prev.alsoFrom = (prev.alsoFrom || []).concat(enriched.engine).filter(e => e !== prev.engine);
    }
  }

  let list = [...seen.values()];

  // Relevance gate: keep genuinely matching results, then top up to a full page
  // from the weaker-but-still-related ones. Anything with zero match never ships.
  const byScore = (a, b) => b._score - a._score;
  const strict = list.filter(r => r._score >= 8 && r._coverage >= 0.5).sort(byScore);
  const loose = list.filter(r => r._score >= 4 && r._coverage >= 0.34 && !strict.includes(r)).sort(byScore);
  const weak = list.filter(r => r._score > 0 && !strict.includes(r) && !loose.includes(r)).sort(byScore);

  const TARGET = 16;
  list = strict.slice();
  for (const pool of [loose, weak]) {
    for (const r of pool) {
      if (list.length >= TARGET) break;
      list.push(r);
    }
    if (list.length >= TARGET) break;
  }
  if (list.length === 0) list = weak.slice(0, 10);

  list.sort((a, b) => {
    if (b._score !== a._score) return b._score - a._score;
    const ea = engineRank(a.engine), eb = engineRank(b.engine);
    if (ea !== eb) return ea - eb;
    return a.title.localeCompare(b.title);
  });

  // Diversity pass: pure relevance order, but no single site may take more
  // than three slots. Nothing else reorders the list.
  const perHost = new Map();
  const out = [];
  const remaining = list.slice();

  while (out.length < limit && remaining.length) {
    let pick = -1;
    for (let i = 0; i < remaining.length; i++) {
      const r = remaining[i];
      if ((perHost.get(r.domain) || 0) >= 3) continue;
      pick = i;
      break;
    }
    if (pick === -1) break;
    const r = remaining.splice(pick, 1)[0];
    out.push(r);
    perHost.set(r.domain, (perHost.get(r.domain) || 0) + 1);
  }

  return { results: out, intent, tokens };
}

export default function handler(req, res) {
  res.status(404).json({ error: 'Not a public endpoint' });
}

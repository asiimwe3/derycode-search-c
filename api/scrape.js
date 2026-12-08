// DeryCode Reader API — turns any URL into clean, readable content.
// Powers the in-app page viewer (open a result without leaving DeryCode).
// Backwards compatible: still returns `content` as plain text.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function decodeEntities(s) {
  return String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&ldquo;/gi, '"')
    .replace(/&rdquo;/gi, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}

function textOf(html) {
  return decodeEntities(String(html || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function meta(html, names) {
  for (const name of names) {
    const re = new RegExp('<meta[^>]+(?:name|property|itemprop)=["\']' + name + '["\'][^>]*>', 'i');
    const tag = html.match(re);
    if (tag) {
      const c = tag[0].match(/content=["']([\s\S]*?)["']/i);
      if (c) return decodeEntities(c[1]).trim();
    }
  }
  return '';
}

// Turn the page into an ordered list of readable blocks
function extractBlocks(html) {
  const blocks = [];
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ');

  const tagRe = /<(h1|h2|h3|h4|p|li|blockquote|pre)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  let total = 0;
  while ((m = tagRe.exec(body)) !== null) {
    const tag = m[1].toLowerCase();
    const text = textOf(m[2]);
    if (text.length < 3) continue;
    if (text.length > 4000) continue;
    const type = tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : tag === 'h3' || tag === 'h4' ? 'h3'
      : tag === 'li' ? 'li' : tag === 'blockquote' ? 'quote' : tag === 'pre' ? 'pre' : 'p';
    const prev = blocks[blocks.length - 1];
    if (prev && prev.text === text) continue;
    blocks.push({ type, text });
    total += text.length;
    if (blocks.length >= 140 || total > 24000) break;
  }
  return blocks;
}

function pickRoot(html) {
  const article = html.match(/<article[\s\S]*?<\/article>/i);
  if (article && textOf(article[0]).length > 400) return article[0];
  const main = html.match(/<main[\s\S]*?<\/main>/i);
  if (main && textOf(main[0]).length > 400) return main[0];
  const roleMain = html.match(/<div[^>]+role=["']main["'][\s\S]*?<\/div>/i);
  if (roleMain && textOf(roleMain[0]).length > 400) return roleMain[0];
  const body = html.match(/<body[\s\S]*?<\/body>/i);
  return body ? body[0] : html;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const url = req.query.url || req.body?.url || '';
  if (!url) return res.status(400).json({ error: 'URL is required' });

  let target;
  try {
    target = new URL(url);
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }
  if (!/^https?:$/.test(target.protocol)) {
    return res.status(400).json({ error: 'Only http and https pages can be opened' });
  }

  try {
    const r = await fetch(target.href, {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000)
    });

    const contentType = r.headers.get('content-type') || '';
    const finalUrl = r.url || target.href;
    const raw = await r.text();
    const html = raw.slice(0, 900000);

    const isHtml = /html|xml/i.test(contentType) || /<html|<body|<article/i.test(html.slice(0, 2000));

    if (!isHtml) {
      const text = raw.replace(/\s+\n/g, '\n').slice(0, 12000).trim();
      return res.status(200).json({
        url: target.href,
        finalUrl,
        title: target.hostname.replace(/^www\./, ''),
        siteName: target.hostname.replace(/^www\./, ''),
        description: '',
        byline: '',
        published: '',
        ogImage: '',
        contentType,
        wordCount: text.split(/\s+/).filter(Boolean).length,
        readingMinutes: Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220)),
        blocks: text ? [{ type: 'pre', text }] : [],
        content: text,
        headings: [],
        links: [],
        status: r.status,
        readable: false,
        scraped: new Date().toISOString()
      });
    }

    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = (meta(html, ['og:title', 'twitter:title']) || (titleTag ? textOf(titleTag[1]) : '') || target.hostname)
      .replace(/\s*[|\-–—]\s*[^|\-–—]{0,40}$/, (m) => (m.length > 22 ? m : ''))
      .trim();

    const description = meta(html, ['description', 'og:description', 'twitter:description']).slice(0, 400);
    const ogImage = meta(html, ['og:image', 'twitter:image', 'image']);
    const siteName = meta(html, ['og:site_name', 'application-name']) || target.hostname.replace(/^www\./, '');
    const byline = meta(html, ['author', 'article:author', 'byl']);
    const published = meta(html, ['article:published_time', 'datePublished', 'pubdate', 'og:updated_time']);

    const canonicalTag = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i);
    const canonical = canonicalTag ? (canonicalTag[0].match(/href=["']([^"']+)["']/i) || [])[1] || '' : '';

    const root = pickRoot(html);
    let blocks = extractBlocks(root);
    if (blocks.length < 3) blocks = extractBlocks(html);

    const text = blocks.map(b => b.text).join('\n\n');
    const words = text.split(/\s+/).filter(Boolean).length;

    const headings = blocks
      .filter(b => b.type === 'h1' || b.type === 'h2' || b.type === 'h3')
      .slice(0, 15)
      .map(b => ({ level: Number(b.type.slice(1)), text: b.text.slice(0, 200) }));

    const links = [];
    const linkRe = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let lm;
    while ((lm = linkRe.exec(root)) !== null && links.length < 12) {
      let href = lm[1];
      const label = textOf(lm[2]);
      if (!label || label.length < 4 || label.length > 90) continue;
      try { href = new URL(href, finalUrl).href; } catch { continue; }
      if (!/^https?:/i.test(href)) continue;
      if (href.includes(target.hostname) && !href.includes('?')) continue;
      links.push({ text: label, url: href });
    }

    // Sites behind Cloudflare, logins or paywalls return a challenge page.
    // Say so plainly instead of showing the challenge as if it were the article.
    const probe = (title + ' ' + text).toLowerCase();
    const blocked = /attention required|just a moment|you have been blocked|enable javascript and cookies|access denied|verify you are human|cf-browser-verification|captcha/.test(probe);
    const ok = blocks.length > 0;

    res.status(200).json({
      url: target.href,
      finalUrl,
      canonical: canonical || finalUrl,
      title: title.slice(0, 200),
      siteName,
      description,
      byline,
      published,
      ogImage,
      contentType,
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 220)),
      blocks: blocks.slice(0, 120),
      content: text.slice(0, 12000),
      headings,
      links,
      status: r.status,
      blocked,
      readable: ok && words > 40 && !blocked,
      scraped: new Date().toISOString()
    });
  } catch (error) {
    res.status(502).json({
      error: 'Could not open that page',
      message: error.message,
      url: target.href
    });
  }
}

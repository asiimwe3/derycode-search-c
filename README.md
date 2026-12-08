# DeryCode AI Search Engine

A privacy-focused AI search engine with 23 data sources, 10 search modes, and zero tracking. Built by [DeryCode Technologies](https://derycode.publicvm.com), founded by [Asiimwe Derick](https://github.com/asiimwe3) in Kampala, Uganda.

## Live Demo

Try it at: https://derycode-search-c.vercel.app

## Features

- 10 search modes: AI Answers, Web, Images, News, Code, Derick AI, Books, Maps, Deep Web, Videos
- 23 data sources aggregated in real-time
- AI-powered answer generation from search results
- Wikipedia knowledge panels for entities
- Academic search (PubMed, Google Scholar, CrossRef)
- Multi-language support: English, Swahili, Luganda, Runyankole, Luo, Ateso
- Voice search and autocomplete suggestions
- No tracking, no ads, no cookies
- Installable Progressive Web App (PWA)

## Look and feel

The interface uses the DeryCode design system: white background, navy ink
(#101D35), blue accents and links (#1769D2), paper panels (#F7F9FC) and hairline
borders (#e3e9f2). Result titles are blue on white, Chrome-style, and the reader
uses the same paper palette. A dark variant still exists behind the theme toggle
and is remembered per device.

## How results are ranked (v2.1)

Earlier builds appended whatever each source returned and sorted it loosely, so a
query could show an unrelated book, an academic paper and a news item side by side.
Every result is now scored and gated before it is shown:

- **Token coverage.** A result must match at least half the meaningful words in the
  query (stopwords removed), in the title, URL or snippet. Zero-match results never ship.
- **Field weights.** Title match 10, URL/domain match 6, snippet match 3. An exact
  phrase in the title adds 18; every query word in the title adds 14.
- **Source prior.** Google-via-Startpage and Bing carry full weight; Wikipedia 0.92;
  news 1.0 for newsy queries, 0.82 otherwise; books 1.0 only for book queries;
  academic 1.0 only for academic queries (0.32 otherwise, which is why a stray
  arXiv paper no longer appears under "hotels in Fort Portal").
- **Official sources.** `.gov`, `.go.ug`, `.ac.ug`, `.edu`, `.int` and `.mil` get a
  1.35x boost plus a flat 10, so a ministry page outranks a reposted video.
- **Position, freshness, thin snippets.** The engine's own ordering, recent dates and
  real snippets add small bonuses.
- **Diversity.** Maximum three results per website, then relevance order is kept as is.
- **Latency.** Each source has its own time budget (Startpage 3.5s, everything else
  4s) so one slow or blocked source cannot hold up the page.

Sources that were silently dead are fixed: DuckDuckGo's HTML endpoints block
datacenter IPs, so web results now come from Startpage (Google's index) and Bing's
own index, plus Wikipedia's search API instead of exact-title lookups. Gutendex is
gone (it hangs); Project Gutenberg is read from its own search page. News now
carries the publisher's real URL instead of a `news.google.com` redirect.

## Opening pages inside DeryCode

Result titles open an in-app reader instead of a new tab. `GET /api/scrape?url=...`
returns the page as ordered blocks (headings, paragraphs, lists, quotes, code) plus
byline, date, lead image, reading time and outbound links. Sites behind Cloudflare
or a login wall are reported plainly rather than shown as a broken article, and
"Open original" is always one tap away. The bookmark star still works, and the
source label stays on every card so you can see which engine surfaced it.

## Technology Stack

- **Core Engine:** C (POSIX sockets, fork concurrency)
- **Serverless APIs:** JavaScript (Vercel functions)
- **Frontend:** Vanilla HTML/CSS/JS (zero frameworks)
- **Deployment:** Vercel (production), Docker (self-hosted)

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/search?q=QUERY` | GET | Full search (23 sources) |
| `/api/ai` | POST | AI chat with high-output answers |
| `/api/derick` | POST | Step-by-step practical guides |
| `/api/books?q=QUERY` | GET | Book search with summaries |
| `/api/news?q=QUERY` | GET | Real-time news |
| `/api/images?q=QUERY` | GET | Image search |
| `/api/videos?q=QUERY` | GET | Video search |
| `/api/scrape?url=URL` | GET | Reader: page as clean blocks (in-app viewer) |
| `/api/status` | GET | Health check |

## Local Development

```bash
# Serverless (Vercel)
npm install -g vercel
vercel dev

# Or build from C source
make
./derycode-search 8080
```

Then open http://localhost:8080

## Architecture

- `server.c` — HTTP server using POSIX sockets with fork() for concurrency
- `json.h` — Hand-written JSON parser (zero dependencies)
- `search.h` — Search aggregation from 23 sources + AI + Derick Agent
- `languages.h` — 6 languages + high output limits (500 query / 5000 answer words)
- `knowledge.h` — Built-in DeryCode knowledge base
- `api/` — Vercel serverless functions (production deployment)
- `public/index.html` — Single-page frontend with embedded CSS/JS

## Docker

```bash
docker build -t derycode-search .
docker run -p 8080:8080 derycode-search
```

## Author

**Asiimwe Derick** — Founder, DeryCode Technologies
- GitHub: [@asiimwe3](https://github.com/asiimwe3)
- Website: [derycode.publicvm.com](https://derycode.publicvm.com)
- Email: info@derycode.com
- WhatsApp: +256 772 002 326

## License

MIT — see [LICENSE](LICENSE) file.

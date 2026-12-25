import { Platform } from 'react-native';
import { Book, BOOKS, MoodKey, Motif, StoryPage } from './stories';

/* ====================================================================== */
/*  Online library — Project Gutenberg                                      */
/*                                                                          */
/*  Catalog + book details come from Gutenberg's OPDS feeds, which allow    */
/*  direct browser access (Access-Control-Allow-Origin: *). Book texts live */
/*  on gutenberg.org without CORS, so on the web preview they are relayed   */
/*  through a public CORS relay; on a phone the app downloads them directly.*/
/* ====================================================================== */

export type GenreChip = {
  key: string;
  label: string;
  query: string;
  moods: MoodKey[];
  cover: { from: string; via: string; to: string; accent: string; motif: Motif };
};

export const GENRE_CHIPS: GenreChip[] = [
  { key: 'popular', label: 'Popular', query: '', moods: ['warm', 'mystery', 'joy', 'storm', 'vintage'], cover: { from: '#FFD08A', via: '#C2521C', to: '#3B0E16', accent: '#FFE9C4', motif: 'lantern' } },
  { key: 'romance', label: 'Romance', query: 'love', moods: ['warm', 'sad', 'joy', 'warm', 'storm'], cover: { from: '#FFC6A0', via: '#E8673E', to: '#5C1424', accent: '#FFE6D6', motif: 'storm' } },
  { key: 'mystery', label: 'Mystery', query: 'mystery', moods: ['mystery', 'storm', 'sad', 'mystery', 'vintage'], cover: { from: '#7E8CFF', via: '#2B2C79', to: '#080A24', accent: '#D5D9FF', motif: 'archive' } },
  { key: 'horror', label: 'Horror', query: 'horror', moods: ['mystery', 'storm', 'mystery', 'sad', 'vintage'], cover: { from: '#8A6BE8', via: '#3A1650', to: '#0B0414', accent: '#E0CEFF', motif: 'archive' } },
  { key: 'ghost', label: 'Ghost stories', query: 'ghost', moods: ['mystery', 'sad', 'vintage', 'storm'], cover: { from: '#9DB4E8', via: '#3C4A7A', to: '#0A0E1E', accent: '#E3ECFF', motif: 'archive' } },
  { key: 'adventure', label: 'Adventure', query: 'adventure', moods: ['joy', 'storm', 'warm', 'mystery', 'vintage'], cover: { from: '#8FF0C4', via: '#16876B', to: '#062B2E', accent: '#DCFFF0', motif: 'compass' } },
  { key: 'scifi', label: 'Sci-Fi', query: 'science fiction', moods: ['mystery', 'joy', 'storm', 'mystery', 'warm'], cover: { from: '#7BE0FF', via: '#2A3C9E', to: '#070B26', accent: '#D6F4FF', motif: 'compass' } },
  { key: 'fantasy', label: 'Fantasy', query: 'fantasy', moods: ['warm', 'mystery', 'joy', 'storm', 'vintage'], cover: { from: '#FFD58F', via: '#7A3BD6', to: '#150A33', accent: '#FFE9C4', motif: 'lantern' } },
  { key: 'fairy', label: 'Fairy tales', query: 'fairy tales', moods: ['joy', 'warm', 'mystery', 'vintage'], cover: { from: '#FFE08A', via: '#E0703C', to: '#3A1030', accent: '#FFF1C9', motif: 'lantern' } },
  { key: 'poetry', label: 'Poetry', query: 'poetry', moods: ['sad', 'warm', 'vintage', 'joy'], cover: { from: '#E7B8FF', via: '#6B3BB8', to: '#1B0B33', accent: '#F5E3FF', motif: 'storm' } },
  { key: 'philosophy', label: 'Philosophy', query: 'philosophy', moods: ['vintage', 'sad', 'mystery', 'warm'], cover: { from: '#E8D6A8', via: '#8A6A2E', to: '#241608', accent: '#F8EDD3', motif: 'compass' } },
];

export const chipOf = (key: string): GenreChip => GENRE_CHIPS.find((c) => c.key === key) ?? GENRE_CHIPS[0];

/** How many different online books the free plan can open. */
export const FREE_ONLINE_BOOKS = 3;

export type OnlineResult = { gid: string; title: string; author: string };

export type BookDetail = {
  gid: string;
  title: string;
  author: string;
  genreKey: string;
  synopsis: string;
  coverUrl: string;
};

/** Persisted metadata for an online book (the text itself is re-downloaded when reopened). */
export type OnlineMeta = {
  gid: string;
  bookKey: string;
  title: string;
  author: string;
  genreKey: string;
  genreLabel: string;
  synopsis: string;
  coverUrl: string;
  words: number;
  minutes: number;
  chapters: number;
  sceneTitles: string[];
  wallpaperMoods: MoodKey[];
  downloadedAt: number;
};

const REGISTRY = new Map<string, Book>();

export const onlineBookKey = (gid: string) => `pg:${gid}`;
export const gidOf = (bookKey: string) => (bookKey.startsWith('pg:') ? bookKey.slice(3) : null);
export const isOnlineId = (id: string | null | undefined) => Boolean(id && id.startsWith('pg:'));

/** Book lookup across the local stories and every known online book (cached or remembered). */
export function findBook(id: string | null | undefined): Book | undefined {
  if (!id) return undefined;
  return BOOKS.find((b) => b.id === id) ?? REGISTRY.get(id);
}

/** Register a remembered online book so covers, progress and the library keep working between sessions. */
export function rehydrateOnline(meta: OnlineMeta) {
  if (!REGISTRY.has(meta.bookKey)) REGISTRY.set(meta.bookKey, buildBookFromMeta(meta, []));
}

export function bookFromMeta(meta: OnlineMeta): Book {
  return REGISTRY.get(meta.bookKey) ?? buildBookFromMeta(meta, []);
}

function buildBookFromMeta(meta: OnlineMeta, pages: StoryPage[]): Book {
  const chip = chipOf(meta.genreKey);
  return {
    id: meta.bookKey,
    title: meta.title,
    author: meta.author,
    genre: meta.genreLabel,
    tagline: '',
    synopsis: meta.synopsis,
    minutes: meta.minutes,
    rating: 0,
    listeners: '',
    cover: { ...chip.cover, image: meta.coverUrl || undefined },
    pages,
    characters: [],
    places: [],
    wallpaperMoods: meta.wallpaperMoods.length ? meta.wallpaperMoods : chip.moods.slice(0, 4),
    source: 'gutenberg',
  };
}

/* ------------------------------ fetching ------------------------------ */

const TIMEOUT = 22000;

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, tries = 2, ms = TIMEOUT): Promise<string> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetchWithTimeout(url, ms);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text.length < 200) throw new Error('Empty response');
      return text;
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('Network request failed');
}

const decodeEntities = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const cleanXml = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/* ------------------------------- catalog ------------------------------- */

const OPDS = 'https://www.gutenberg.org/ebooks/search.opds/';

/** Search the Gutenberg catalog (sorted by downloads). `query: ''` returns the most popular books. */
export async function searchOnline(query: string, startIndex: number, genreKey: string): Promise<{ results: OnlineResult[]; hasMore: boolean; genreKey: string }> {
  const url = `${OPDS}?query=${encodeURIComponent(query)}&sort_order=downloads${startIndex > 0 ? `&start_index=${startIndex}` : ''}`;
  const xml = await fetchText(url, 2);
  const seen = new Set<string>();
  const results: OnlineResult[] = [];
  for (const entry of xml.split('<entry>').slice(1)) {
    const idMatch = /<id>https?:\/\/www\.gutenberg\.org\/ebooks\/(\d+)\.opds<\/id>/.exec(entry);
    if (!idMatch) continue; // "Authors" / "Subjects" / "Bookshelves" pseudo-entries
    const gid = idMatch[1];
    if (seen.has(gid)) continue;
    seen.add(gid);
    const title = cleanXml(/<title>([\s\S]*?)<\/title>/.exec(entry)?.[1] ?? 'Untitled');
    const author = cleanXml(/<content[^>]*>([\s\S]*?)<\/content>/.exec(entry)?.[1] ?? '');
    results.push({ gid, title, author });
  }
  return { results, hasMore: results.length >= 10, genreKey };
}

/** Fetch title, author, summary and cover for one Gutenberg book. */
export async function fetchDetail(r: OnlineResult, genreKey: string): Promise<BookDetail> {
  const xml = await fetchText(`https://www.gutenberg.org/ebooks/${r.gid}.opds`, 2);
  const beforeEntry = xml.split('<entry>')[0] ?? xml;
  const feedTitle = cleanXml(/<title>([\s\S]*?)<\/title>/.exec(beforeEntry)?.[1] ?? '');
  let title = r.title;
  let author = r.author;
  const by = feedTitle.lastIndexOf(' by ');
  if (by > 1) {
    title = feedTitle.slice(0, by).trim();
    author = feedTitle.slice(by + 4).trim();
  } else if (feedTitle) {
    title = feedTitle;
  }
  const entry = xml.split('<entry>')[1] ?? '';
  const content = /<content type="xhtml">([\s\S]*?)<\/content>/.exec(entry)?.[1] ?? '';
  const flat = decodeEntities(
    content
      .replace(/<\/(p|div|li|h\d)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
  let synopsis = '';
  const sm = /Summary:\s*([\s\S]*?)(?=\n(?:Note|Credits|Subject|Contents|Language|EBook|Title|Alternate Title|Author|Summary|Release Date|Copyright):|$)/.exec(flat);
  if (sm) {
    synopsis = sm[1].replace(/\s+/g, ' ').trim();
    if (synopsis.length > 520) {
      const cut = synopsis.slice(0, 520);
      synopsis = cut.slice(0, Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! ')) + 1) || `${cut.trim()}…`;
    }
  }
  return { gid: r.gid, title, author, genreKey, synopsis, coverUrl: `https://www.gutenberg.org/cache/epub/${r.gid}/pg${r.gid}.cover.medium.jpg` };
}

/* --------------------------- text + parsing --------------------------- */

const txtUrl = (gid: string) => `https://www.gutenberg.org/cache/epub/${gid}/pg${gid}.txt`;

async function fetchBookText(gid: string, onStep?: (step: string) => void): Promise<string> {
  const url = txtUrl(gid);
  if (Platform.OS === 'web') {
    let firstErr: unknown;
    try {
      onStep?.('Downloading the story text…');
      const text = await fetchText(`https://proxy.corsfix.com/?${url}`, 1, 32000);
      if (/The Project Gutenberg eBook/i.test(text) || text.length > 8000) return text;
      throw new Error('Unexpected relay response');
    } catch (e) {
      firstErr = e;
    }
    try {
      onStep?.('Trying a second route to the text…');
      const text = await fetchText(`https://r.jina.ai/${url}`, 1, 32000);
      if (text.length > 4000) return text;
      throw new Error('Unexpected relay response');
    } catch {
      throw firstErr instanceof Error ? firstErr : new Error('Could not download the book text');
    }
  }
  return fetchText(url, 2, 30000);
}

const MINOR = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'as', 'into', 'upon', 'over', 'than']);

/** Turn an ALL-CAPS heading into a readable title; leave normal headings alone. */
function smartHeading(raw: string): string {
  const s = raw.replace(/\s+/g, ' ').trim();
  const letters = s.replace(/[^A-Za-z]/g, '');
  if (!letters || letters !== letters.toUpperCase()) return s;
  const words = s.toLowerCase().split(' ');
  return words
    .map((w, i) => (i > 0 && MINOR.has(w.replace(/[^a-z]/g, '')) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .slice(0, 60);
}

const HEADING_WORDS = /^(chapter|part|book|letter|act|section|volume|scene|stave|adventure)\b/i;

function isHeading(block: string): boolean {
  const b = block.trim();
  if (!b || b.length > 74) return false;
  if (!/[A-Za-z]/.test(b)) return false;
  if (HEADING_WORDS.test(b) && !/[.!?]$/.test(b)) return true;
  if (/^[IVXLCDM]+\.?(\s+[A-Z][A-Z\s,'’&.-]{2,})?$/.test(b) && b.length <= 70) return true;
  if (/^[IVXLCDM]+\.\s+\S/.test(b) && b.length <= 74 && !/[.!?]$/.test(b)) return true;
  return false;
}

const wordCountOf = (paras: string[]) => paras.reduce((n, p) => n + p.split(/\s+/).filter(Boolean).length, 0);

function chunkProse(text: string): string[] {
  const sents = text.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g) ?? [text];
  const out: string[] = [];
  let buf = '';
  for (const s of sents) {
    if (buf && (buf + s).length > 340) {
      out.push(buf.trim());
      buf = '';
    }
    buf += s;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

/** Strip Gutenberg boilerplate and split the text into chapters → scenes of paragraphs. */
export function parseGutenbergText(raw: string): { scenes: { title: string; paras: string[] }[]; words: number } {
  let t = raw.replace(/\r\n?/g, '\n');

  // r.jina.ai wraps plain text in a small reader header and collapses newlines.
  let collapsed = false;
  if (t.startsWith('Title:') && t.includes('Markdown Content:')) {
    t = t.slice(t.indexOf('Markdown Content:') + 'Markdown Content:'.length).replace(/^\s+/, '');
    collapsed = !t.includes('\n');
  }

  const startRe = /\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i;
  const endRe = /\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i;
  const sm = startRe.exec(t);
  if (sm) t = t.slice(sm.index + sm[0].length);
  const em = endRe.exec(t);
  if (em) t = t.slice(0, em.index);
  t = t.trim();
  if (!t) throw new Error('The book text came back empty');

  let blocks: string[] = [];
  if (collapsed) {
    // Paragraph breaks were lost in transit: restore chapter breaks + readable paragraphs from sentences.
    t = t
      .replace(/\s+(?=(?:CHAPTER|Chapter)\s+(?:[IVXLCDM]+|\d+)\b)/g, '\n\n')
      .replace(/\s+(?=(?:PART|Part)\s+(?:[IVXLCDM]+|\d+)\b)/g, '\n\n');
    for (const b of t.split(/\n\s*\n/)) {
      const s = b.replace(/\s+/g, ' ').trim();
      if (!s) continue;
      if (isHeading(s)) blocks.push(s);
      else blocks.push(...chunkProse(s));
    }
  } else {
    for (const rawBlock of t.split(/\n\s*\n/)) {
      const lines = rawBlock.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) continue;
      // Short-lined stanzas (verse) keep their line breaks; prose is re-flowed into one line.
      if (lines.length >= 3 && lines.every((l) => l.length < 44)) {
        for (const l of lines) blocks.push(l);
      } else {
        blocks.push(lines.join(' ').replace(/\s+/g, ' '));
      }
    }
  }
  blocks = blocks.filter((b) => b.length > 0 && !/^\[Illustration[^\]]*\]$/i.test(b));
  // Plain-text Gutenberg marks italics with _underscores_. They are not words, so unwrap them for the page.
  blocks = blocks.map((b) => b.replace(/(^|[^A-Za-z0-9_])_([^_\n]{1,70}?)_(?=$|[^A-Za-z0-9_])/g, '$1$2'));
  if (!blocks.length) throw new Error('The book text came back empty');

  const rawScenes: { title: string; paras: string[] }[] = [];
  let title = 'Opening';
  let bucket: string[] = [];
  let sawHeading = false;
  for (const b of blocks) {
    if (isHeading(b)) {
      if (bucket.length) rawScenes.push({ title, paras: bucket });
      bucket = [];
      title = smartHeading(b);
      sawHeading = true;
    } else {
      bucket.push(b);
    }
  }
  if (bucket.length) rawScenes.push({ title, paras: bucket });

  let scenes = rawScenes;
  if (sawHeading) {
    // Drop a short front-matter bucket (title page, contents list) that sits before the first chapter.
    const first = scenes[0];
    if (scenes.length > 1 && first.title === 'Opening') {
      const looksLikeContents = first.paras.slice(0, 4).some((p) => /^(contents|table of contents)\.?$/i.test(p));
      const listy = first.paras.filter((p) => (p.match(/\s{2,}|\s--\s|\.\s•\s/g) || []).length > 0).length >= 3;
      if (wordCountOf(first.paras) < 140 || looksLikeContents || listy) scenes = scenes.slice(1);
    }
  } else {
    // No chapter headings at all: cut the book into parts of roughly 1,400 words.
    scenes = [];
    let part: string[] = [];
    let count = 0;
    for (const b of blocks) {
      const w = b.split(/\s+/).length;
      if (part.length && count + w > 1400) {
        scenes.push({ title: `Part ${scenes.length + 1}`, paras: part });
        part = [];
        count = 0;
      }
      part.push(b);
      count += w;
    }
    if (part.length) scenes.push({ title: `Part ${scenes.length + 1}`, paras: part });
  }

  // Guard against runaway chapter counts (some collected works have hundreds of tiny "chapters").
  if (scenes.length > 90) {
    const merged: { title: string; paras: string[] }[] = [];
    for (let i = 0; i < scenes.length; i += 2) {
      const a = scenes[i];
      const b = scenes[i + 1];
      merged.push({ title: a.title, paras: b ? [...a.paras, ...b.paras] : a.paras });
    }
    scenes = merged;
  }

  const cleaned = scenes
    .map((s) => ({ title: s.title, paras: s.paras.filter((p) => p.trim().length > 0) }))
    .filter((s) => s.paras.length > 0);
  if (!cleaned.length) throw new Error('The book text came back empty');
  return { scenes: cleaned, words: wordCountOf(blocks) };
}

/* ------------------------------ download ------------------------------ */

/** Download a Gutenberg book, paginate-ready chapters and all, and cache it in memory for this session. */
export async function downloadBook(detail: BookDetail, onStep?: (step: string) => void): Promise<{ book: Book; meta: OnlineMeta }> {
  const raw = await fetchBookText(detail.gid, onStep);
  onStep?.('Setting the pages…');
  const { scenes, words } = parseGutenbergText(raw);
  const chip = chipOf(detail.genreKey);
  const pages: StoryPage[] = scenes.map((s, i) => ({ title: s.title, mood: chip.moods[i % chip.moods.length], paras: s.paras }));
  const bookKey = onlineBookKey(detail.gid);
  const meta: OnlineMeta = {
    gid: detail.gid,
    bookKey,
    title: detail.title,
    author: detail.author || 'Unknown',
    genreKey: chip.key,
    genreLabel: chip.label,
    synopsis: detail.synopsis || `A free classic from the Project Gutenberg library${detail.author ? `, by ${detail.author}` : ''}.`,
    coverUrl: detail.coverUrl,
    words,
    minutes: Math.max(1, Math.round(words / 180)),
    chapters: pages.length,
    sceneTitles: pages.map((p) => p.title ?? ''),
    wallpaperMoods: Array.from(new Set(pages.map((p) => p.mood))),
    downloadedAt: Date.now(),
  };
  const book = buildBookFromMeta(meta, pages);
  REGISTRY.set(bookKey, book);
  return { book, meta };
}

/** Load an online book that this session hasn't downloaded yet (used when reopening a remembered book). */
export async function loadRememberedOnline(meta: OnlineMeta, onStep?: (step: string) => void): Promise<Book> {
  const cached = REGISTRY.get(meta.bookKey);
  if (cached && cached.pages.length > 0) return cached;
  const { book } = await downloadBook({ gid: meta.gid, title: meta.title, author: meta.author, genreKey: meta.genreKey, synopsis: meta.synopsis, coverUrl: meta.coverUrl }, onStep);
  return book;
}

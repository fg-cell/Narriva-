import { Book } from '../data/stories';

/* ====================================================================== */
/*  Flowing-text pagination                                                 */
/*                                                                          */
/*  A book is laid out like a printed novel: paragraphs flow one after the  */
/*  other and break across pages at the exact line where the page fills up. */
/*  Page breaks never land inside a word, and a paragraph that has to be    */
/*  split leaves at least a couple of lines on each side.                   */
/* ====================================================================== */

export type PageBlock = {
  /** Scene (chapter) index inside the book. */
  scene: number;
  /** Global index of this block's first word in the flattened book. */
  startWord: number;
  words: string[];
  /** The block opens a scene at its very beginning → render a drop cap. */
  dropCap: boolean;
  /** The block begins a paragraph → render a first-line indent. */
  indent: boolean;
};

export type Page = {
  /** Scene shown on this page (every page belongs to exactly one scene). */
  scene: number;
  /** Chapter / scene title for the running header. */
  chapter: string;
  startWord: number;
  endWord: number;
  blocks: PageBlock[];
  /** True when this is the first page of its scene. */
  startsScene: boolean;
};

export type FlatPara = {
  scene: number;
  text: string;
  words: string[];
  start: number;
  startsScene: boolean;
  chapter: string;
};

export type FlatBook = { words: string[]; paras: FlatPara[] };

export type PageBox = { width: number; height: number };

/** Page geometry used before the real text area has been measured. */
export const FALLBACK_BOX: PageBox = { width: 318, height: 500 };

const flatCache = new WeakMap<Book, FlatBook>();

/** Flatten a book into one word stream + paragraph records (cached per book object). */
export function flattenBook(book: Book): FlatBook {
  const hit = flatCache.get(book);
  if (hit) return hit;
  const words: string[] = [];
  const paras: FlatPara[] = [];
  book.pages.forEach((scene, si) => {
    const chapter = scene.title ?? `Chapter ${si + 1}`;
    scene.paras.forEach((raw, pi) => {
      const ws = raw.trim().split(/\s+/).filter(Boolean);
      if (!ws.length) return;
      paras.push({ scene: si, text: ws.join(' '), words: ws, start: words.length, startsScene: pi === 0, chapter });
      for (let k = 0; k < ws.length; k++) words.push(ws[k]);
    });
  });
  const flat = { words, paras };
  flatCache.set(book, flat);
  return flat;
}

/** Index of the page that contains a global word. */
export function pageOfWord(pages: Page[], word: number): number {
  if (!pages.length) return 0;
  let lo = 0;
  let hi = pages.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pages[mid].startWord <= word) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** First page of a scene, or the page holding a word. */
export function findPage(pages: Page[], flat: FlatBook, at?: { word?: number; scene?: number }): number {
  if (!pages.length) return 0;
  if (at?.scene != null) {
    const para = flat.paras.find((p) => p.startsScene && p.scene === at.scene);
    if (para) return pageOfWord(pages, para.start);
  }
  if (at?.word != null) return pageOfWord(pages, Math.max(0, Math.min(flat.words.length - 1, at.word)));
  return 0;
}

const MIN_LINE_FILL = 0.86;

export function paginate(book: Book, fontSize: number, box: PageBox): Page[] {
  const flat = flattenBook(book);
  const font = Math.max(14, Math.min(29, fontSize));
  const width = Math.max(160, box.width);
  const height = Math.max(200, box.height);

  const lineH = Math.round(font * 1.62);
  // Lora averages ≈0.46em per character (measured); 0.5em keeps the estimate safely conservative.
  const charsPerLine = Math.max(16, Math.floor(width / (font * 0.5)));
  const lines = Math.max(4, Math.floor((height - 4) / lineH));
  // 0.93 leaves roughly one full line in hand so justified lines never spill off the bottom.
  const capacity = Math.floor(charsPerLine * lines * 0.93);
  // First paragraph on a page sits flush under the running header (flush() resets `used`).
  // Paragraph gap is rendered as marginTop = round(0.36 × line height).
  const gapCost = Math.round(charsPerLine * 0.36);
  // First-line indent is rendered as paddingLeft ≈ 1.6em ≈ 3.5 chars.
  const indentCost = 4;
  // Drop cap: 2.3em glyph with 2.05em line height ≈ 0.9 extra line on the opening line.
  const capLineCost = Math.round(charsPerLine * 0.9);
  const minSplitWords = Math.max(7, Math.round(charsPerLine * 2 * MIN_LINE_FILL));

  const pages: Page[] = [];
  type Work = PageBlock & { paraIdx: number };
  let cur: Work[] = [];
  let used = 0;

  const flush = () => {
    if (!cur.length) return;
    const first = cur[0];
    pages.push({
      scene: first.scene,
      chapter: flat.paras[first.paraIdx]?.chapter ?? '',
      startWord: first.startWord,
      endWord: cur[cur.length - 1].startWord + cur[cur.length - 1].words.length,
      blocks: cur.map(({ paraIdx: _pi, ...b }) => b),
      startsScene: first.dropCap,
    });
    cur = [];
    used = 0;
  };

  for (let pi = 0; pi < flat.paras.length; pi++) {
    const p = flat.paras[pi];
    // Every chapter opens on a fresh page, like a printed book.
    if (p.startsScene && cur.length > 0) flush();

    const ws = p.words;
    const n = ws.length;
    // pref[k] = characters in ws[0..k) including inner single spaces.
    const pref = new Array<number>(n + 1);
    pref[0] = 0;
    for (let k = 0; k < n; k++) pref[k + 1] = pref[k] + ws[k].length + (k > 0 ? 1 : 0);
    const charsFrom = (a: number, b: number) => pref[b] - pref[a] - (a > 0 ? 1 : 0);

    let idx = 0;
    let firstChunk = true;

    while (idx < n) {
      const isFirstOnPage = cur.length === 0;
      const dropCap = isFirstOnPage && firstChunk && p.startsScene;
      const indent = !isFirstOnPage && firstChunk && !p.startsScene;
      let extra = 0;
      if (dropCap) extra += capLineCost;
      else if (indent) extra += indentCost;
      if (!isFirstOnPage) extra += gapCost;

      const available = capacity - used - extra;
      const restChars = charsFrom(idx, n);

      if (restChars <= available) {
        // The whole remainder of the paragraph fits on this page.
        cur.push({ scene: p.scene, startWord: p.start + idx, words: ws.slice(idx), dropCap, indent, paraIdx: pi });
        used += extra + restChars;
        break;
      }

      // Find the largest word boundary that fits in the remaining space.
      let lo = idx;
      let hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (charsFrom(idx, mid) <= available) lo = mid;
        else hi = mid - 1;
      }
      let end = charsFrom(idx, lo) <= available ? lo : idx; // words idx..end-1 fit (end exclusive)
      let count = end - idx;

      if (!isFirstOnPage && count < minSplitWords) {
        // Too little room for a graceful split — start a fresh page and retry the paragraph there.
        flush();
        continue;
      }
      if (isFirstOnPage && count < 1) {
        // Even the first word overflows a strangely small page: place a line's worth to guarantee progress.
        count = Math.max(1, Math.min(n - idx, Math.round(charsPerLine * 1.1)));
        end = idx + count;
      }

      cur.push({ scene: p.scene, startWord: p.start + idx, words: ws.slice(idx, end), dropCap, indent, paraIdx: pi });
      idx = end;
      firstChunk = false;
      // The page is now full; the rest of the paragraph continues on the next page.
      flush();
    }
  }
  flush();
  return pages;
}

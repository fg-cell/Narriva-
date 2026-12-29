import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { checkEntitlement, demoPlansAllowed } from '../utils/paystack';
import { Book, BOOKS, MOODS, MoodKey, bookById } from '../data/stories';
import { FREE_ONLINE_BOOKS, OnlineMeta, bookFromMeta, findBook, onlineBookKey, rehydrateOnline } from '../data/online';

export type NarratorStyle = 'Storyteller' | 'Dramatic' | 'Calm';

/**
 * auto   — you tap Listen once, then the narrator keeps going page after page.
 * manual — the narrator only reads the page you ask for, then waits for you.
 * Either way, opening or switching books never starts narration by itself.
 */
export type NarrationMode = 'auto' | 'manual';

export type Settings = {
  atmosphere: boolean;
  autoTurn: boolean;
  highlight: boolean;
  rate: number;
  fontSize: number;
  style: NarratorStyle;
  voice: boolean;
  narrationMode: NarrationMode;
  /** Device voice identifier; null = Narriva picks the best voice for the chosen style. */
  voiceId: string | null;
};

/** Where a reader stopped inside a book — stored as a global word index so it survives text-size re-pagination. */
export type ProgressEntry = {
  word: number;
  total: number;
  pages: number;
  page: number;
  mood: MoodKey;
  updatedAt: number;
  finished: boolean;
};

export type Stats = {
  seconds: number;
  pagesTurned: number;
  chaptersFinished: number;
  moods: MoodKey[];
  days: string[];
  /** Seconds listened per calendar day, keyed by yyyy-mm-dd. */
  daily: Record<string, number>;
  goalMinutes: number;
};

export type Profile = {
  name: string;
  genre: string;
  avatar: string;
  tint: string;
  joinedAt: number;
};

export type PlusState = {
  status: 'free' | 'trial' | 'plus';
  plan?: 'monthly' | 'yearly';
  trialStart?: number;
  since?: number;
  /** How the plan was switched on: a real Paystack payment, or the local demo. */
  provider?: 'paystack' | 'demo';
  /** Paystack transaction reference, kept on this device as a simple receipt. */
  reference?: string;
  /** Entitlement signed by the payment worker; re-checked with the worker on every launch. */
  token?: string;
  /** When the paid period ends (ms since epoch), as signed by the worker. */
  expiresAt?: number;
  /** The free trial can be used once per install, even after cancelling. */
  trialUsed?: boolean;
};

export const TRIAL_DAYS = 7;

export type SubscribeMeta = { provider?: 'paystack' | 'demo'; reference?: string; token?: string; expiresAt?: number };

export type Persisted = {
  settings: Settings;
  progress: Record<string, ProgressEntry>;
  stats: Stats;
  lastBookId: string | null;
  profile: Profile | null;
  plus: PlusState;
  /** Online library books the reader has opened, keyed by `pg:<gid>` (metadata only — text is fetched again on open). */
  online: Record<string, OnlineMeta>;
};

const STORAGE_KEY = 'narriva.state.v1';

export const DEFAULT_STATE: Persisted = {
  // 15px is the default page size: every written-for-Narriva chapter fits on one page at 5–6 paragraphs.
  settings: { atmosphere: true, autoTurn: true, highlight: true, rate: 1, fontSize: 15, style: 'Storyteller', voice: true, narrationMode: 'auto', voiceId: null },
  progress: {},
  stats: { seconds: 0, pagesTurned: 0, chaptersFinished: 0, moods: [], days: [], daily: {}, goalMinutes: 15 },
  lastBookId: null,
  profile: null,
  plus: { status: 'free' },
  online: {},
};

const MOOD_KEYS: readonly MoodKey[] = ['warm', 'mystery', 'joy', 'sad', 'storm', 'vintage'];
const isMood = (v: unknown): v is MoodKey => typeof v === 'string' && (MOOD_KEYS as readonly string[]).includes(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const asObj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/**
 * Rebuild a trustworthy state from whatever was saved. A partial write, an older build's save or a
 * hand-edited entry must never crash the app or slip impossible values (NaN text size, unknown moods,
 * half-written online books) into the screens — each field is validated on its own and falls back to
 * its default, so one bad value only resets that value.
 */
function sanitizePersisted(raw: unknown): Persisted {
  const d = DEFAULT_STATE;
  const src = asObj(raw);

  const s = asObj(src.settings);
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  const settings: Settings = {
    atmosphere: bool(s.atmosphere, d.settings.atmosphere),
    autoTurn: bool(s.autoTurn, d.settings.autoTurn),
    highlight: bool(s.highlight, d.settings.highlight),
    rate: isNum(s.rate) ? clampNum(s.rate, 0.6, 1.6) : d.settings.rate,
    fontSize: isNum(s.fontSize) ? clampNum(Math.round(s.fontSize), 14, 28) : d.settings.fontSize,
    style: s.style === 'Dramatic' || s.style === 'Calm' || s.style === 'Storyteller' ? s.style : d.settings.style,
    voice: bool(s.voice, d.settings.voice),
    narrationMode: s.narrationMode === 'manual' || s.narrationMode === 'auto' ? s.narrationMode : d.settings.narrationMode,
    voiceId: typeof s.voiceId === 'string' && s.voiceId ? s.voiceId : null,
  };

  // Progress: only entries with usable numbers survive (old page-based entries without `word` are dropped).
  const progress: Record<string, ProgressEntry> = {};
  Object.entries(asObj(src.progress)).forEach(([id, v]) => {
    const e = asObj(v);
    if (!isNum(e.word) || !isNum(e.total) || e.total <= 0) return;
    progress[id] = {
      word: clampNum(e.word, 0, e.total),
      total: e.total,
      pages: isNum(e.pages) && e.pages > 0 ? Math.round(e.pages) : 0,
      page: isNum(e.page) && e.page >= 0 ? Math.round(e.page) : 0,
      mood: isMood(e.mood) ? e.mood : 'warm',
      updatedAt: isNum(e.updatedAt) ? e.updatedAt : 0,
      finished: e.finished === true,
    };
  });

  const st = asObj(src.stats);
  const daily: Record<string, number> = {};
  Object.entries(asObj(st.daily)).forEach(([k, v]) => {
    if (isNum(v) && v > 0) daily[k] = Math.round(v);
  });
  const stats: Stats = {
    seconds: isNum(st.seconds) && st.seconds > 0 ? Math.round(st.seconds) : 0,
    pagesTurned: isNum(st.pagesTurned) && st.pagesTurned > 0 ? Math.round(st.pagesTurned) : 0,
    chaptersFinished: isNum(st.chaptersFinished) && st.chaptersFinished > 0 ? Math.round(st.chaptersFinished) : 0,
    moods: Array.isArray(st.moods) ? st.moods.filter(isMood) : [],
    days: Array.isArray(st.days) ? st.days.filter((x): x is string => typeof x === 'string') : [],
    daily,
    goalMinutes: isNum(st.goalMinutes) ? clampNum(Math.round(st.goalMinutes), 5, 120) : d.stats.goalMinutes,
  };

  const pr = asObj(src.profile);
  const profile: Profile | null =
    typeof pr.name === 'string' && pr.name.trim()
      ? {
          name: pr.name,
          genre: typeof pr.genre === 'string' && pr.genre ? pr.genre : 'Fantasy',
          avatar: typeof pr.avatar === 'string' && pr.avatar ? pr.avatar : '🦉',
          tint: typeof pr.tint === 'string' && pr.tint ? pr.tint : '#FFC97A',
          joinedAt: isNum(pr.joinedAt) ? pr.joinedAt : Date.now(),
        }
      : null;

  const p = asObj(src.plus);
  const trialUsed = p.trialUsed === true || p.status === 'trial' || p.status === 'plus';
  let plus: PlusState = { status: 'free', ...(trialUsed ? { trialUsed: true } : {}) };
  if (p.status === 'plus') {
    const provider = p.provider === 'paystack' ? 'paystack' : 'demo';
    const token = typeof p.token === 'string' && p.token ? p.token : undefined;
    const expiresAt = isNum(p.expiresAt) ? p.expiresAt : 0;
    // A paid plan needs a worker-signed token; a demo plan is only honoured in development builds.
    const valid = provider === 'paystack' ? Boolean(token) && expiresAt > Date.now() : demoPlansAllowed;
    if (valid) {
      plus = {
        status: 'plus',
        plan: p.plan === 'yearly' ? 'yearly' : 'monthly',
        since: isNum(p.since) ? p.since : Date.now(),
        provider,
        reference: typeof p.reference === 'string' ? p.reference : undefined,
        token,
        expiresAt: provider === 'paystack' ? expiresAt : undefined,
        trialUsed: true,
      };
    }
  } else if (p.status === 'trial' && isNum(p.trialStart) && p.trialStart <= Date.now()) {
    plus = { status: 'trial', trialStart: p.trialStart, trialUsed: true };
  }

  // Online shelf: half-written entries are dropped instead of crashing the library or reader later.
  const online: Record<string, OnlineMeta> = {};
  Object.values(asObj(src.online)).forEach((v) => {
    const m = asObj(v);
    if (typeof m.gid !== 'string' || !m.gid || m.bookKey !== `pg:${m.gid}`) return;
    online[m.bookKey] = {
      gid: m.gid,
      bookKey: m.bookKey,
      title: typeof m.title === 'string' && m.title ? m.title : 'Untitled classic',
      author: typeof m.author === 'string' ? m.author : 'Unknown',
      genreKey: typeof m.genreKey === 'string' ? m.genreKey : 'popular',
      genreLabel: typeof m.genreLabel === 'string' && m.genreLabel ? m.genreLabel : 'Classic',
      synopsis: typeof m.synopsis === 'string' ? m.synopsis : '',
      coverUrl: typeof m.coverUrl === 'string' ? m.coverUrl : '',
      words: isNum(m.words) && m.words > 0 ? Math.round(m.words) : 0,
      minutes: isNum(m.minutes) && m.minutes > 0 ? Math.round(m.minutes) : 1,
      chapters: isNum(m.chapters) && m.chapters > 0 ? Math.round(m.chapters) : 1,
      sceneTitles: Array.isArray(m.sceneTitles) ? m.sceneTitles.filter((t): t is string => typeof t === 'string') : [],
      wallpaperMoods: Array.isArray(m.wallpaperMoods) ? m.wallpaperMoods.filter(isMood) : [],
      downloadedAt: isNum(m.downloadedAt) ? m.downloadedAt : 0,
    };
  });

  return {
    settings,
    progress,
    stats,
    lastBookId: typeof src.lastBookId === 'string' ? src.lastBookId : null,
    profile,
    plus,
    online,
  };
}

export const dayKey = (d: Date = new Date()) => {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

/** Seconds listened today. */
export const todaySeconds = (stats: Stats): number => stats.daily?.[dayKey()] ?? 0;

export function computeStreak(days: string[]): number {
  const set = new Set(days);
  let streak = 0;
  const cursor = new Date();
  // A streak still counts if you haven't read *yet* today but read yesterday.
  if (!set.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (set.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** How much of the Plus plan is currently active. */
function trialDaysLeft(plus: PlusState): number {
  if (plus.status !== 'trial' || !plus.trialStart) return 0;
  const elapsed = Date.now() - plus.trialStart;
  return Math.max(0, Math.ceil(TRIAL_DAYS - elapsed / 86400000));
}

export type ProgressInfo = { word: number; total: number; pages: number; page: number; mood: MoodKey };

export type BookProgress = {
  fraction: number;
  page: number;
  pages: number;
  words: number;
  mood: MoodKey | null;
  finished: boolean;
  started: boolean;
};

type AppContextValue = {
  ready: boolean;
  settings: Settings;
  progress: Record<string, ProgressEntry>;
  stats: Stats;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  recordProgress: (bookId: string, info: ProgressInfo, opts?: { turned?: boolean }) => void;
  finishBook: (bookId: string, info: ProgressInfo) => void;
  addSeconds: (n: number) => void;
  seeMood: (mood: MoodKey) => void;
  setGoal: (minutes: number) => void;
  markBook: (bookId: string) => void;
  currentBook: Book;
  continueBook: Book | null;
  continueWord: number;
  bookProgress: (bookId: string) => BookProgress;
  bookExists: (bookId: string) => boolean;
  // Profile
  profile: Profile | null;
  saveProfile: (p: Omit<Profile, 'joinedAt'>) => void;
  // Plus (simulated locally in this demo build)
  plus: PlusState;
  isPlus: boolean;
  plusLabel: string;
  trialDaysLeft: number;
  startTrial: () => void;
  subscribe: (plan: 'monthly' | 'yearly', meta?: SubscribeMeta) => void;
  cancelPlus: () => void;
  // Online library
  online: Record<string, OnlineMeta>;
  rememberOnline: (meta: OnlineMeta) => void;
  openOnlineCount: number;
  freeOnlineLeft: number;
  canOpenOnline: (gid: string) => boolean;
  bookOf: (id: string | null | undefined) => Book | undefined;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Persisted>(DEFAULT_STATE);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted) return;
        if (raw) {
          try {
            const saved = sanitizePersisted(JSON.parse(raw));
            Object.values(saved.online).forEach((m) => rehydrateOnline(m));
            setState(saved);
          } catch {
            // Corrupt save: fall back to a fresh state.
          }
        }
      })
      .finally(() => {
        if (!mounted) return;
        loaded.current = true;
        setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded.current || !ready) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const setSetting = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setState((s) => ({ ...s, settings: { ...s.settings, [key]: value } }));
  }, []);

  const markBook = useCallback((bookId: string) => {
    setState((s) => ({ ...s, lastBookId: bookId }));
  }, []);

  const recordProgress = useCallback((bookId: string, info: ProgressInfo, opts?: { turned?: boolean }) => {
    setState((s) => {
      const prev = s.progress[bookId];
      // Last page seen wins, so "Continue" always opens where the reader actually stopped.
      const word = Math.max(0, Math.min(info.total, info.word));
      return {
        ...s,
        lastBookId: bookId,
        progress: {
          ...s.progress,
          [bookId]: {
            word,
            total: info.total,
            pages: info.pages,
            page: info.page,
            mood: info.mood,
            updatedAt: Date.now(),
            finished: prev?.finished ?? false,
          },
        },
        stats: {
          ...s.stats,
          pagesTurned: s.stats.pagesTurned + (opts?.turned ? 1 : 0),
          days: s.stats.days.includes(dayKey()) ? s.stats.days : [...s.stats.days, dayKey()],
        },
      };
    });
  }, []);

  const finishBook = useCallback((bookId: string, info: ProgressInfo) => {
    setState((s) => {
      const prev = s.progress[bookId];
      const already = prev?.finished;
      return {
        ...s,
        progress: {
          ...s.progress,
          [bookId]: {
            word: info.total,
            total: info.total,
            pages: info.pages,
            page: Math.max(0, info.pages - 1),
            mood: info.mood,
            updatedAt: Date.now(),
            finished: true,
          },
        },
        stats: {
          ...s.stats,
          chaptersFinished: s.stats.chaptersFinished + (already ? 0 : 1),
          days: s.stats.days.includes(dayKey()) ? s.stats.days : [...s.stats.days, dayKey()],
        },
      };
    });
  }, []);

  const addSeconds = useCallback((n: number) => {
    setState((s) => {
      const today = dayKey();
      const daily = s.stats.daily ?? {};
      return {
        ...s,
        stats: {
          ...s.stats,
          seconds: s.stats.seconds + n,
          days: s.stats.days.includes(today) ? s.stats.days : [...s.stats.days, today],
          daily: { ...daily, [today]: (daily[today] ?? 0) + n },
        },
      };
    });
  }, []);

  const seeMood = useCallback((mood: MoodKey) => {
    setState((s) => (s.stats.moods.includes(mood) ? s : { ...s, stats: { ...s.stats, moods: [...s.stats.moods, mood] } }));
  }, []);

  const setGoal = useCallback((minutes: number) => {
    setState((s) => ({ ...s, stats: { ...s.stats, goalMinutes: Math.max(5, Math.min(120, Math.round(minutes))) } }));
  }, []);

  /* ---------------- profile ---------------- */
  const saveProfile = useCallback((p: Omit<Profile, 'joinedAt'>) => {
    setState((s) => ({ ...s, profile: { ...p, joinedAt: s.profile?.joinedAt ?? Date.now() } }));
  }, []);

  /* ---------------- plus ---------------- */
  const startTrial = useCallback(() => {
    setState((s) => (s.plus.status === 'free' && !s.plus.trialUsed ? { ...s, plus: { status: 'trial', trialStart: Date.now(), trialUsed: true } } : s));
  }, []);
  const subscribe = useCallback((plan: 'monthly' | 'yearly', meta?: SubscribeMeta) => {
    setState((s) => {
      if (meta?.provider === 'paystack') {
        // Paid plans only switch on with a worker-signed entitlement.
        if (!meta.token || !(meta.expiresAt && meta.expiresAt > Date.now())) return s;
        return { ...s, plus: { status: 'plus', plan, since: Date.now(), provider: 'paystack', reference: meta.reference, token: meta.token, expiresAt: meta.expiresAt, trialUsed: true } };
      }
      if (!demoPlansAllowed) return s;
      return { ...s, plus: { status: 'plus', plan, since: Date.now(), provider: 'demo', trialUsed: true } };
    });
  }, []);
  const cancelPlus = useCallback(() => {
    setState((s) => ({ ...s, plus: { status: 'free', trialUsed: true } }));
  }, []);

  // Re-check a paid plan with the payment worker on launch. A definite "no" (refund, dispute,
  // expiry, tampered or copied token) switches back to Free; being offline keeps the plan
  // until its signed expiry date.
  const checkedToken = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const { plus } = state;
    if (plus.status !== 'plus' || plus.provider !== 'paystack' || !plus.token) return;
    if (checkedToken.current === plus.token) return;
    checkedToken.current = plus.token;
    const token = plus.token;
    checkEntitlement(token).then((r) => {
      setState((s) => {
        if (s.plus.token !== token) return s;
        if (r.status === 'inactive') return { ...s, plus: { status: 'free', trialUsed: true } };
        if (r.status === 'active') return { ...s, plus: { ...s.plus, plan: r.plan, expiresAt: r.expiresAt } };
        return s;
      });
    });
  }, [ready, state]);

  /* ---------------- online library ---------------- */
  const rememberOnline = useCallback((meta: OnlineMeta) => {
    setState((s) => (s.online[meta.bookKey] ? s : { ...s, online: { ...s.online, [meta.bookKey]: meta } }));
  }, []);

  const bookOf = useCallback(
    (id: string | null | undefined): Book | undefined => {
      if (!id) return undefined;
      const live = findBook(id);
      if (live) return live;
      const meta = state.online[id];
      return meta ? bookFromMeta(meta) : undefined;
    },
    [state.online],
  );

  const bookExists = useCallback((id: string) => Boolean(findBook(id) ?? state.online[id] ?? BOOKS.find((b) => b.id === id)), [state.online]);

  const bookProgress = useCallback(
    (bookId: string): BookProgress => {
      const entry = state.progress[bookId];
      if (!entry) return { fraction: 0, page: 0, pages: 0, words: 0, mood: null, finished: false, started: false };
      const total = Math.max(1, entry.total);
      const frac = entry.finished ? 1 : Math.max(0.03, Math.min(0.99, entry.word / total));
      return {
        fraction: frac,
        page: entry.page,
        pages: entry.pages,
        words: entry.word,
        mood: entry.mood,
        finished: entry.finished,
        started: true,
      };
    },
    [state.progress],
  );

  const trialLeft = trialDaysLeft(state.plus);
  const paidActive =
    state.plus.status === 'plus' &&
    (state.plus.provider === 'paystack' ? Boolean(state.plus.token) && (state.plus.expiresAt ?? 0) > Date.now() : demoPlansAllowed);
  const isPlus = paidActive || trialLeft > 0;
  const plusLabel = paidActive ? `Plus · ${state.plus.plan === 'yearly' ? 'Yearly' : 'Monthly'}` : trialLeft > 0 ? `Plus trial · ${trialLeft} ${trialLeft === 1 ? 'day' : 'days'} left` : 'Free plan';
  const openOnlineCount = Object.keys(state.online).length;
  const freeOnlineLeft = Math.max(0, FREE_ONLINE_BOOKS - openOnlineCount);
  const canOpenOnline = useCallback(
    (gid: string) => isPlus || Boolean(state.online[onlineBookKey(gid)]) || openOnlineCount < FREE_ONLINE_BOOKS,
    [isPlus, state.online, openOnlineCount],
  );

  const continueBook = useMemo(() => {
    const entries = Object.entries(state.progress).sort((a, b) => b[1].updatedAt - a[1].updatedAt);
    for (const [id] of entries) {
      const live = findBook(id);
      if (live) return live;
      const meta = state.online[id];
      if (meta) return bookFromMeta(meta);
    }
    return null;
  }, [state.progress, state.online]);

  // A finished book starts again from the beginning when continued.
  const continueEntry = continueBook ? state.progress[continueBook.id] : undefined;
  const continueWord = continueEntry && !continueEntry.finished ? continueEntry.word : 0;
  const currentBook = bookOf(state.lastBookId ?? continueBook?.id ?? null) ?? bookById(null);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      settings: state.settings,
      progress: state.progress,
      stats: state.stats,
      setSetting,
      recordProgress,
      finishBook,
      addSeconds,
      seeMood,
      setGoal,
      markBook,
      currentBook,
      continueBook,
      continueWord,
      bookProgress,
      bookExists,
      profile: state.profile,
      saveProfile,
      plus: state.plus,
      isPlus,
      plusLabel,
      trialDaysLeft: trialLeft,
      startTrial,
      subscribe,
      cancelPlus,
      online: state.online,
      rememberOnline,
      openOnlineCount,
      freeOnlineLeft,
      canOpenOnline,
      bookOf,
    }),
    [
      ready, state, setSetting, recordProgress, finishBook, addSeconds, seeMood, setGoal, markBook, currentBook, continueBook, continueWord,
      bookProgress, bookExists, saveProfile, isPlus, plusLabel, trialLeft, startTrial, subscribe, cancelPlus, rememberOnline,
      openOnlineCount, freeOnlineLeft, canOpenOnline, bookOf,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export const moodOf = (key: MoodKey) => MOODS[key];

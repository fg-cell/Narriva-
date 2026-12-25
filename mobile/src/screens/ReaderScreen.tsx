import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Speech from 'expo-speech';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Flame,
  Heart,
  Leaf,
  Menu,
  MessageCircle,
  Moon,
  Orbit,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Sunset,
  Type,
  Waves,
  WifiOff,
  Wind,
  WandSparkles,
  X,
  Zap,
} from 'lucide-react-native';
import { BLURBS, Book, MOODS, Mood, MoodKey, StoryCharacter } from '../data/stories';
import { loadRememberedOnline } from '../data/online';
import { Settings, useApp } from '../state/AppState';
import { colors, fonts } from '../theme';
import { Glass, GradientButton, IconButton, PressableScale } from '../components/ui';
import { FALLBACK_BOX, FlatBook, Page, PageBlock, PageBox, flattenBook, pageOfWord, paginate, findPage } from '../utils/paginate';
import { VoiceOption, loadVoices, pickVoice, voiceCues } from '../utils/voice';
import { bump, select, success, tap } from '../utils/feedback';

const USE_NATIVE = Platform.OS !== 'web';
const MAX_WORD_MS = 5200;

type PanelKey = 'narrator' | 'atmosphere' | 'text' | 'companion' | null;

export type ReaderStart = { word?: number; scene?: number } | null;

const MOOD_ICONS: Record<MoodKey, typeof Sun> = {
  warm: Sunset,
  mystery: Moon,
  joy: Sun,
  sad: CloudRain,
  storm: Zap,
  vintage: Leaf,
};

const CHAR_ICONS: Record<string, typeof Flame> = {
  flame: Flame,
  anchor: Waves,
  'scroll-text': Sparkles,
  library: Bookmark,
  'key-round': Bookmark,
  'hat-glasses': Moon,
  feather: Leaf,
  mail: Heart,
  leaf: Leaf,
  compass: Orbit,
  sailboat: Wind,
  'tent-tree': Sparkles,
};

/** First sentence of a paragraph, without relying on regex lookbehind. */
function firstSentence(text: string): string {
  const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(text.trim());
  return (m ? m[0] : text.trim()).slice(0, 260);
}

/** Word durations used for highlighting: length- and punctuation-aware. */
function buildSchedule(words: string[], settings: Settings): { durations: number[]; total: number } {
  const styleFactor = settings.style === 'Dramatic' ? 0.9 : settings.style === 'Calm' ? 1.18 : 1;
  const rate = Math.max(0.5, Math.min(1.6, settings.rate));
  const base = (236 * styleFactor) / rate;
  const durations = words.map((w) => {
    const clean = w.replace(/[^A-Za-z0-9]/g, '');
    let ms = base + Math.min(260, clean.length * 17);
    if (/[.!?…]["'”’)]?$/.test(w)) ms += 300;
    else if (/[,;:]["'”’)]?$/.test(w)) ms += 130;
    else if (/[—–]$/.test(w)) ms += 90;
    return Math.min(MAX_WORD_MS, ms);
  });
  const total = durations.reduce((a, b) => a + b, 0);
  return { durations, total };
}

/* ====================================================================== */
/*  Atmosphere: crossfading gradient + glow layers                          */
/* ====================================================================== */

function AtmosphereLayer({ mood, opacity }: { mood: Mood; opacity: Animated.Value }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]} pointerEvents="none">
      <LinearGradient colors={mood.bg} locations={[0, 0.55, 1]} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.bloom, { backgroundColor: mood.glow, top: -120, left: -90 }]} />
      <View style={[styles.bloom, { backgroundColor: mood.accent, bottom: -150, right: -110, opacity: 0.24 }]} />
      <LinearGradient colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.mist, { top: '28%' }]} />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.42)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

/* ====================================================================== */
/*  Public reader: resolves the book (local, cached online, or downloaded)  */
/* ====================================================================== */

export type ReaderScreenProps = {
  bookId: string;
  startAt?: ReaderStart;
  onClose: () => void;
  onOpenUniverse: () => void;
  onOpenMenu: () => void;
  /** True while the main menu drawer covers the reader. */
  drawerOpen: boolean;
  /** Incremented by the drawer when the reader should close itself (records progress first). */
  closeTick: number;
};

export default function ReaderScreen({ bookId, startAt, onClose, onOpenUniverse, onOpenMenu, drawerOpen, closeTick }: ReaderScreenProps) {
  const insets = useSafeAreaInsets();
  const { bookOf, online } = useApp();
  const existing = bookOf(bookId);
  const ready = Boolean(existing && existing.pages.length > 0);
  const [loaded, setLoaded] = useState<Book | null>(ready ? existing ?? null : null);
  const [step, setStep] = useState('Opening the story…');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    const live = bookOf(bookId);
    if (live && live.pages.length > 0) {
      setLoaded(live);
      return;
    }
    setLoaded(null);
    const meta = online[bookId];
    if (!meta) {
      setError('This book is not available in this session.');
      return;
    }
    setStep('Opening the story…');
    loadRememberedOnline(meta, (s) => {
      if (alive) setStep(s);
    })
      .then((b) => {
        if (alive) setLoaded(b);
      })
      .catch(() => {
        if (alive) setError('The library text could not be downloaded right now. Check your connection and try again.');
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, attempt]);

  if (loaded) {
    return (
      <ReaderBody
        key={loaded.id}
        book={loaded}
        startAt={startAt ?? null}
        onClose={onClose}
        onOpenUniverse={onOpenUniverse}
        onOpenMenu={onOpenMenu}
        drawerOpen={drawerOpen}
        closeTick={closeTick}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: '#05040C' }]}>
      <LinearGradient colors={['#120C2C', '#070512', '#030209']} style={StyleSheet.absoluteFill} />
      <View style={[styles.loadTop, { paddingTop: insets.top + 10 }]}>
        <IconButton icon={<ChevronLeft size={20} color={colors.ink} strokeWidth={2.4} />} onPress={onClose} size={40} accessibilityLabel="Back to library" />
      </View>
      <View style={styles.loadBox}>
        {error ? (
          <>
            <View style={styles.loadIcon}>
              <WifiOff size={24} color={colors.gold} strokeWidth={2} />
            </View>
            <Text style={styles.loadTitle}>The library is out of reach</Text>
            <Text style={styles.loadText}>{error}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
              <GradientButton label="Try again" size="sm" icon={<RefreshCw size={14} color="#24122B" strokeWidth={2.4} />} onPress={() => setAttempt((a) => a + 1)} />
              <PressableScale onPress={onClose} style={{ borderRadius: 999 }} accessibilityLabel="Back to library">
                <View style={styles.ghostBtn}>
                  <ChevronLeft size={14} color={colors.ink} strokeWidth={2.4} />
                  <Text style={styles.ghostBtnText}>Back</Text>
                </View>
              </PressableScale>
            </View>
          </>
        ) : (
          <>
            <ActivityIndicator color={colors.gold} size="large" />
            <Text style={styles.loadTitle}>Fetching “{online[bookId]?.title ?? 'your book'}”</Text>
            <Text style={styles.loadText}>{step}</Text>
            <Text style={styles.loadNote}>Classics are downloaded from Project Gutenberg the first time you open them in a session. After that, page turns are instant.</Text>
          </>
        )}
      </View>
    </View>
  );
}

/* ====================================================================== */
/*  Reader body — real book pagination                                      */
/* ====================================================================== */

const BACK_BAR = 56;

function ReaderBody({
  book,
  startAt,
  onClose,
  onOpenUniverse,
  onOpenMenu,
  drawerOpen,
  closeTick,
}: {
  book: Book;
  startAt: ReaderStart;
  onClose: () => void;
  onOpenUniverse: () => void;
  onOpenMenu: () => void;
  drawerOpen: boolean;
  closeTick: number;
}) {
  const insets = useSafeAreaInsets();
  const { settings, setSetting, recordProgress, finishBook, addSeconds, seeMood, stats, progress, markBook } = useApp();

  const flat = useMemo(() => flattenBook(book), [book]);
  const [box, setBox] = useState<PageBox>(FALLBACK_BOX);
  const pages = useMemo(() => paginate(book, settings.fontSize, box), [book, settings.fontSize, box]);
  const font = settings.fontSize;
  const lineH = Math.round(font * 1.62);
  const gap = Math.round(lineH * 0.36);

  // Which global word should be visible. The page is derived from it, so re-pagination
  // (text size change, first layout pass) keeps the reader on the same sentence.
  const [anchor, setAnchor] = useState<number>(() => {
    if (startAt && (startAt.word != null || startAt.scene != null)) {
      const p = findPage(pages, flat, startAt);
      return pages[p]?.startWord ?? 0;
    }
    const entry = progress[book.id];
    if (entry && !entry.finished) return pages[pageOfWord(pages, entry.word)]?.startWord ?? 0;
    return 0;
  });

  const safePages = pages.length > 0 ? pages : [];
  const pageIdx = safePages.length ? pageOfWord(safePages, anchor) : 0;
  const page: Page | undefined = safePages[Math.min(safePages.length - 1, pageIdx)];
  const sceneIdx = page?.scene ?? 0;
  const scene = book.pages[sceneIdx] ?? book.pages[0];
  const moodKey: MoodKey = scene?.mood ?? 'warm';
  const mood = MOODS[moodKey];
  const chapterTitle = page?.chapter ?? scene?.title ?? `Chapter ${sceneIdx + 1}`;
  const pageWords = useMemo(() => (page ? flat.words.slice(page.startWord, page.endWord) : []), [flat, page]);

  const [moodA, setMoodA] = useState<Mood>(mood);
  const [moodB, setMoodB] = useState<Mood>(mood);
  const frontRef = useRef<'a' | 'b'>('a');
  const opA = useRef(new Animated.Value(1)).current;
  const opB = useRef(new Animated.Value(0)).current;
  const atmoFade = useRef(new Animated.Value(1)).current;

  const [playing, setPlaying] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [panel, setPanel] = useState<PanelKey>(null);
  const [currentWord, setCurrentWord] = useState(-1);
  const [toast, setToast] = useState<string | null>(null);
  const [recap, setRecap] = useState<string | null>(null);
  const [characterNote, setCharacterNote] = useState<StoryCharacter | null>(null);
  const [chapterDone, setChapterDone] = useState(false);
  const [resume, setResume] = useState<{ word: number; id: number } | null>(null);
  /** Voices installed on this device, best first for the chosen narrator style. */
  const [voices, setVoices] = useState<VoiceOption[]>([]);

  /* ---------------- refs that mirror state for timers/gestures ---------------- */
  const playingRef = useRef(false);
  const panelRef = useRef<PanelKey>(null);
  const voicesRef = useRef<VoiceOption[]>([]);
  voicesRef.current = voices;
  panelRef.current = panel;
  const anchorRef = useRef(anchor);
  const pageRef = useRef<Page | undefined>(page);
  const pageWordsRef = useRef<string[]>(pageWords);
  const pagesRef = useRef<Page[]>(safePages);
  const pageIdxRef = useRef(pageIdx);
  const currentWordRef = useRef(-1);
  const sessionRef = useRef(0);
  const rafTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chromeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const charTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSeconds = useRef(0);
  const startedRef = useRef(false);
  const closeTickRef = useRef(closeTick);
  const drawerWasOpen = useRef(drawerOpen);
  const wasPlayingBeforeMenu = useRef(false);

  playingRef.current = playing;
  anchorRef.current = anchor;
  pageRef.current = page;
  pageWordsRef.current = pageWords;
  pagesRef.current = safePages;
  pageIdxRef.current = pageIdx;

  useEffect(() => {
    setMoodA(mood);
    setMoodB(mood);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const infoFor = useCallback(
    (word: number, pageIndex: number, list: Page[]) => {
      const pg = list[Math.max(0, Math.min(list.length - 1, pageIndex))];
      const sc = book.pages[pg?.scene ?? 0];
      return { word, total: flat.words.length, pages: list.length, page: pageIndex, mood: (sc?.mood ?? 'warm') as MoodKey };
    },
    [book, flat],
  );

  const chromeAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(chromeAnim, { toValue: chrome ? 1 : 0, duration: chrome ? 260 : 600, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }).start();
  }, [chrome, chromeAnim]);

  // List the voices installed on this device (re-ranked when the narrator style changes).
  useEffect(() => {
    let alive = true;
    loadVoices(settings.style).then((list) => {
      if (alive) setVoices(list);
    });
    return () => {
      alive = false;
    };
  }, [settings.style]);

  // A soft page-turn: the new page rises in like a sheet of paper being laid down.
  const turn = useRef(new Animated.Value(1)).current;
  const firstTurn = useRef(true);
  useEffect(() => {
    if (firstTurn.current) {
      firstTurn.current = false;
      return;
    }
    turn.setValue(0);
    Animated.timing(turn, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }).start();
  }, [pageIdx, turn]);

  /* ---------------- toast helpers ---------------- */
  const showToast = useCallback((msg: string, ms = 3200) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  /* ---------------- atmosphere ---------------- */
  const applyMood = useCallback(
    (key: MoodKey, instant = false) => {
      const next = MOODS[key];
      const nextFront: 'a' | 'b' = frontRef.current === 'a' ? 'b' : 'a';
      if (nextFront === 'a') setMoodA(next);
      else setMoodB(next);
      const target = nextFront === 'a' ? opA : opB;
      const other = nextFront === 'a' ? opB : opA;
      if (instant) {
        target.setValue(1);
        other.setValue(0);
      } else {
        Animated.parallel([
          Animated.timing(target, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
          Animated.timing(other, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE }),
        ]).start();
      }
      frontRef.current = nextFront;
      seeMood(key);
    },
    [opA, opB, seeMood],
  );

  const firstMood = useRef(true);
  useEffect(() => {
    if (firstMood.current) {
      firstMood.current = false;
      return;
    }
    applyMood(moodKey);
  }, [moodKey, applyMood]);

  /* ---------------- chrome auto-hide ---------------- */
  const hideChromeSoon = useCallback(() => {
    if (chromeTimer.current) clearTimeout(chromeTimer.current);
    chromeTimer.current = setTimeout(() => {
      // An open panel (page explanation, narrator settings…) stays until it is swiped down or closed.
      if (panelRef.current) return;
      setChrome(false);
    }, 4200);
  }, []);

  const revealChrome = useCallback(() => {
    setChrome(true);
    hideChromeSoon();
  }, [hideChromeSoon]);

  /* ---------------- narration ---------------- */
  const clearNarrationTimers = useCallback(() => {
    if (rafTimer.current) {
      clearTimeout(rafTimer.current);
      rafTimer.current = null;
    }
  }, []);

  const stopSpeech = useCallback(() => {
    if (settings.voice) {
      try {
        Speech.stop();
      } catch {}
    }
  }, [settings.voice]);

  const handleFinishedRef = useRef<() => void>(() => {});
  const navRef = useRef({ go: (target: number, auto: boolean, opts?: { word?: number; speak?: boolean }) => {}, next: () => {}, prev: () => {} });

  /** Read aloud (and highlight) the current page starting from a global word index. */
  const startNarration = useCallback(
    (fromGlobal: number) => {
      clearNarrationTimers();
      stopSpeech();
      const pg = pageRef.current;
      const words = pageWordsRef.current;
      if (!pg || !words.length) return;
      const session = ++sessionRef.current;
      const idx = Math.max(0, Math.min(words.length - 1, fromGlobal - pg.startWord));
      const g0 = pg.startWord + idx;
      currentWordRef.current = g0;
      setCurrentWord(g0);

      const { durations, total } = buildSchedule(words, settings);
      const t0 = Date.now();
      let elapsedSkip = 0;
      for (let k = 0; k < idx; k++) elapsedSkip += durations[k];

      const tick = () => {
        if (sessionRef.current !== session || !playingRef.current) return;
        const elapsed = Date.now() - t0 + elapsedSkip;
        let i = idx;
        let acc = elapsedSkip;
        while (i < words.length - 1 && acc + durations[i] < elapsed) {
          acc += durations[i];
          i++;
        }
        if (elapsed >= total) {
          handleFinishedRef.current();
          return;
        }
        if (i !== currentWordRef.current - pg.startWord) {
          currentWordRef.current = pg.startWord + i;
          setCurrentWord(pg.startWord + i);
        }
        rafTimer.current = setTimeout(tick, Math.min(70, Math.max(20, total - elapsed)));
      };
      rafTimer.current = setTimeout(tick, 40);

      if (settings.voice) {
        const { rate, pitch } = voiceCues(settings.style, settings.rate);
        // The reader's chosen voice, or the best natural-sounding voice for this style.
        const chosen = pickVoice(voicesRef.current, settings.style, settings.voiceId);
        try {
          Speech.speak(words.slice(idx).join(' '), {
            language: chosen?.lang || 'en-US',
            rate,
            pitch,
            voice: chosen?.id,
            onDone: () => {
              if (sessionRef.current !== session) return;
              if (Date.now() - t0 > 900) handleFinishedRef.current();
            },
            onError: () => {},
            onStopped: () => {},
          });
        } catch {}
      }
    },
    [clearNarrationTimers, stopSpeech, settings],
  );

  /** Turn to a page (style page turn) and start narrating it from the top. */
  const goToPage = useCallback(
    (next: number, auto: boolean, opts?: { word?: number; speak?: boolean }) => {
      const list = pagesRef.current;
      if (!list.length) return;
      const target = Math.max(0, Math.min(list.length - 1, next));
      if (target === pageIdxRef.current && !auto && opts?.word == null) return;
      const pg = list[target];
      clearNarrationTimers();
      stopSpeech();
      sessionRef.current += 1;

      // Point refs at the new page straight away so narration starts on the right words.
      pageRef.current = pg;
      pageWordsRef.current = flat.words.slice(pg.startWord, pg.endWord);
      pageIdxRef.current = target;
      anchorRef.current = pg.startWord;
      setAnchor(pg.startWord);
      setChapterDone(false);

      const word = opts?.word ?? null;
      if (word == null) {
        currentWordRef.current = -1;
        setCurrentWord(-1);
      }

      const sc = book.pages[pg.scene] ?? book.pages[0];
      recordProgress(book.id, { word: word ?? pg.startWord, total: flat.words.length, pages: list.length, page: target, mood: sc.mood as MoodKey }, { turned: true });

      // StoryFlow: a character we've met steps back on stage at the start of a scene.
      const returning = pg.startsScene && pg.scene > 0 ? book.characters.find((c) => c.appearsOn === pg.scene) : undefined;
      setCharacterNote(returning ?? null);
      if (returning) {
        if (charTimer.current) clearTimeout(charTimer.current);
        charTimer.current = setTimeout(() => setCharacterNote(null), 5200);
      }

      // Auto mode: once the reader has started the narrator, it keeps going across page turns.
      // Manual mode: a page is only read when the reader taps Listen; turning the page stops it.
      const autoMode = settings.narrationMode === 'auto';
      const wasPlaying = playingRef.current;
      const shouldSpeak = opts?.speak === true || (autoMode && (auto || wasPlaying));
      if (shouldSpeak) {
        setPlaying(true);
        playingRef.current = true;
        startNarration(word ?? pg.startWord);
      } else if (wasPlaying) {
        setPlaying(false);
        playingRef.current = false;
      }
      revealChrome();
    },
    [book, flat, recordProgress, clearNarrationTimers, stopSpeech, startNarration, revealChrome, settings.narrationMode],
  );

  const handlePageFinished = useCallback(() => {
    clearNarrationTimers();
    setCurrentWord(-1);
    currentWordRef.current = -1;
    const list = pagesRef.current;
    const p = pageIdxRef.current;
    if (!list.length) return;
    if (p < list.length - 1) {
      if (settings.narrationMode === 'auto' && settings.autoTurn) {
        navRef.current.go(p + 1, true);
      } else {
        setPlaying(false);
        playingRef.current = false;
        showToast(
          settings.narrationMode === 'auto'
            ? 'Page finished — swipe, or tap ▶ Listen, for the next one.'
            : 'Page done. Tap ▶ Listen when you want the next one.',
        );
      }
    } else {
      setPlaying(false);
      playingRef.current = false;
      finishBook(book.id, infoFor(flat.words.length, list.length - 1, list));
      setChapterDone(true);
      success();
    }
  }, [settings.narrationMode, settings.autoTurn, book.id, finishBook, infoFor, flat.words.length, clearNarrationTimers, showToast]);
  handleFinishedRef.current = handlePageFinished;

  navRef.current = {
    go: goToPage,
    next: () => {
      const p = pageIdxRef.current;
      if (p < pagesRef.current.length - 1) goToPage(p + 1, false);
      else showToast('Last page of the book — swipe back to relisten.');
    },
    prev: () => {
      goToPage(Math.max(0, pageIdxRef.current - 1), false);
    },
  };

  const pauseNarration = useCallback(() => {
    clearNarrationTimers();
    stopSpeech();
    sessionRef.current += 1;
    setPlaying(false);
    playingRef.current = false;
  }, [clearNarrationTimers, stopSpeech]);

  const togglePlay = useCallback(() => {
    bump();
    if (playingRef.current) {
      pauseNarration();
      showToast('Narrator paused — tap Listen or turn the page to continue.');
    } else {
      setChapterDone(false);
      setPlaying(true);
      playingRef.current = true;
      const pg = pageRef.current;
      const cw = currentWordRef.current;
      const from = pg && cw >= pg.startWord && cw < pg.endWord ? cw : pg?.startWord ?? 0;
      startNarration(from);
      showToast('The narrator continues…');
    }
    revealChrome();
  }, [pauseNarration, startNarration, showToast, revealChrome]);

  const restartPage = useCallback(() => {
    const pg = pageRef.current;
    if (!pg) return;
    setChapterDone(false);
    setPlaying(true);
    playingRef.current = true;
    startNarration(pg.startWord);
    showToast('Page restarted from the top.');
  }, [startNarration, showToast]);

  /* ---------------- re-pagination keeps the reader on the same word ---------------- */
  const prevPagesRef = useRef(pages);
  useEffect(() => {
    if (prevPagesRef.current === pages) return;
    prevPagesRef.current = pages;
    if (!pages.length) return;
    const focus = currentWordRef.current >= 0 ? currentWordRef.current : anchorRef.current;
    const target = pageOfWord(pages, focus);
    const pg = pages[target];
    anchorRef.current = pg.startWord;
    setAnchor(pg.startWord);
    if (playingRef.current) setResume({ word: Math.max(pg.startWord, Math.min(pg.endWord - 1, focus)), id: Date.now() });
  }, [pages]);

  useEffect(() => {
    if (!resume) return;
    setResume(null);
    if (!playingRef.current) return;
    startNarration(resume.word);
  }, [resume, startNarration]);

  /* ---------------- session listening time ---------------- */
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      pendingSeconds.current += 1;
      // Saved time is committed every 30 s (and on pause / close) instead of every 5 s: each commit
      // updates shared app state, which re-renders the screens sitting behind the reader.
      if (pendingSeconds.current >= 30) {
        addSeconds(pendingSeconds.current);
        pendingSeconds.current = 0;
      }
    }, 1000);
    return () => {
      clearInterval(id);
      if (pendingSeconds.current > 0) {
        addSeconds(pendingSeconds.current);
        pendingSeconds.current = 0;
      }
    };
  }, [playing, addSeconds]);

  /* ---------------- mount: open on the saved spot and start reading ---------------- */
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const pg = pageRef.current;
    const list = pagesRef.current;
    if (!pg || !list.length) return;
    const sc = book.pages[pg.scene] ?? book.pages[0];
    recordProgress(book.id, infoFor(pg.startWord, pageIdxRef.current, list), { turned: false });
    markBook(book.id);
    seeMood(sc.mood);

    const hadProgress = pg.startWord > 0;
    // Opening a book (or switching from another one) never starts the narrator by itself —
    // it waits until the reader taps Listen. That is what keeps reading from becoming distracting.
    const startTimer = setTimeout(() => {
      showToast(
        settings.narrationMode === 'auto'
          ? 'Narrator ready — tap ▶ Listen when you want it to begin.'
          : 'Manual narration — tap ▶ Listen to hear this page.',
        3600,
      );
      hideChromeSoon();
    }, 700);

    if (hadProgress) {
      setRecap(`Previously in “${book.title}” — you stopped in “${pg.chapter}”, a ${MOODS[sc.mood].label.toLowerCase()} scene. The narrator picks up right where you left off.`);
      recapTimer.current = setTimeout(() => setRecap(null), 6000);
    }
    const returning = pg.startsScene && pg.scene > 0 ? book.characters.find((c) => c.appearsOn === pg.scene) : undefined;
    if (returning) {
      setCharacterNote(returning);
      charTimer.current = setTimeout(() => setCharacterNote(null), 5200);
    }
    return () => {
      clearTimeout(startTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- drawer: pause while the menu is open, resume after ---------------- */
  useEffect(() => {
    if (drawerOpen === drawerWasOpen.current) return;
    drawerWasOpen.current = drawerOpen;
    if (drawerOpen) {
      wasPlayingBeforeMenu.current = playingRef.current;
      if (playingRef.current) pauseNarration();
      if (chromeTimer.current) clearTimeout(chromeTimer.current);
    } else {
      // Only auto mode picks the narrator back up on its own after the menu closes.
      const resumeReading = wasPlayingBeforeMenu.current && !chapterDone && settings.narrationMode === 'auto';
      wasPlayingBeforeMenu.current = false;
      if (resumeReading) {
        const pg = pageRef.current;
        const cw = currentWordRef.current;
        const from = pg && cw >= pg.startWord && cw < pg.endWord ? cw : pg?.startWord ?? 0;
        setPlaying(true);
        playingRef.current = true;
        startNarration(from);
        hideChromeSoon();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  // Apply atmosphere toggle immediately.
  useEffect(() => {
    Animated.timing(atmoFade, { toValue: settings.atmosphere ? 1 : 0, duration: 900, useNativeDriver: USE_NATIVE }).start();
  }, [settings.atmosphere, atmoFade]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      if (rafTimer.current) clearTimeout(rafTimer.current);
      if (chromeTimer.current) clearTimeout(chromeTimer.current);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (recapTimer.current) clearTimeout(recapTimer.current);
      if (charTimer.current) clearTimeout(charTimer.current);
      try {
        Speech.stop();
      } catch {}
    };
  }, []);

  const closeReader = useCallback(() => {
    sessionRef.current += 1;
    clearNarrationTimers();
    stopSpeech();
    const list = pagesRef.current;
    const p = pageIdxRef.current;
    if (list.length) recordProgress(book.id, infoFor(anchorRef.current, p, list), { turned: false });
    if (pendingSeconds.current > 0) {
      addSeconds(pendingSeconds.current);
      pendingSeconds.current = 0;
    }
    onClose();
  }, [book.id, clearNarrationTimers, stopSpeech, infoFor, recordProgress, addSeconds, onClose]);

  // The drawer can ask the reader to close (so progress and listening time are saved first).
  useEffect(() => {
    if (closeTick === closeTickRef.current) return;
    closeTickRef.current = closeTick;
    closeReader();
  }, [closeTick, closeReader]);

  /* ---------------- gestures ---------------- */
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => true,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -48 || g.vx < -0.45) navRef.current.next();
        else if (g.dx > 48 || g.vx > 0.45) navRef.current.prev();
      },
    }),
  ).current;

  const touchStart = useRef({ x: 0, y: 0, t: 0 });
  const handleTap = useCallback(() => {
    // An open panel — like the page explanation — stays put until it is swiped down or closed.
    if (panelRef.current) return;
    if (chrome) {
      setChrome(false);
      if (chromeTimer.current) clearTimeout(chromeTimer.current);
    } else {
      tap();
      revealChrome();
    }
  }, [chrome, revealChrome]);

  /* ---------------- derived visual values ---------------- */
  const atmoOn = settings.atmosphere;
  const paper = atmoOn ? mood.paper : '#FFF9F0';
  const ink = atmoOn ? mood.ink : '#2A2015';
  const accent = atmoOn ? mood.accent : '#B8431A';
  const highlight = atmoOn ? mood.highlight : '#F5D48A';

  const topOpacity = chromeAnim;
  const topTranslate = chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] });
  const bottomTranslate = chromeAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  const turnOpacity = turn.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const turnShift = turn.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  const closePanel = useCallback(() => {
    setPanel(null);
    hideChromeSoon();
  }, [hideChromeSoon]);

  const openPanel = (key: PanelKey) => {
    select();
    if (chromeTimer.current) clearTimeout(chromeTimer.current);
    if (panel === key) {
      // Tapping the active dock button closes the panel and lets the controls fade again.
      closePanel();
    } else {
      setChrome(true);
      setPanel(key);
    }
  };

  if (!page) {
    return (
      <View style={[styles.root, { backgroundColor: '#05040C', alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Text style={styles.loadTitle}>This book has no readable text</Text>
        <GradientButton label="Back" size="sm" onPress={closeReader} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const renderBlock = (block: PageBlock, bi: number) => {
    const ws = block.words;
    const base = block.startWord;
    const style = [
      styles.para,
      { color: ink, fontSize: font, lineHeight: lineH },
      bi > 0 ? { marginTop: gap } : null,
      block.indent ? { paddingLeft: Math.round(font * 1.55) } : null,
    ];
    if (block.dropCap && ws[0]) {
      const first = ws[0];
      return (
        <Text key={bi} style={[style, { marginTop: 0 }]}>
          <Text style={{ fontFamily: fonts.display, fontSize: Math.round(font * 2.3), lineHeight: Math.round(font * 2.05), color: accent }}>{first.charAt(0)}</Text>
          {first.slice(1)}
          {ws.length > 1 ? ' ' : ''}
          {ws.slice(1).map((w, wi) => {
            const gi = base + 1 + wi;
            const active = settings.highlight && gi === currentWord;
            return (
              <Text key={wi}>
                <Text style={active ? { backgroundColor: highlight, color: '#24160A' } : undefined}>{w}</Text>
                {wi < ws.length - 2 ? ' ' : ''}
              </Text>
            );
          })}
        </Text>
      );
    }
    return (
      <Text key={bi} style={style}>
        {ws.map((w, wi) => {
          const gi = base + wi;
          const active = settings.highlight && gi === currentWord;
          return (
            <Text key={wi}>
              <Text style={active ? { backgroundColor: highlight, color: '#24160A' } : undefined}>{w}</Text>
              {wi < ws.length - 1 ? ' ' : ''}
            </Text>
          );
        })}
      </Text>
    );
  };

  const totalPages = safePages.length;
  const chapterDoneShown = chapterDone;

  return (
    <View style={[styles.root, { backgroundColor: '#05040C' }]}>
      {/* ---------- Atmosphere layers ---------- */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: atmoFade }]} pointerEvents="none">
        <AtmosphereLayer mood={moodA} opacity={opA} />
        <AtmosphereLayer mood={moodB} opacity={opB} />
      </Animated.View>
      {!atmoOn ? <LinearGradient colors={['#0B0A1C', '#15122C', '#07060F']} style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}

      {/* ---------- Swipe / tap surface ---------- */}
      <View
        style={StyleSheet.absoluteFill}
        {...pan.panHandlers}
        onTouchStart={(e) => {
          const t = e.nativeEvent.touches[0];
          if (t) touchStart.current = { x: t.pageX, y: t.pageY, t: Date.now() };
        }}
        onTouchEnd={(e) => {
          const t = e.nativeEvent.changedTouches?.[0];
          if (!t) return;
          const dx = Math.abs(t.pageX - touchStart.current.x);
          const dy = Math.abs(t.pageY - touchStart.current.y);
          if (dx < 10 && dy < 10 && Date.now() - touchStart.current.t < 450) handleTap();
        }}
      >
        {/* ---------- The page ---------- */}
        <View style={[styles.pageArea, { paddingTop: insets.top + 60, paddingBottom: 88 + insets.bottom }]} pointerEvents="box-none">
          <View style={[styles.pageShell, { shadowColor: atmoOn ? mood.glow : '#000000' }]}>
            <View style={[styles.pageCard, { backgroundColor: paper }]}>
              {/* Paper edge ornament */}
              <View style={[styles.pageRule, { backgroundColor: accent, opacity: 0.5 }]} pointerEvents="none" />

              {/* Running header: book title · chapter title, like a printed novel */}
              <View style={styles.runHead}>
                <Text style={[styles.runHeadText, { color: ink }]} numberOfLines={1}>
                  {book.title.toUpperCase()}
                </Text>
                <Text style={[styles.runHeadText, styles.runHeadRight, { color: ink }]} numberOfLines={1}>
                  {chapterTitle.toUpperCase()}
                </Text>
              </View>
              <View style={[styles.runRule, { backgroundColor: ink, opacity: 0.28 }]} />

              {/* Flowing text: paragraphs laid out for this exact page */}
              <Animated.View
                style={[styles.textArea, { opacity: turnOpacity, transform: [{ translateX: turnShift }] }]}
                onLayout={(e) => {
                  const { width, height } = e.nativeEvent.layout;
                  if (width > 40 && height > 40 && (Math.abs(width - box.width) > 0.5 || Math.abs(height - box.height) > 0.5)) {
                    setBox({ width, height });
                  }
                }}
              >
                {page.blocks.map(renderBlock)}
              </Animated.View>

              {/* Folio */}
              <View style={styles.folioRow}>
                <Text style={[styles.folio, { color: ink }]}>— {pageIdx + 1} —</Text>
              </View>

              {/* reading sheen along the left edge */}
              <LinearGradient colors={['rgba(0,0,0,0.10)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.pageSpine} pointerEvents="none" />
              <LinearGradient colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pageGloss} pointerEvents="none" />

              {/* Book finished overlay */}
              {chapterDoneShown ? (
                <View style={styles.doneOverlay}>
                  <LinearGradient colors={['rgba(12,8,26,0.93)', 'rgba(8,6,18,0.975)']} style={StyleSheet.absoluteFill} />
                  <View style={styles.doneCard}>
                    <View style={[styles.doneIcon, { backgroundColor: `${book.cover.from}26`, borderColor: `${book.cover.from}88` }]}>
                      <Sparkles size={22} color={book.cover.from} strokeWidth={2.2} />
                    </View>
                    <Text style={styles.doneTitle}>The end</Text>
                    <Text style={styles.doneText}>
                      You listened to all {totalPages} pages of “{book.title}”. {book.characters.length ? 'The narrator will remember every scene.' : 'It will be waiting on your shelf whenever you want to return.'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 9, marginTop: 18, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
                      <GradientButton label="Read again" size="sm" icon={<RotateCcw size={14} color="#24122B" strokeWidth={2.4} />} onPress={() => { bump(); setChapterDone(false); goToPage(0, false); }} />
                      {book.characters.length ? (
                        <PressableScale onPress={onOpenUniverse} style={{ borderRadius: 999 }} accessibilityLabel="Story Universe">
                          <View style={styles.doneGhost}>
                            <Orbit size={14} color={colors.ink} strokeWidth={2.2} />
                            <Text style={styles.doneGhostText}>Story Universe</Text>
                          </View>
                        </PressableScale>
                      ) : null}
                      <PressableScale onPress={closeReader} style={{ borderRadius: 999 }} accessibilityLabel="Back to library">
                        <View style={styles.doneGhost}>
                          <ChevronLeft size={14} color={colors.ink} strokeWidth={2.4} />
                          <Text style={styles.doneGhostText}>Library</Text>
                        </View>
                      </PressableScale>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </View>

      {/* ---------- Persistent menu button — always there, even when controls fade ---------- */}
      <PressableScale
        onPress={() => {
          select();
          onOpenMenu();
        }}
        accessibilityLabel="Open menu"
        style={[styles.menuFab, { top: insets.top + 8 }]}
        scaleTo={0.92}
      >
        <View style={styles.menuFabInner}>
          <Menu size={19} color={colors.ink} strokeWidth={2.4} />
        </View>
      </PressableScale>

      {/* ---------- Top bar (tiny controls only) ---------- */}
      <Animated.View pointerEvents={chrome ? 'auto' : 'none'} style={[styles.topBar, { paddingTop: insets.top + 8, opacity: topOpacity, transform: [{ translateY: topTranslate }] }]}>
        <View style={styles.topSpacer} />
        <IconButton icon={<ChevronLeft size={20} color={colors.ink} strokeWidth={2.4} />} onPress={closeReader} size={40} accessibilityLabel="Back to library" />
        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {book.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 }}>
            <View style={[styles.liveDot, { backgroundColor: playing ? '#7CECC0' : 'rgba(255,255,255,0.4)' }]} />
            <Text style={styles.topSub} numberOfLines={1}>
              {playing ? 'Narrator reading' : 'Paused'} · Page {pageIdx + 1} of {totalPages}
            </Text>
          </View>
        </View>
        <PressableScale onPress={togglePlay} style={{ borderRadius: 999 }} accessibilityLabel={playing ? 'Stop narrator' : 'Listen'}>
          <View style={styles.stopBtn}>
            {playing ? <Square size={12} color="#24122B" fill="#24122B" strokeWidth={2.4} /> : <Play size={12} color="#24122B" fill="#24122B" strokeWidth={2.4} />}
            <Text style={styles.stopBtnText}>{playing ? 'Stop' : 'Listen'}</Text>
          </View>
        </PressableScale>
      </Animated.View>

      {/* ---------- StoryFlow notes (recap / character reminder) ---------- */}
      {recap || characterNote ? (
        <View pointerEvents="none" style={[styles.noteWrap, { bottom: 104 + insets.bottom }]}>
          {recap ? (
            <Glass radius={20} sheen="#C9B8FF" style={styles.noteCard} bg="rgba(15,11,32,0.82)">
              <Sparkles size={15} color={colors.lilac} strokeWidth={2.2} />
              <Text style={styles.noteText}>{recap}</Text>
            </Glass>
          ) : null}
          {characterNote ? (
            <Glass radius={20} sheen={characterNote.tint} style={styles.noteCard} bg="rgba(15,11,32,0.82)">
              <View style={[styles.noteAvatar, { backgroundColor: `${characterNote.tint}2A`, borderColor: `${characterNote.tint}88` }]}>
                {(() => {
                  const Icon = CHAR_ICONS[characterNote.icon] ?? Sparkles;
                  return <Icon size={15} color={characterNote.tint} strokeWidth={2.2} />;
                })()}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.noteName, { color: characterNote.tint }]}>STORYFLOW · {characterNote.name.toUpperCase()} REAPPEARS</Text>
                <Text style={styles.noteText}>{characterNote.role}. {characterNote.desc}</Text>
              </View>
            </Glass>
          ) : null}
        </View>
      ) : null}

      {/* ---------- Toast ---------- */}
      {toast ? (
        <View pointerEvents="none" style={[styles.toastWrap, { top: insets.top + 62 }]}>
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        </View>
      ) : null}

      {/* ---------- Panel (glass sheet above dock) ---------- */}
      {chrome && panel ? (
        <View style={[styles.panelWrap, { bottom: 92 + insets.bottom }]} pointerEvents="box-none">
          <ReaderPanel
            which={panel}
            book={book}
            moodKey={moodKey}
            settings={settings}
            setSetting={setSetting}
            voices={voices}
            onClose={closePanel}
            pageIdx={pageIdx}
            stats={stats}
            sceneIdx={sceneIdx}
            chapterTitle={chapterTitle}
            pageText={pageWords.join(' ')}
            pageCount={totalPages}
            onApply={() => {
              closePanel();
              if (playingRef.current) startNarration(currentWordRef.current >= 0 ? currentWordRef.current : pageRef.current?.startWord ?? 0);
            }}
            onJump={(i) => {
              closePanel();
              goToPage(i, false);
            }}
          />
        </View>
      ) : null}

      {/* ---------- Bottom dock: icon chips that fade away ---------- */}
      <Animated.View pointerEvents={chrome ? 'auto' : 'none'} style={[styles.bottomBar, { bottom: insets.bottom + 12, opacity: topOpacity, transform: [{ translateY: bottomTranslate }] }]}>
        <IconButton icon={<ChevronLeft size={20} color={colors.ink} strokeWidth={2.4} />} onPress={() => { tap(); navRef.current.prev(); }} size={42} accessibilityLabel="Previous page" />
        <DockButton icon={<WandSparkles size={18} color={colors.ink} strokeWidth={2.1} />} label="Narrator" active={panel === 'narrator'} onPress={() => openPanel('narrator')} tint="#FFB35C" />
        <DockButton icon={<Palette size={18} color={colors.ink} strokeWidth={2.1} />} label="Atmosphere" active={panel === 'atmosphere'} onPress={() => openPanel('atmosphere')} tint="#FF8FB1" />
        <DockButton icon={<Type size={18} color={colors.ink} strokeWidth={2.1} />} label="Text" active={panel === 'text'} onPress={() => openPanel('text')} tint="#C9B8FF" />
        <DockButton icon={<MessageCircle size={18} color={colors.ink} strokeWidth={2.1} />} label="Ask the story" active={panel === 'companion'} onPress={() => openPanel('companion')} tint="#7CECD0" />
        <IconButton icon={<ChevronRight size={20} color={colors.ink} strokeWidth={2.4} />} onPress={() => { tap(); navRef.current.next(); }} size={42} accessibilityLabel="Next page" />
      </Animated.View>
    </View>
  );
}

/* ---------- Dock button ---------- */
function DockButton({ icon, label, active, onPress, tint }: { icon: React.ReactNode; label: string; active?: boolean; onPress: () => void; tint: string }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} accessibilityLabel={label}>
      <View style={[styles.dockBtn, active && { backgroundColor: `${tint}33`, borderColor: `${tint}CC` }]}>
        {icon}
        {active ? <View style={[styles.dockDot, { backgroundColor: tint }]} /> : null}
      </View>
    </PressableScale>
  );
}

/* ====================================================================== */
/*  Panels                                                                  */
/* ====================================================================== */

function ToggleRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const knob = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(knob, { toValue: value ? 1 : 0, useNativeDriver: USE_NATIVE, speed: 22, bounciness: 6 }).start();
  }, [value, knob]);
  const translateX = knob.interpolate({ inputRange: [0, 1], outputRange: [2, 24] });
  return (
    <Pressable
      onPress={() => {
        select();
        onChange(!value);
      }}
      style={styles.panelRow}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
    >
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={styles.panelRowLabel}>{label}</Text>
        {hint ? <Text style={styles.panelRowHint}>{hint}</Text> : null}
      </View>
      <View style={[styles.switchTrack, value && { backgroundColor: '#FFC97A', borderColor: '#FFE3B8' }]}>
        <Animated.View style={[styles.switchKnob, { transform: [{ translateX }] }]} />
      </View>
    </Pressable>
  );
}

function Segmented<T extends string | number>({ options, value, onChange }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmentRow}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <PressableScale
            key={String(o.value)}
            onPress={() => {
              select();
              onChange(o.value);
            }}
            scaleTo={0.95}
            containerStyle={{ flex: 1 }}
          >
            <View style={[styles.segment, on && styles.segmentOn]}>
              <Text style={[styles.segmentText, on && { color: '#24122B' }]} numberOfLines={1}>
                {o.label}
              </Text>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

function ReaderPanel({
  which,
  book,
  moodKey,
  settings,
  setSetting,
  voices,
  onClose,
  pageIdx,
  pageCount,
  sceneIdx,
  chapterTitle,
  pageText,
  stats,
  onApply,
  onJump,
}: {
  which: Exclude<PanelKey, null>;
  book: Book;
  moodKey: MoodKey;
  settings: Settings;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  voices: VoiceOption[];
  onClose: () => void;
  pageIdx: number;
  pageCount: number;
  sceneIdx: number;
  chapterTitle: string;
  pageText: string;
  stats: { seconds: number; moods: MoodKey[] };
  onApply: () => void;
  onJump: (page: number) => void;
}) {
  const mood = MOODS[moodKey];
  const MoodIcon = MOOD_ICONS[moodKey];
  const sizePct = Math.max(0, Math.min(100, ((settings.fontSize - 14) / 14) * 100));
  const autoVoice = pickVoice(voices, settings.style, null);

  // Drag the panel down (by its handle / title bar) to dismiss it and get back to the page.
  const drag = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        drag.setValue(Math.max(0, g.dy));
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 60 || g.vy > 0.7) {
          Animated.timing(drag, { toValue: 460, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE }).start(() => {
            drag.setValue(0);
            closeRef.current();
          });
        } else {
          Animated.spring(drag, { toValue: 0, useNativeDriver: USE_NATIVE, speed: 18, bounciness: 8 }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(drag, { toValue: 0, useNativeDriver: USE_NATIVE, speed: 18, bounciness: 8 }).start();
      },
    }),
  ).current;
  const dragOpacity = drag.interpolate({ inputRange: [0, 260], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Animated.View style={{ opacity: dragOpacity, transform: [{ translateY: drag }] }}>
    <Glass radius={26} sheen="#C9B8FF" style={styles.panel} intensity={40} bg="rgba(15,11,32,0.8)">
      <View {...swipe.panHandlers} style={styles.grabZone}>
        <View style={styles.grabber} />
        <View style={styles.panelHead}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
            {which === 'narrator' ? <WandSparkles size={17} color={colors.gold} strokeWidth={2.2} /> : null}
            {which === 'atmosphere' ? <Palette size={17} color={colors.rose} strokeWidth={2.2} /> : null}
            {which === 'text' ? <Type size={17} color={colors.lilac} strokeWidth={2.2} /> : null}
            {which === 'companion' ? <MessageCircle size={17} color={colors.mint} strokeWidth={2.2} /> : null}
            <Text style={styles.panelTitle}>
              {which === 'narrator' ? 'Narrator' : which === 'atmosphere' ? 'Atmosphere' : which === 'text' ? 'Reading text' : 'Ask the story'}
            </Text>
          </View>
          <IconButton icon={<X size={16} color={colors.soft} strokeWidth={2.4} />} size={32} onPress={onClose} accessibilityLabel="Close panel" />
        </View>
        {which === 'companion' ? (
          <Text style={styles.grabHint}>This answer stays on screen — swipe down on this bar to keep reading</Text>
        ) : null}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }} contentContainerStyle={{ paddingBottom: 4 }}>
        {which === 'narrator' ? (
          <View>
            <Text style={styles.panelLead}>The narrator waits until you tap Listen. Choose how it should carry on, and shape the voice you like to be told a story with.</Text>

            <Text style={styles.panelLabel}>NARRATION MODE</Text>
            <Segmented
              options={[
                { label: 'Auto', value: 'auto' as const },
                { label: 'Manual', value: 'manual' as const },
              ]}
              value={settings.narrationMode}
              onChange={(v) => setSetting('narrationMode', v)}
            />
            <Text style={[styles.panelHint, { marginTop: 7, marginBottom: 12 }]}>
              {settings.narrationMode === 'auto'
                ? 'Auto: tap Listen once and the narrator keeps reading, page after page.'
                : 'Manual: the narrator reads only the page you ask for, then waits — no surprises.'}
            </Text>

            <Text style={styles.panelLabel}>NARRATOR STYLE</Text>
            <Segmented
              options={[
                { label: 'Storyteller', value: 'Storyteller' as const },
                { label: 'Dramatic', value: 'Dramatic' as const },
                { label: 'Calm', value: 'Calm' as const },
              ]}
              value={settings.style}
              onChange={(v) => setSetting('style', v)}
            />
            <Text style={[styles.panelHint, { marginTop: 7, marginBottom: 10 }]}>
              {settings.style === 'Storyteller'
                ? 'Natural, expressive telling — like someone beside you.'
                : settings.style === 'Dramatic'
                  ? 'Lower pitch, quick beats, weight on the final words.'
                  : 'Softer, slower, made for late-night listening.'}
            </Text>

            <Text style={styles.panelLabel}>NARRATOR VOICE</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <VoiceChip
                on={!settings.voiceId || !voices.some((v) => v.id === settings.voiceId)}
                label="Auto"
                tag={autoVoice ? autoVoice.name : 'device default'}
                onPress={() => setSetting('voiceId', null)}
              />
              {voices.filter((v) => v.id !== autoVoice?.id).slice(0, 6).map((v) => (
                <VoiceChip
                  key={v.id}
                  on={settings.voiceId === v.id}
                  label={v.name}
                  tag={v.quality === 'premium' ? 'NATURAL' : v.quality === 'enhanced' ? 'ENHANCED' : undefined}
                  onPress={() => setSetting('voiceId', v.id)}
                />
              ))}
            </View>
            <Text style={[styles.panelHint, { marginTop: 8, marginBottom: 6 }]}>
              {voices.length
                ? 'Auto picks the most natural voice installed for the style. For even richer narration, add voices in your phone settings — iPhone: Settings › Accessibility › Spoken Content › Voices; Android: Settings › Text-to-speech.'
                : 'This device did not list its voices, so the system default English voice is used. Add voices in your phone’s text-to-speech settings for richer narration.'}
            </Text>

            <Text style={styles.panelLabel}>VOICE PACE</Text>
            <Segmented
              options={[
                { label: 'Slow', value: 0.85 },
                { label: 'Natural', value: 1 },
                { label: 'Brisk', value: 1.15 },
              ]}
              value={settings.rate}
              onChange={(v) => setSetting('rate', v)}
            />
            <View style={{ height: 8 }} />
            <ToggleRow label="Speak aloud" hint="Uses your device's built-in voice. Off = silent reading with highlights." value={settings.voice} onChange={(v) => setSetting('voice', v)} />
            <ToggleRow label="Word highlight" hint="The word being spoken glows softly on the page." value={settings.highlight} onChange={(v) => setSetting('highlight', v)} />
            <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end' }}>
              <GradientButton label="Apply to this page" size="sm" onPress={onApply} icon={<Check size={14} color="#24122B" strokeWidth={2.6} />} />
            </View>
          </View>
        ) : null}

        {which === 'atmosphere' ? (
          <View>
            <View style={styles.moodNow}>
              <View style={[styles.moodIconBox, { backgroundColor: `${mood.glow}26`, borderColor: `${mood.glow}77` }]}>
                <MoodIcon size={19} color={mood.glow} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.moodNowLabel}>THIS SCENE · {mood.label.toUpperCase()}</Text>
                <Text style={styles.moodNowText}>{BLURBS[moodKey]}</Text>
              </View>
            </View>
            <ToggleRow label="Living atmosphere" hint="Colour, paper and light follow each scene. Off = the original plain page." value={settings.atmosphere} onChange={(v) => setSetting('atmosphere', v)} />
            <ToggleRow label="Auto page-turn" hint="When a page finishes, the next one turns and continues." value={settings.autoTurn} onChange={(v) => setSetting('autoTurn', v)} />
            <Text style={styles.panelLabel}>MOODS IN THIS BOOK</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {Array.from(new Set(book.pages.map((p) => p.mood))).map((k) => {
                const m = MOODS[k];
                const Icon = MOOD_ICONS[k];
                return (
                  <View key={k} style={[styles.moodChip, k === moodKey && { borderColor: `${m.glow}CC`, backgroundColor: `${m.glow}22` }]}>
                    <Icon size={12} color={m.glow} strokeWidth={2.2} />
                    <Text style={[styles.moodChipText, k === moodKey && { color: colors.ink }]}>{m.label}</Text>
                  </View>
                );
              })}
            </View>
            <Text style={[styles.panelHint, { marginTop: 12 }]}>Changes are gradual — never a flash. Readability always comes first.</Text>
          </View>
        ) : null}

        {which === 'text' ? (
          <View>
            <Text style={styles.panelLabel}>TEXT SIZE</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 14, color: colors.soft }}>A</Text>
              <View style={styles.sizeTrack}>
                <View style={[styles.sizeFill, { width: `${sizePct}%` }]} />
                <Text style={[styles.sizeValue, { left: `${sizePct}%` }]}>{settings.fontSize}</Text>
              </View>
              <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.soft }}>A</Text>
            </View>
            <Segmented
              options={[
                { label: 'Small', value: 15 },
                { label: 'Cozy', value: 17 },
                { label: 'Large', value: 20 },
                { label: 'Grand', value: 24 },
              ]}
              value={settings.fontSize}
              onChange={(v) => setSetting('fontSize', v)}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14 }}>
              <PressableScale onPress={() => setSetting('fontSize', Math.max(14, settings.fontSize - 1))} containerStyle={{ flex: 1 }} accessibilityLabel="Smaller text">
                <View style={styles.stepBtn}>
                  <Text style={styles.stepBtnText}>A−</Text>
                </View>
              </PressableScale>
              <PressableScale onPress={() => setSetting('fontSize', Math.min(28, settings.fontSize + 1))} containerStyle={{ flex: 1 }} accessibilityLabel="Larger text">
                <View style={styles.stepBtn}>
                  <Text style={styles.stepBtnText}>A+</Text>
                </View>
              </PressableScale>
            </View>
            <View style={styles.hintBox}>
              <Text style={styles.panelHint}>Text reflows like a printed book — you stay on the same sentence. Swipe sideways to turn the page; tap the page to hide the controls.</Text>
            </View>
          </View>
        ) : null}

        {which === 'companion' ? (
          <CompanionPanel book={book} pageIdx={pageIdx} pageCount={pageCount} sceneIdx={sceneIdx} chapterTitle={chapterTitle} pageText={pageText} stats={stats} onJump={onJump} />
        ) : null}
      </ScrollView>
    </Glass>
    </Animated.View>
  );
}

/* ---------- Voice chip used in the narrator panel ---------- */
function VoiceChip({ on, label, tag, onPress }: { on: boolean; label: string; tag?: string; onPress: () => void }) {
  return (
    <PressableScale
      onPress={() => {
        select();
        onPress();
      }}
      scaleTo={0.95}
      accessibilityLabel={`Voice ${label}${tag ? `, ${tag}` : ''}`}
    >
      <View style={[styles.voiceChip, on && { backgroundColor: 'rgba(255,201,122,0.22)', borderColor: 'rgba(255,201,122,0.75)' }]}>
        {on ? <Check size={11} color={colors.gold} strokeWidth={3} /> : null}
        <Text style={[styles.voiceChipText, on && { color: '#FFF4E3' }]} numberOfLines={1}>
          {label}
        </Text>
        {tag ? <Text style={styles.voiceChipTag} numberOfLines={1}>{tag}</Text> : null}
      </View>
    </PressableScale>
  );
}

/* ---------- AI companion: answers only from the pages already read ---------- */
function CompanionPanel({
  book,
  pageIdx,
  pageCount,
  sceneIdx,
  chapterTitle,
  pageText,
  stats,
  onJump,
}: {
  book: Book;
  pageIdx: number;
  pageCount: number;
  sceneIdx: number;
  chapterTitle: string;
  pageText: string;
  stats: { seconds: number; moods: MoodKey[] };
  onJump: (page: number) => void;
}) {
  const [answer, setAnswer] = useState<{ title: string; body: string } | null>(null);
  const [activeQ, setActiveQ] = useState<string | null>(null);

  const here = Math.max(0, Math.min(book.pages.length - 1, sceneIdx));
  const page = book.pages[here];
  const isLocal = book.characters.length > 0 && book.places.length > 0;

  // For library classics there are no hand-written character notes: pick out capitalised names from this page, honestly labelled as a guess.
  const namesOnPage = useMemo(() => {
    const stop = new Set(['The', 'And', 'But', 'For', 'Not', 'You', 'She', 'He', 'It', 'They', 'This', 'That', 'There', 'Then', 'When', 'What', 'With', 'His', 'Her', 'Their', 'Chapter', 'Mr', 'Mrs', 'Miss', 'Yes', 'No', 'Oh', 'Well', 'Now', 'One', 'All', 'How', 'Who', 'Why', 'Where', 'If', 'So', 'As', 'At', 'In', 'On', 'It\'s', 'I', 'A', 'An']);
    const counts: Record<string, number> = {};
    for (const w of pageText.split(/\s+/)) {
      const clean = w.replace(/^[^A-Za-z]+/, '').replace(/[^A-Za-z'’-]+$/, '');
      if (clean.length < 3 || !/^[A-Z][a-z]+(?:['’-][A-Z]?[a-z]+)?$/.test(clean) || stop.has(clean)) continue;
      counts[clean] = (counts[clean] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n);
  }, [pageText]);

  const answerFor = (q: string) => {
    if (q === 'recap') {
      if (pageIdx === 0) return { title: 'Recap', body: `You're at the very start of “${book.title}”. ${book.tagline || book.synopsis}` };
      const done = book.pages.slice(0, here + 1).map((p) => p.title ?? '').filter(Boolean);
      return {
        title: 'What happened so far',
        body: done.length
          ? `You're on page ${pageIdx + 1} of ${pageCount}. Scenes so far: ${done.join(' → ')}. In this scene: ${firstSentence(page.paras[0])}`
          : `You're on page ${pageIdx + 1} of ${pageCount}. In this scene: ${firstSentence(page.paras[0])}`,
      };
    }
    if (q === 'who') {
      if (isLocal) {
        const present = book.characters.filter((c) => c.appearsOn <= here);
        return { title: 'Who is in this scene', body: present.map((c) => `${c.name} — ${c.role}. ${c.desc}`).join('\n\n') || 'No one has stepped on stage yet.' };
      }
      return {
        title: 'Names on this page',
        body: namesOnPage.length
          ? `From the text on this page: ${namesOnPage.join(', ')}. This is a word-spotting guess, not a character guide — character notes aren't mapped for Project Gutenberg books yet.`
          : `No character names stand out on this page. Character notes aren't mapped for Project Gutenberg books yet — the text is all here to enjoy.`,
      };
    }
    if (q === 'where') {
      if (isLocal) return { title: 'Places in this story', body: book.places.map((p) => `${p.name} — ${p.detail}`).join('\n\n') };
      return { title: 'Where are we?', body: `You're in “${chapterTitle}”. Places aren't mapped for library books yet — this story comes straight from Project Gutenberg's text.` };
    }
    if (q === 'meaning') {
      const firstSentence = page.paras.find((p) => p.trim().length > 20) ?? page.paras[0];
      return {
        title: 'This scene at a glance',
        body: `“${firstSentence}”\n\nThe mood here is ${MOODS[page.mood].label.toLowerCase()}, so the narrator slows down a touch to let it land.`,
      };
    }
    return { title: 'Your reading memory', body: `You've listened ${Math.max(1, Math.round(stats.seconds / 60))} min so far and visited ${stats.moods.length || 1} moods. In Auto mode, turn the page and the narrator keeps going on its own.` };
  };

  const ask = (q: string) => {
    tap();
    setActiveQ(q);
    setAnswer(answerFor(q));
  };

  const chips: { key: string; label: string; icon: React.ReactNode }[] = [
    { key: 'recap', label: 'Recap', icon: <RotateCcw size={12} color={colors.mint} strokeWidth={2.4} /> },
    { key: 'who', label: 'Who is here?', icon: <Sparkles size={12} color={colors.mint} strokeWidth={2.4} /> },
    { key: 'where', label: 'Where are we?', icon: <Orbit size={12} color={colors.mint} strokeWidth={2.4} /> },
    { key: 'meaning', label: 'Explain this page', icon: <Heart size={12} color={colors.mint} strokeWidth={2.4} /> },
    { key: 'memory', label: 'My progress', icon: <Bookmark size={12} color={colors.mint} strokeWidth={2.4} /> },
  ];

  return (
    <View>
      <Text style={styles.panelLead}>A quiet companion that knows this book — no interruptions during narration. Ask whenever you pause.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {chips.map((c) => (
          <PressableScale key={c.key} onPress={() => ask(c.key)} scaleTo={0.94}>
            <View style={[styles.askChip, activeQ === c.key && { backgroundColor: 'rgba(124,236,208,0.2)', borderColor: 'rgba(124,236,208,0.7)' }]}>
              {c.icon}
              <Text style={[styles.askChipText, activeQ === c.key && { color: colors.ink }]}>{c.label}</Text>
            </View>
          </PressableScale>
        ))}
      </View>

      {answer ? (
        <View style={styles.answerBox}>
          <Text style={styles.answerTitle}>{answer.title.toUpperCase()}</Text>
          <Text style={styles.answerBody}>{answer.body}</Text>
        </View>
      ) : (
        <View style={styles.answerEmpty}>
          <MessageCircle size={16} color={colors.muted} strokeWidth={2} />
          <Text style={styles.panelHint}>Pick a question — the companion answers only from what you've read so far, so there are no spoilers.</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <PressableScale onPress={() => onJump(0)} style={{ borderRadius: 999 }} accessibilityLabel="Back to first page">
          <View style={styles.miniBtn}>
            <RotateCcw size={13} color={colors.ink} strokeWidth={2.2} />
            <Text style={styles.miniBtnText}>Back to page 1</Text>
          </View>
        </PressableScale>
      </View>
      <Text style={styles.spoilerNote}>No spoilers beyond page {pageIdx + 1} · {pageCount} pages in this book</Text>
    </View>
  );
}

/* ====================================================================== */
/*  Styles                                                                  */
/* ====================================================================== */

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#05040C' },

  bloom: { position: 'absolute', width: 340, height: 340, borderRadius: 200, opacity: 0.3 },
  mist: { position: 'absolute', left: 0, right: 0, height: 130 },

  /* Loader / error */
  loadTop: { position: 'absolute', left: 14, top: 0, zIndex: 2 },
  loadBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 34 },
  loadIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,201,122,0.12)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.4)', marginBottom: 14 },
  loadTitle: { fontFamily: fonts.display, fontSize: 23, color: '#FFF9F0', textAlign: 'center', marginTop: 16 },
  loadText: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19.5, color: colors.soft, textAlign: 'center', marginTop: 8, opacity: 0.9 },
  loadNote: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 17, color: colors.muted, textAlign: 'center', marginTop: 14, opacity: 0.85 },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 15, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)' },
  ghostBtnText: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.ink },

  /* The page */
  pageArea: { flex: 1, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  pageShell: {
    width: '100%',
    maxWidth: 520,
    height: '100%',
    maxHeight: 760,
    borderRadius: 10,
    shadowOpacity: 0.45,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 16 },
    elevation: 16,
  },
  pageCard: { flex: 1, borderRadius: 10, paddingLeft: 22, paddingRight: 20, paddingTop: 14, paddingBottom: 10, overflow: 'hidden' },
  pageRule: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  runHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginLeft: 4 },
  runHeadText: { flex: 1, fontFamily: fonts.uiBold, fontSize: 8.5, letterSpacing: 1.5, opacity: 0.58 },
  runHeadRight: { textAlign: 'right' },
  runRule: { height: 1, marginTop: 7, marginBottom: 12, marginLeft: 4 },
  textArea: { flex: 1, marginLeft: 4, overflow: 'hidden' },
  para: { fontFamily: fonts.serif, textAlign: 'justify' },
  folioRow: { alignItems: 'center', paddingTop: 8 },
  folio: { fontFamily: fonts.serifItalic, fontSize: 12.5, letterSpacing: 1.2, opacity: 0.62 },
  pageSpine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 14 },
  pageGloss: { position: 'absolute', left: 0, top: 0, right: 0, height: 2 },

  doneOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 18 },
  doneCard: { alignItems: 'center', paddingHorizontal: 12, maxWidth: 380 },
  doneIcon: { width: 54, height: 54, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 12 },
  doneTitle: { fontFamily: fonts.display, fontSize: 27, color: '#FFF9F0', textAlign: 'center' },
  doneText: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19, color: 'rgba(255,249,240,0.82)', textAlign: 'center', marginTop: 6 },
  doneGhost: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.26)' },
  doneGhostText: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.ink },

  /* Chrome */
  menuFab: { position: 'absolute', left: 14, zIndex: 12 },
  menuFabInner: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,11,30,0.66)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  topBar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 12, backgroundColor: 'rgba(6,5,16,0.46)' },
  topSpacer: { width: 40 },
  topTitle: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.ink, letterSpacing: 0.1 },
  topSub: { fontFamily: fonts.uiSemi, fontSize: 11, color: colors.soft, opacity: 0.86 },
  liveDot: { width: 6, height: 6, borderRadius: 6 },
  stopBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFD9A0', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  stopBtnText: { fontFamily: fonts.uiExtra, fontSize: 12, color: '#24122B' },

  noteWrap: { position: 'absolute', left: 18, right: 18, zIndex: 8, gap: 8 },
  noteCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 13, borderRadius: 20 },
  noteText: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 17.5, color: colors.soft, flex: 1 },
  noteAvatar: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  noteName: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.2, marginBottom: 2 },

  toastWrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 9 },
  toast: { backgroundColor: 'rgba(10,8,22,0.92)', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.lineStrong, maxWidth: '100%' },
  toastText: { fontFamily: fonts.uiSemi, fontSize: 12, color: colors.ink, textAlign: 'center' },

  bottomBar: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 7 },
  dockBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,11,30,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  dockDot: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 4 },

  panelWrap: { position: 'absolute', left: 12, right: 12, zIndex: 10 },
  panel: { padding: 18, paddingTop: 12, maxHeight: 472, borderRadius: 26 },
  grabZone: { paddingTop: 2, paddingBottom: 2, marginBottom: 6 },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.38)', marginBottom: 10 },
  grabHint: { fontFamily: fonts.uiSemi, fontSize: 10.5, lineHeight: 14, color: colors.mint, textAlign: 'center', marginTop: -4, marginBottom: 2, opacity: 0.9 },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  voiceChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line, maxWidth: 250 },
  voiceChipText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.soft, flexShrink: 1 },
  voiceChipTag: { fontFamily: fonts.uiExtra, fontSize: 7.5, letterSpacing: 1, color: colors.gold },
  panelTitle: { fontFamily: fonts.display, fontSize: 21, color: colors.ink },
  panelLead: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 18, color: colors.soft, marginBottom: 12, opacity: 0.9 },
  panelLabel: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.6, color: colors.gold, marginBottom: 8, marginTop: 4 },
  panelHint: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 16.5, color: colors.muted, flex: 1 },
  panelRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  panelRowLabel: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink },
  panelRowHint: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 15.5, color: colors.muted, marginTop: 2 },

  switchTrack: { width: 50, height: 29, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', justifyContent: 'center' },
  switchKnob: { width: 23, height: 23, borderRadius: 23, backgroundColor: '#FFF9F0', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 3 },

  segmentRow: { flexDirection: 'row', gap: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 999, padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  segment: { paddingVertical: 9, paddingHorizontal: 6, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: '#FFD58F' },
  segmentText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.soft },

  moodNow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6, padding: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)' },
  moodIconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  moodNowLabel: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.4, color: colors.gold, marginBottom: 3 },
  moodNowText: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 17.5, color: colors.soft },
  moodChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  moodChipText: { fontFamily: fonts.uiSemi, fontSize: 11.5, color: colors.soft },

  sizeTrack: { flex: 1, height: 6, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center' },
  sizeFill: { height: 6, borderRadius: 6, backgroundColor: '#FFD58F' },
  sizeValue: { position: 'absolute', marginLeft: -12, width: 24, textAlign: 'center', top: -22, fontFamily: fonts.uiBold, fontSize: 11, color: colors.gold },
  stepBtn: { paddingVertical: 10, borderRadius: 999, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  stepBtnText: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink },
  hintBox: { marginTop: 12, flexDirection: 'row' },

  askChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line },
  askChipText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.soft },
  answerBox: { marginTop: 12, padding: 13, borderRadius: 18, backgroundColor: 'rgba(124,236,208,0.09)', borderWidth: 1, borderColor: 'rgba(124,236,208,0.28)' },
  answerTitle: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.5, color: colors.mint, marginBottom: 5 },
  answerBody: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 19, color: colors.ink },
  answerEmpty: { marginTop: 12, padding: 13, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.045)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  miniBtnText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.ink },
  spoilerNote: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.faint, marginTop: 10, textAlign: 'center' },
});

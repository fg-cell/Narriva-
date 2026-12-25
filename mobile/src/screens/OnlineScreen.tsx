import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpen,
  Check,
  ChevronLeft,
  Crown,
  Globe,
  Info,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import { GENRE_CHIPS, GenreChip, OnlineResult, BookDetail, downloadBook, fetchDetail, searchOnline } from '../data/online';
import { useApp } from '../state/AppState';
import { colors, fonts } from '../theme';
import { Glass, GradientButton, IconButton, PressableScale, Reveal } from '../components/ui';
import { select, tap } from '../utils/feedback';
import { paystackConfigured } from '../utils/paystack';

/* ====================================================================== */
/*  Online library — search Project Gutenberg classics and read them here   */
/* ====================================================================== */

type SearchCache = { results: OnlineResult[]; hasMore: boolean };
const searchCache = new Map<string, SearchCache>();
const detailCache = new Map<string, BookDetail>();

function cacheKey(genreKey: string, query: string, start: number) {
  return `${genreKey}|${query.trim().toLowerCase()}|${start}`;
}

/** Small cover tile for a search result (real cover art if the book has one, drawn tile otherwise). */
function ResultThumb({ gid, title, chip, coverUrl }: { gid: string; title: string; chip: GenreChip; coverUrl?: string }) {
  const [failed, setFailed] = useState(false);
  const uri = coverUrl ?? `https://www.gutenberg.org/cache/epub/${gid}/pg${gid}.cover.medium.jpg`;
  if (!failed) {
    return (
      <View style={styles.thumb}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
        <View style={styles.thumbBorder} pointerEvents="none" />
      </View>
    );
  }
  return (
    <View style={styles.thumb}>
      <LinearGradient colors={[chip.cover.from, chip.cover.via, chip.cover.to]} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <Text style={styles.thumbLetter}>{(title.trim().charAt(0) || '?').toUpperCase()}</Text>
      <View style={styles.thumbBorder} pointerEvents="none" />
    </View>
  );
}

export default function OnlineScreen({
  onClose,
  onRead,
  onGoPlus,
}: {
  onClose: () => void;
  /** Open a downloaded online book in the reader. */
  onRead: (bookKey: string) => void;
  onGoPlus: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { isPlus, plusLabel, canOpenOnline, freeOnlineLeft, openOnlineCount, rememberOnline, online } = useApp();

  const [chipKey, setChipKey] = useState('popular');
  const chip = useMemo(() => GENRE_CHIPS.find((c) => c.key === chipKey) ?? GENRE_CHIPS[0], [chipKey]);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OnlineResult[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reqRef = useRef(0);

  // Detail sheet
  const [selected, setSelected] = useState<OnlineResult | null>(null);
  const [detail, setDetail] = useState<BookDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailAttempt, setDetailAttempt] = useState(0);

  // Download
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [busyStep, setBusyStep] = useState('');
  const [busyError, setBusyError] = useState<string | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);

  /* ---------------- search ---------------- */
  const runSearch = useCallback(
    async (g: GenreChip, q: string, append: boolean, start: number) => {
      const key = cacheKey(g.key, q, start);
      const req = ++reqRef.current;
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
        setResults([]);
      }
      try {
        let data = searchCache.get(key);
        if (!data) {
          data = await searchOnline(q, start, g.key);
          searchCache.set(key, data);
        }
        if (req !== reqRef.current) return;
        setResults((prev) => (append ? [...prev, ...data!.results.filter((r) => !prev.some((p) => p.gid === r.gid))] : data!.results));
        setHasMore(data.hasMore && data.results.length > 0);
      } catch {
        if (req !== reqRef.current) return;
        if (append) setBulkError('Could not load more results. Check your connection and try again.');
        else setError('The online library could not be reached. Project Gutenberg may be slow for a moment — try again.');
      } finally {
        if (req === reqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    runSearch(chip, query, false, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chipKey, query, attempt]);

  const submitSearch = () => {
    select();
    setBulkError(null);
    setQuery(input.trim());
    setAttempt((a) => a + 1);
  };

  const pickChip = (key: string) => {
    select();
    setBulkError(null);
    setChipKey(key);
    setInput('');
    setQuery('');
  };

  const loadMore = () => {
    tap();
    setBulkError(null);
    runSearch(chip, query, true, results.length);
  };

  /* ---------------- detail sheet ---------------- */
  const openDetail = (r: OnlineResult) => {
    tap();
    setSelected(r);
    setDetail(null);
    setDetailError(null);
    setBusyError(null);
    const cached = detailCache.get(`${r.gid}|${chip.key}`);
    if (cached) setDetail(cached);
  };

  useEffect(() => {
    if (!selected) return;
    const cached = detailCache.get(`${selected.gid}|${chip.key}`);
    if (cached) {
      setDetail(cached);
      setDetailLoading(false);
      return;
    }
    let alive = true;
    setDetailLoading(true);
    setDetailError(null);
    fetchDetail(selected, chip.key)
      .then((d) => {
        if (!alive) return;
        detailCache.set(`${selected.gid}|${chip.key}`, d);
        setDetail(d);
      })
      .catch(() => {
        if (alive) setDetailError('Could not load this book’s details.');
      })
      .finally(() => {
        if (alive) setDetailLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, chip.key, detailAttempt]);

  /* ---------------- open / download ---------------- */
  const openBook = async () => {
    if (!selected || !detail || busyKey) return;
    const key = `pg:${selected.gid}`;
    // Already downloaded earlier in this session? Jump straight in.
    if (online[key]) {
      onRead(key);
      return;
    }
    if (!canOpenOnline(selected.gid)) {
      bumpLimit();
      return;
    }
    setBusyKey(key);
    setBusyError(null);
    setBusyStep('Looking up the book…');
    try {
      const { meta } = await downloadBook(detail, (s) => setBusyStep(s));
      rememberOnline(meta);
      setBusyKey(null);
      onRead(key);
    } catch {
      setBusyKey(null);
      setBusyError('The text could not be downloaded. Gutenberg may be busy — please try again in a moment.');
    }
  };

  const [limitHit, setLimitHit] = useState(false);
  const bumpLimit = () => {
    select();
    setLimitHit(true);
  };

  const canOpen = (gid: string) => canOpenOnline(gid);

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#0D0A22', '#070512', '#04030A']} style={StyleSheet.absoluteFill} />
      <View style={styles.topGlow} pointerEvents="none" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <IconButton icon={<ChevronLeft size={20} color={colors.ink} strokeWidth={2.4} />} onPress={onClose} size={40} accessibilityLabel="Close online library" />
        <View style={{ flex: 1, paddingHorizontal: 10 }}>
          <Text style={styles.title}>Online library</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Globe size={11} color={colors.mint} strokeWidth={2.2} />
            <Text style={styles.subtitle}>Free classics from Project Gutenberg</Text>
          </View>
        </View>
        <PressableScale onPress={onGoPlus} scaleTo={0.94} accessibilityLabel="Open Narriva Plus">
          <View style={[styles.planPill, isPlus && { borderColor: 'rgba(255,201,122,0.6)', backgroundColor: 'rgba(255,201,122,0.14)' }]}>
            <Crown size={12} color={isPlus ? colors.gold : colors.soft} strokeWidth={2.2} />
            <Text style={[styles.planPillText, isPlus && { color: '#FFE3B8' }]}>{isPlus ? 'Plus' : 'Free'}</Text>
          </View>
        </PressableScale>
      </View>

      {/* Search + chips */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.muted} strokeWidth={2.2} />
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={submitSearch}
            placeholder="Search titles or authors…"
            placeholderTextColor={colors.faint}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search the online library"
          />
          {input.length > 0 ? (
            <PressableScale onPress={() => { setInput(''); if (query) { setQuery(''); setAttempt((a) => a + 1); } }} scaleTo={0.9} accessibilityLabel="Clear search">
              <X size={15} color={colors.muted} strokeWidth={2.2} />
            </PressableScale>
          ) : null}
        </View>
        <PressableScale onPress={submitSearch} scaleTo={0.94} accessibilityLabel="Search">
          <LinearGradient colors={['#FFD58F', '#FF9A62']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.searchBtn}>
            <Search size={17} color="#24122B" strokeWidth={2.6} />
          </LinearGradient>
        </PressableScale>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chipRow}>
        {GENRE_CHIPS.map((c) => {
          const on = c.key === chipKey;
          return (
            <PressableScale key={c.key} onPress={() => pickChip(c.key)} scaleTo={0.94} accessibilityLabel={`${c.label} books`}>
              <View style={[styles.chip, on && { backgroundColor: `${c.cover.from}2E`, borderColor: `${c.cover.from}BB` }]}>
                <Text style={[styles.chipText, on && { color: colors.ink }]}>{c.label}</Text>
              </View>
            </PressableScale>
          );
        })}
      </ScrollView>

      {/* Plan note */}
      <View style={styles.planNote}>
        <Info size={13} color={colors.muted} strokeWidth={2.2} />
        <Text style={styles.planNoteText}>
          {isPlus
            ? `${plusLabel} · every classic is open to you. Books download from Project Gutenberg when opened, and are fetched again next session.`
            : `Free plan: read ${3} online books (${openOnlineCount} opened, ${freeOnlineLeft} left). Books download from Project Gutenberg when opened, and are fetched again next session.`}
        </Text>
      </View>

      {/* Results / detail */}
      <View style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.list, { paddingBottom: 36 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          {loading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={colors.gold} />
              <Text style={styles.stateText}>Browsing Project Gutenberg…</Text>
            </View>
          ) : error ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateTitle}>The shelves are out of reach</Text>
              <Text style={styles.stateText}>{error}</Text>
              <GradientButton label="Try again" size="sm" style={{ marginTop: 12 }} icon={<RefreshCw size={14} color="#24122B" strokeWidth={2.4} />} onPress={() => setAttempt((a) => a + 1)} />
            </View>
          ) : results.length === 0 ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateTitle}>No books found</Text>
              <Text style={styles.stateText}>Try another title, author, or one of the genre chips above.</Text>
            </View>
          ) : (
            results.map((r, i) => {
              const opened = Boolean(online[`pg:${r.gid}`]);
              const locked = !canOpen(r.gid);
              return (
                <Reveal key={r.gid} delay={Math.min(i, 8) * 35} distance={12}>
                  <PressableScale onPress={() => openDetail(r)} scaleTo={0.98} accessibilityLabel={`${r.title} by ${r.author}`}>
                    <View style={styles.row}>
                      <ResultThumb gid={r.gid} title={r.title} chip={chip} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle} numberOfLines={2}>{r.title}</Text>
                        <Text style={styles.rowAuthor} numberOfLines={1}>{r.author || 'Unknown author'}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                          {opened ? (
                            <View style={styles.tagOpen}>
                              <Check size={10} color={colors.mint} strokeWidth={2.8} />
                              <Text style={[styles.tagText, { color: colors.mint }]}>On your online shelf</Text>
                            </View>
                          ) : locked ? (
                            <View style={styles.tagLock}>
                              <Lock size={10} color={colors.gold} strokeWidth={2.4} />
                              <Text style={[styles.tagText, { color: colors.gold }]}>Plus only</Text>
                            </View>
                          ) : (
                            <View style={styles.tagFree}>
                              <BookOpen size={10} color={colors.soft} strokeWidth={2.4} />
                              <Text style={styles.tagText}>Free to read here</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <ChevronGo />
                    </View>
                  </PressableScale>
                </Reveal>
              );
            })
          )}

          {!loading && !error && results.length > 0 ? (
            <>
              {bulkError ? <Text style={styles.bulkError}>{bulkError}</Text> : null}
              {hasMore ? (
                <PressableScale onPress={loadMore} scaleTo={0.96} accessibilityLabel="Load more books">
                  <View style={styles.moreBtn}>
                    {loadingMore ? <ActivityIndicator size="small" color={colors.gold} /> : <RefreshCw size={14} color={colors.ink} strokeWidth={2.2} />}
                    <Text style={styles.moreBtnText}>{loadingMore ? 'Loading…' : 'Load more books'}</Text>
                  </View>
                </PressableScale>
              ) : (
                <Text style={styles.endNote}>That’s the end of these results.</Text>
              )}
            </>
          ) : null}
        </ScrollView>

        {/* ---------- Detail sheet ---------- */}
        {selected ? (
          <View style={styles.sheetWrap}>
            <Glass radius={28} sheen={chip.cover.from} style={styles.sheet} intensity={44} bg="rgba(13,10,30,0.92)">
              <View style={styles.sheetHead}>
                <Text style={styles.sheetKicker}>{chip.label.toUpperCase()} · PROJECT GUTENBERG</Text>
                <IconButton icon={<X size={16} color={colors.soft} strokeWidth={2.4} />} size={32} onPress={() => { setSelected(null); setBusyError(null); setLimitHit(false); }} accessibilityLabel="Close book details" />
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }} contentContainerStyle={{ paddingBottom: 4 }}>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <ResultThumb gid={selected.gid} title={selected.title} chip={chip} coverUrl={detail?.coverUrl} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetTitle} numberOfLines={4}>{detail?.title ?? selected.title}</Text>
                    <Text style={styles.sheetAuthor} numberOfLines={2}>{detail?.author || selected.author || 'Unknown author'}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <Sparkles size={11} color={colors.lilac} strokeWidth={2.2} />
                      <Text style={styles.sheetMeta}>Full text · free to read and listen in Narriva</Text>
                    </View>
                  </View>
                </View>

                {detailLoading ? (
                  <View style={styles.sheetLoading}>
                    <ActivityIndicator size="small" color={colors.gold} />
                    <Text style={styles.stateText}>Fetching the book’s details…</Text>
                  </View>
                ) : detailError ? (
                  <View style={styles.sheetLoading}>
                    <Text style={styles.stateText}>{detailError}</Text>
                    <PressableScale onPress={() => setDetailAttempt((a) => a + 1)} style={{ marginTop: 8 }} accessibilityLabel="Retry loading details">
                      <View style={styles.retryMini}>
                        <RefreshCw size={12} color={colors.ink} strokeWidth={2.4} />
                        <Text style={styles.retryMiniText}>Retry details</Text>
                      </View>
                    </PressableScale>
                  </View>
                ) : detail ? (
                  <Text style={styles.sheetSynopsis}>{detail.synopsis || `A classic from the Project Gutenberg library${detail.author ? `, by ${detail.author}` : ''}.`}</Text>
                ) : null}

                {busyKey ? (
                  <View style={styles.busyBox}>
                    <ActivityIndicator size="small" color={colors.gold} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.busyTitle}>Preparing “{selected.title}”</Text>
                      <Text style={styles.busyStep}>{busyStep} A big novel (around 600 KB) can take 10–25 seconds the first time.</Text>
                    </View>
                  </View>
                ) : null}

                {busyError ? <Text style={styles.busyError}>{busyError}</Text> : null}

                {limitHit ? (
                  <View style={styles.limitBox}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <Lock size={14} color={colors.gold} strokeWidth={2.3} />
                      <Text style={styles.limitTitle}>You’ve opened your 3 free online books</Text>
                    </View>
                    <Text style={styles.limitText}>
                      The free plan includes 3 different classics from the online library. Narriva Plus opens the whole Gutenberg shelf — and every wallpaper style.{paystackConfigured ? '' : ' (This demo build doesn’t take payment.)'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                      <GradientButton label="See Narriva Plus" size="sm" icon={<Crown size={13} color="#24122B" strokeWidth={2.4} />} onPress={onGoPlus} />
                      <PressableScale onPress={() => setLimitHit(false)} style={{ borderRadius: 999 }} accessibilityLabel="Not now">
                        <View style={styles.retryMini}>
                          <Text style={styles.retryMiniText}>Not now</Text>
                        </View>
                      </PressableScale>
                    </View>
                  </View>
                ) : null}
              </ScrollView>

              {!busyKey && !limitHit && !detailLoading && detail ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetFootnote}>
                      {online[`pg:${selected.gid}`]
                        ? 'On your online shelf — opens right away.'
                        : 'Reads in Narriva with narration, atmosphere and pages.'}
                    </Text>
                  </View>
                  <GradientButton
                    label={online[`pg:${selected.gid}`] ? 'Open book' : 'Read in Narriva'}
                    icon={<BookOpen size={15} color="#24122B" strokeWidth={2.5} />}
                    onPress={openBook}
                  />
                </View>
              ) : null}
            </Glass>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ChevronGo() {
  return (
    <View style={styles.goBtn}>
      <BookOpen size={16} color="#24122B" strokeWidth={2.4} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  topGlow: { position: 'absolute', top: -140, right: -100, width: 320, height: 320, borderRadius: 220, backgroundColor: '#2FE3C3', opacity: 0.1 },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 10 },
  title: { fontFamily: fonts.display, fontSize: 24, color: '#FFF9F0', letterSpacing: 0.1 },
  subtitle: { fontFamily: fonts.uiSemi, fontSize: 11.5, color: colors.muted },
  planPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 11, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.line },
  planPillText: { fontFamily: fonts.uiBold, fontSize: 11.5, color: colors.soft },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 16, marginBottom: 10 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line },
  searchInput: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 13.5, color: colors.ink, paddingVertical: 0 },
  searchBtn: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },

  chipRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 4, alignItems: 'center' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  chipText: { fontFamily: fonts.uiSemi, fontSize: 12.5, color: colors.soft },

  planNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  planNoteText: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 16, color: colors.muted },

  list: { paddingHorizontal: 16, paddingTop: 8 },
  stateBox: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 22 },
  stateTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.ink, textAlign: 'center', marginBottom: 6 },
  stateText: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 18, color: colors.muted, textAlign: 'center', marginTop: 6 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.045)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginBottom: 9 },
  thumb: { width: 54, height: 80, borderRadius: 9, overflow: 'hidden', backgroundColor: '#1B1638', alignItems: 'center', justifyContent: 'center' },
  thumbLetter: { fontFamily: fonts.display, fontSize: 24, color: 'rgba(255,255,255,0.9)' },
  thumbBorder: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  rowTitle: { fontFamily: fonts.displaySemi, fontSize: 15, lineHeight: 19, color: colors.ink },
  rowAuthor: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.muted, marginTop: 2 },
  tagOpen: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, backgroundColor: 'rgba(124,236,208,0.12)' },
  tagLock: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, backgroundColor: 'rgba(255,201,122,0.12)' },
  tagFree: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)' },
  tagText: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 0.3, color: colors.soft },
  goBtn: { width: 34, height: 34, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFD9A0', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },

  moreBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.line, marginTop: 4 },
  moreBtnText: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.ink },
  endNote: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.faint, textAlign: 'center', marginTop: 10 },
  bulkError: { fontFamily: fonts.uiMedium, fontSize: 12, color: colors.rose, textAlign: 'center', marginBottom: 8 },

  sheetWrap: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  sheet: { padding: 16, borderRadius: 28 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sheetKicker: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.5, color: colors.gold },
  sheetTitle: { fontFamily: fonts.display, fontSize: 21, lineHeight: 25, color: colors.ink },
  sheetAuthor: { fontFamily: fonts.uiSemi, fontSize: 12.5, color: colors.soft, marginTop: 3 },
  sheetMeta: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.muted, flex: 1 },
  sheetLoading: { alignItems: 'center', paddingVertical: 16 },
  sheetSynopsis: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19.5, color: colors.soft, marginTop: 14 },
  sheetFootnote: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 15.5, color: colors.muted },

  busyBox: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: 'rgba(255,201,122,0.09)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.28)' },
  busyTitle: { fontFamily: fonts.uiBold, fontSize: 12.5, color: colors.ink },
  busyStep: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 16, color: colors.muted, marginTop: 2 },
  busyError: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 17, color: colors.rose, marginTop: 10 },

  limitBox: { marginTop: 14, padding: 13, borderRadius: 18, backgroundColor: 'rgba(255,201,122,0.09)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.3)' },
  limitTitle: { fontFamily: fonts.uiBold, fontSize: 13, color: '#FFE3B8' },
  limitText: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 17.5, color: colors.soft, marginTop: 6 },
  retryMini: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  retryMiniText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.ink },
});

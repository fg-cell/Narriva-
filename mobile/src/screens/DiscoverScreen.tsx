import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AudioLines,
  BookOpen,
  ChevronRight,
  Clock,
  EyeOff,
  Flame,
  Globe,
  Headphones,
  Moon,
  Orbit,
  Palette,
  Play,
  Sparkles,
  Star,
  Sun,
  WandSparkles,
} from 'lucide-react-native';
import type { OpenAt } from '../../App';
import { BOOKS, Book, MOODS, MoodKey } from '../data/stories';
import { todaySeconds, useApp } from '../state/AppState';
import { colors, fonts, glow } from '../theme';
import BookCover from '../components/BookCover';
import { Glass, GradientButton, PressableScale, ProgressRing, Reveal, SectionTitle } from '../components/ui';
import { AvatarButton, MenuButton } from './SideMenu';
import { tap } from '../utils/feedback';

const USE_NATIVE = Platform.OS !== 'web';
const GENRES = ['All', 'Fantasy', 'Mystery', 'Romance', 'Adventure'] as const;

function FloatingCover({ book, width }: { book: Book; width: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(t, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -9] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '-3.2deg'] });
  const height = Math.round(width * 1.5);
  return (
    <Animated.View style={{ transform: [{ translateY }, { rotate }], marginVertical: 6 }}>
      <View style={{ width, height, borderRadius: 16 }}>
        <BookCover book={book} width={width} radius={16} />
      </View>
    </Animated.View>
  );
}

function ContinueCard({ book, onOpen }: { book: Book; onOpen: () => void }) {
  const { bookProgress } = useApp();
  const p = bookProgress(book.id);
  const mood: MoodKey = p.mood ?? 'warm';
  const percent = Math.round(p.fraction * 100);
  return (
    <PressableScale onPress={onOpen} scaleTo={0.975}>
      <Glass radius={26} sheen="#FFD58F" style={styles.continueCard}>
        <View style={glow(book.cover.via, 0.5)}>
          <BookCover book={book} width={62} radius={10} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles size={12} color={colors.gold} strokeWidth={2.4} />
            <Text style={styles.eyebrowGold}>{p.finished ? 'FINISHED — READ IT AGAIN' : 'CONTINUE YOUR STORY'}</Text>
          </View>
          <Text style={styles.continueTitle} numberOfLines={2}>
            {book.title}
          </Text>
          <Text style={styles.continueMeta}>
            {p.finished ? `${p.pages} pages · completed` : `Page ${p.page + 1} of ${Math.max(1, p.pages)} · ${MOODS[mood].label}`}
          </Text>
          <View style={styles.progressTrack}>
            <LinearGradient colors={['#FFD58F', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.progressFill, { width: `${Math.max(6, percent)}%` }]} />
          </View>
        </View>
        <ProgressRing size={52} stroke={5} progress={p.finished ? 1 : p.fraction} gradient={[book.cover.from, book.cover.via]}>
          <Text style={styles.ringText}>{percent}%</Text>
        </ProgressRing>
      </Glass>
    </PressableScale>
  );
}

function Spotlight({ book, onOpen }: { book: Book; onOpen: () => void }) {
  return (
    <Glass radius={30} sheen={book.cover.from} style={styles.spotlight}>
      {/* Aura behind the cover */}
      <View pointerEvents="none" style={[styles.spotAura, { backgroundColor: book.cover.via }]} />
      <LinearGradient colors={[book.cover.from, book.cover.via, 'rgba(0,0,0,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.spotAura} pointerEvents="none" />

      <View style={styles.spotBadgeRow}>
        <View style={styles.spotBadge}>
          <Sparkles size={11} color={colors.gold} strokeWidth={2.4} />
          <Text style={styles.spotBadgeText}>TONIGHT&apos;S SPOTLIGHT</Text>
        </View>
        <View style={styles.spotBadgeGhost}>
          <Text style={styles.spotBadgeGhostText}>{book.genre.toUpperCase()}</Text>
        </View>
      </View>

      <FloatingCover book={book} width={148} />

      <Text style={styles.spotTitle}>{book.title}</Text>
      <Text style={styles.spotTagline}>{book.tagline}</Text>

      <View style={styles.spotMetaRow}>
        <View style={styles.spotMeta}>
          <Clock size={13} color={colors.gold} strokeWidth={2.2} />
          <Text style={styles.spotMetaText}>{book.minutes} min</Text>
        </View>
        {book.rating != null ? (
          <>
            <View style={styles.spotDot} />
            <View style={styles.spotMeta}>
              <Star size={13} color={colors.gold} strokeWidth={2.2} fill={colors.gold} />
              <Text style={styles.spotMetaText}>{book.rating.toFixed(1)}</Text>
            </View>
          </>
        ) : null}
        {book.listeners ? (
          <>
            <View style={styles.spotDot} />
            <View style={styles.spotMeta}>
              <Headphones size={13} color={colors.gold} strokeWidth={2.2} />
              <Text style={styles.spotMetaText}>{book.listeners} listening</Text>
            </View>
          </>
        ) : null}
      </View>

      <GradientButton label="Start listening" icon={<Play size={16} color="#24122B" fill="#24122B" strokeWidth={2.4} />} onPress={onOpen} glowColor={book.cover.via} style={{ marginTop: 18, minWidth: 220 }} />
      <Text style={styles.spotHint}>Opens the book — tap Listen when you want the narrator to begin.</Text>
    </Glass>
  );
}

/** Banner that leads to the online (Project Gutenberg) library. */
function OnlineBanner({ onOpen, saved }: { onOpen: () => void; saved: number }) {
  return (
    <PressableScale onPress={() => { tap(); onOpen(); }} scaleTo={0.975} accessibilityLabel="Open the online library">
      <Glass radius={24} sheen="#7CECD0" style={styles.onlineCard}>
        <LinearGradient colors={['rgba(124,236,208,0.22)', 'rgba(111,91,255,0.10)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={styles.onlineIcon}>
          <Globe size={22} color="#0E2A26" strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.onlineEyebrow}>ONLINE LIBRARY · PROJECT GUTENBERG</Text>
          <Text style={styles.onlineTitle}>A whole world of classics</Text>
          <Text style={styles.onlineText}>
            Search thousands of public-domain ebooks and read them right here, with the narrator and the page working as usual.
            {saved > 0 ? ` ${saved} on your online shelf.` : ''}
          </Text>
        </View>
        <View style={styles.onlineArrow}>
          <ChevronRight size={18} color="#0E2A26" strokeWidth={2.6} />
        </View>
      </Glass>
    </PressableScale>
  );
}

function DiscoverScreen({
  onOpenBook,
  onGoUniverse,
  onOpenMenu,
  onOpenOnline,
  onOpenProfile,
}: {
  onOpenBook: (id: string, at?: OpenAt) => void;
  onGoUniverse: () => void;
  onOpenMenu: () => void;
  onOpenOnline: () => void;
  onOpenProfile: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { continueBook, continueWord, stats, bookProgress, profile, openOnlineCount } = useApp();
  const [genre, setGenre] = useState<(typeof GENRES)[number]>('All');
  const [nudge, setNudge] = useState(false);

  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Still awake' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const GreetIcon = hour >= 19 || hour < 6 ? Moon : Sun;

  const spotlight = useMemo(() => BOOKS[0], []);
  const filtered = useMemo(() => BOOKS.filter((b) => genre === 'All' || b.genre === genre), [genre]);
  const listenedMin = Math.round(todaySeconds(stats) / 60);
  const goalPct = Math.min(1, listenedMin / Math.max(1, stats.goalMinutes));
  const continueOpen = continueBook ? () => { tap(); onOpenBook(continueBook.id, { word: continueWord }); } : null;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 128 + insets.bottom }}
      >
        {/* Header: menu, brand, online library shortcut, profile avatar */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
            <MenuButton onPress={onOpenMenu} />
            <View style={styles.logoMark}>
              <LinearGradient colors={['#FFD58F', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <BookOpen size={18} color="#24122B" strokeWidth={2.5} style={{ position: 'relative', zIndex: 1 }} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.brand}>Narriva</Text>
              <Text style={styles.brandSub} numberOfLines={1}>BEYOND READING</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PressableScale onPress={() => { tap(); onOpenOnline(); }} scaleTo={0.92} accessibilityLabel="Online library">
              <View style={styles.onlineBtn}>
                <Globe size={18} color={colors.mint} strokeWidth={2.2} />
              </View>
            </PressableScale>
            <AvatarButton onPress={() => { tap(); onOpenProfile(); }} size={38} />
          </View>
        </View>

        {nudge ? (
          <Reveal delay={0} distance={10} style={{ paddingHorizontal: 22, marginTop: 8 }}>
            <Glass radius={20} sheen="#FFD58F" style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.nudgeIcon}>
                <Flame size={18} color={colors.gold} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nudgeTitle}>Tonight&apos;s listening goal</Text>
                <Text style={styles.nudgeText}>
                  {listenedMin} of {stats.goalMinutes} min listened · {listenedMin >= stats.goalMinutes ? 'goal reached — beautiful.' : `${stats.goalMinutes - listenedMin} min to go. Open any book and let it read to you.`}
                </Text>
                <View style={styles.progressTrack}>
                  <LinearGradient colors={['#FFD58F', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.progressFill, { width: `${Math.max(5, goalPct * 100)}%` }]} />
                </View>
              </View>
            </Glass>
          </Reveal>
        ) : null}

        {/* Hero */}
        <Reveal delay={40} style={{ paddingHorizontal: 22, marginTop: 24 }}>
          <View style={styles.greetRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
              <GreetIcon size={13} color={colors.gold} strokeWidth={2.2} />
              <Text style={styles.greet} numberOfLines={1}>
                {greeting.toUpperCase()}, {(profile?.name ?? 'READER').toUpperCase()}
              </Text>
            </View>
            <PressableScale onPress={() => { tap(); setNudge((v) => !v); }} scaleTo={0.94} accessibilityLabel="Tonight's listening nudge">
              <View style={styles.goalPill}>
                <Flame size={11} color={colors.gold} strokeWidth={2.4} />
                <Text style={styles.goalPillText}>{listenedMin}/{stats.goalMinutes} min</Text>
              </View>
            </PressableScale>
          </View>
          <Text style={styles.heroTitle}>Beyond reading.</Text>
          <Text style={styles.heroTitleItalic}>
            Into the <Text style={{ color: colors.gold }}>story.</Text>
          </Text>
          <Text style={styles.heroSub}>
            No player. No timeline. Tap Listen when you want the narrator to begin — and watch the page change mood with every scene.
          </Text>
          <View style={styles.heroCtas}>
            <GradientButton
              label={continueBook ? (bookProgress(continueBook.id).finished ? 'Listen again' : 'Continue listening') : 'Open the library'}
              icon={<Headphones size={17} color="#24122B" strokeWidth={2.4} />}
              onPress={() => { tap(); if (continueOpen) continueOpen(); else onOpenBook(BOOKS[0].id, 0); }}
              glowColor="#FF8A5B"
            />
            <PressableScale onPress={() => { tap(); onGoUniverse(); }} style={{ borderRadius: 999 }}>
              <View style={styles.ghostBtn}>
                <Orbit size={16} color={colors.ink} strokeWidth={2.2} />
                <Text style={styles.ghostBtnText}>Story Universe</Text>
              </View>
            </PressableScale>
          </View>
        </Reveal>

        {/* Continue reading */}
        {continueBook && continueOpen ? (
          <Reveal delay={120} style={{ paddingHorizontal: 22, marginTop: 24 }}>
            <ContinueCard book={continueBook} onOpen={continueOpen} />
          </Reveal>
        ) : null}

        {/* Online library */}
        <Reveal delay={150} style={{ paddingHorizontal: 22, marginTop: 18 }}>
          <OnlineBanner onOpen={onOpenOnline} saved={openOnlineCount} />
        </Reveal>

        {/* Spotlight */}
        <Reveal delay={180} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <Spotlight book={spotlight} onOpen={() => { tap(); onOpenBook(spotlight.id, 0); }} />
        </Reveal>

        {/* Genre filter */}
        <Reveal delay={220} style={{ marginTop: 30 }}>
          <View style={{ paddingHorizontal: 22 }}>
            <SectionTitle title="Curated for you" caption="Smart picks that match your evening" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 8 }} style={{ marginBottom: 16 }}>
            {GENRES.map((g) => {
              const active = genre === g;
              return (
                <PressableScale
                  key={g}
                  onPress={() => {
                    tap();
                    setGenre(g);
                  }}
                  scaleTo={0.94}
                >
                  <View style={[styles.genreChip, active && styles.genreChipActive]}>
                    {active ? <Sparkles size={12} color="#24122B" strokeWidth={2.6} /> : null}
                    <Text style={[styles.genreChipText, active && { color: '#24122B' }]}>{g}</Text>
                  </View>
                </PressableScale>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 16, paddingBottom: 6 }}>
            {filtered.map((b) => {
              const p = bookProgress(b.id);
              return (
                <PressableScale key={b.id} onPress={() => { tap(); onOpenBook(b.id, p.started && !p.finished ? { word: p.words } : 0); }} scaleTo={0.95} style={{ width: 132 }}>
                  <View style={{ borderRadius: 14 }}>
                    <BookCover book={b} width={132} radius={14} />
                    {p.started ? (
                      <View style={styles.startedPill}>
                        <Text style={styles.startedPillText}>{p.finished ? 'FINISHED' : `PAGE ${p.page + 1}`}</Text>
                      </View>
                    ) : (
                      <View style={styles.newPill}>
                        <Sparkles size={9} color="#24122B" strokeWidth={2.8} />
                        <Text style={styles.newPillText}>NEW</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.shelfTitle} numberOfLines={2}>
                    {b.title}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 }}>
                    <Text style={styles.shelfAuthor} numberOfLines={1}>
                      {b.author}
                    </Text>
                    {b.rating != null ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Star size={10} color={colors.gold} strokeWidth={2.2} fill={colors.gold} />
                        <Text style={styles.shelfRating}>{b.rating.toFixed(1)}</Text>
                      </View>
                    ) : null}
                  </View>
                </PressableScale>
              );
            })}
          </ScrollView>
        </Reveal>

        {/* Smart touches */}
        <Reveal delay={260} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle title="Quietly smart" caption="It works while you simply hold the book" />
          <View style={styles.smartGrid}>
            {[
              { icon: AudioLines, tint: '#FFB35C', title: 'Voice starts itself', text: 'Open or turn a page — narration simply continues.' },
              { icon: Palette, tint: '#FF8FB1', title: 'Mood follows story', text: 'Light, colour and glow shift with every scene.' },
              { icon: EyeOff, tint: '#9A8CFF', title: 'Controls fade away', text: 'Tap to peek. The menu stays one tap away.' },
              { icon: WandSparkles, tint: '#7CECD0', title: 'Remembers you', text: 'Returns to your page with a short recap of the story.' },
            ].map((f, i) => {
              const Icon = f.icon;
              return (
                <Glass key={i} radius={20} style={styles.smartCard}>
                  <View style={[styles.smartIcon, { backgroundColor: `${f.tint}22`, borderColor: `${f.tint}55` }]}>
                    <Icon size={17} color={f.tint} strokeWidth={2.2} />
                  </View>
                  <Text style={styles.smartTitle}>{f.title}</Text>
                  <Text style={styles.smartText}>{f.text}</Text>
                </Glass>
              );
            })}
          </View>
        </Reveal>

        {/* Footer note */}
        <Reveal delay={300} style={{ paddingHorizontal: 22, marginTop: 28, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Sparkles size={13} color={colors.gold} strokeWidth={2} />
            <Text style={styles.footerText}>Take a breath. Pick a story. Let it read to you.</Text>
          </View>
          <Text style={styles.footerMeta}>Narriva · built with Expo</Text>
        </Reveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 6, gap: 8 },
  logoMark: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brand: { fontFamily: fonts.display, fontSize: 22, color: colors.ink, lineHeight: 25 },
  brandSub: { fontFamily: fonts.uiBold, fontSize: 8, letterSpacing: 1.7, color: colors.gold },
  onlineBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(124,236,208,0.12)', borderWidth: 1, borderColor: 'rgba(124,236,208,0.4)' },

  nudgeIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,201,122,0.14)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.4)', alignItems: 'center', justifyContent: 'center' },
  nudgeTitle: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.ink, marginBottom: 2 },
  nudgeText: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.soft, lineHeight: 16, marginBottom: 8 },

  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  greet: { fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 2, color: colors.gold, flexShrink: 1 },
  goalPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,201,122,0.1)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.3)' },
  goalPillText: { fontFamily: fonts.uiBold, fontSize: 10, color: colors.gold },
  heroTitle: { fontFamily: fonts.display, fontSize: 46, lineHeight: 50, color: colors.ink, letterSpacing: -0.8 },
  heroTitleItalic: { fontFamily: fonts.displayItalic, fontSize: 46, lineHeight: 54, color: colors.ink, letterSpacing: -0.4 },
  heroSub: { fontFamily: fonts.uiMedium, fontSize: 14, lineHeight: 22, color: colors.soft, marginTop: 12, maxWidth: 420, opacity: 0.88 },
  heroCtas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 20 },
  ghostBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 18, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.lineStrong },
  ghostBtnText: { fontFamily: fonts.uiBold, fontSize: 14, color: colors.ink },

  continueCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingRight: 16 },
  eyebrowGold: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.6, color: colors.gold },
  continueTitle: { fontFamily: fonts.display, fontSize: 19, color: colors.ink, lineHeight: 23, marginTop: 4 },
  continueMeta: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.muted, marginTop: 3, marginBottom: 9 },
  progressTrack: { height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', flex: 1 },
  progressFill: { height: '100%', borderRadius: 4 },
  ringText: { fontFamily: fonts.uiExtra, fontSize: 11.5, color: colors.ink },

  onlineCard: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, paddingRight: 12, overflow: 'hidden' },
  onlineIcon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#8FF0C4', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  onlineEyebrow: { fontFamily: fonts.uiBold, fontSize: 8.5, letterSpacing: 1.4, color: colors.mint, marginBottom: 3 },
  onlineTitle: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 22, color: colors.ink },
  onlineText: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 16.5, color: colors.soft, marginTop: 3, opacity: 0.9 },
  onlineArrow: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#8FF0C4' },

  spotlight: { alignItems: 'center', paddingHorizontal: 22, paddingTop: 18, paddingBottom: 22, overflow: 'hidden' },
  spotAura: { position: 'absolute', top: -40, alignSelf: 'center', width: 260, height: 300, borderRadius: 150, opacity: 0.28 },
  spotBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', marginBottom: 10 },
  spotBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: colors.line },
  spotBadgeText: { fontFamily: fonts.uiBold, fontSize: 9, letterSpacing: 1.5, color: colors.gold },
  spotBadgeGhost: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  spotBadgeGhostText: { fontFamily: fonts.uiBold, fontSize: 9, letterSpacing: 1.5, color: colors.soft },
  spotTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.ink, textAlign: 'center', marginTop: 16, letterSpacing: -0.2 },
  spotTagline: { fontFamily: fonts.displayItalic, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: 'center', marginTop: 8, maxWidth: 320 },
  spotMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  spotMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  spotMetaText: { fontFamily: fonts.uiSemi, fontSize: 12, color: colors.soft },
  spotDot: { width: 3, height: 3, borderRadius: 3, backgroundColor: colors.faint },
  spotHint: { fontFamily: fonts.uiMedium, fontSize: 11, color: colors.muted, marginTop: 11, textAlign: 'center' },

  genreChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 15, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  genreChipActive: { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' },
  genreChipText: { fontFamily: fonts.uiBold, fontSize: 12.5, color: colors.soft },
  shelfTitle: { fontFamily: fonts.displaySemi, fontSize: 15.5, lineHeight: 19, color: colors.ink, marginTop: 9 },
  shelfAuthor: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.muted, flex: 1, marginRight: 6 },
  shelfRating: { fontFamily: fonts.uiBold, fontSize: 11.5, color: colors.gold },
  startedPill: { position: 'absolute', top: 8, left: 14, backgroundColor: 'rgba(8,6,18,0.72)', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  startedPillText: { fontFamily: fonts.uiBold, fontSize: 8.5, letterSpacing: 1.2, color: colors.gold },
  newPill: { position: 'absolute', top: 8, left: 14, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFD58F', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 8 },
  newPillText: { fontFamily: fonts.uiExtra, fontSize: 8.5, letterSpacing: 1, color: '#24122B' },

  smartGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  smartCard: { width: '48%', flexGrow: 1, padding: 15, minHeight: 138 },
  smartIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 11 },
  smartTitle: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink, marginBottom: 4 },
  smartText: { fontFamily: fonts.uiMedium, fontSize: 11.8, lineHeight: 17, color: colors.muted },

  footerText: { fontFamily: fonts.displayItalic, fontSize: 14, color: colors.soft, textAlign: 'center' },
  footerMeta: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.faint, marginTop: 6, letterSpacing: 0.6 },
});

// Keeps the home screen out of the tab-switch render path: it only re-renders when its props or saved reading data change.
export default memo(DiscoverScreen);

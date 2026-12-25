import React, { memo, useId, useMemo, useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from 'react-native-svg';
import {
  Anchor,
  ArrowRight,
  BookOpen,
  Compass,
  Crown,
  Feather,
  Flame,
  Heart,
  House,
  Info,
  Landmark,
  Lamp,
  Leaf,
  Library,
  LibraryBig,
  Lock,
  Mail,
  Maximize2,
  Moon,
  Orbit,
  Sailboat,
  ScrollText,
  Search,
  SlidersHorizontal,
  Sparkles,
  TentTree,
  TreePine,
  Users,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react-native';
import type { OpenAt } from '../../App';
import { BOOKS, Book, MOODS, Mood, MoodKey, StoryCharacter } from '../data/stories';
import { useApp } from '../state/AppState';
import { colors, fonts, glow } from '../theme';
import BookCover from '../components/BookCover';
import { Glass, GradientButton, IconButton, PressableScale, Reveal, SectionTitle } from '../components/ui';
import { AvatarButton, MenuButton } from './SideMenu';
import { tap } from '../utils/feedback';

const UNI_ICONS: Record<string, typeof Flame> = {
  flame: Flame,
  anchor: Anchor,
  'scroll-text': ScrollText,
  library: Library,
  'key-round': Compass,
  'hat-glasses': Moon,
  feather: Feather,
  mail: Mail,
  heart: Heart,
  leaf: Leaf,
  compass: Compass,
  sailboat: Sailboat,
  'tent-tree': TentTree,
  tree: TreePine,
  waves: Waves,
  house: House,
  'library-big': LibraryBig,
  lamp: Lamp,
  lock: Lock,
  landmark: Landmark,
  wind: Wind,
  zap: Zap,
};

/** How many wallpapers the free plan can preview in each style. */
const FREE_WALLPAPERS = 2;

/** Wallpaper styles: scene atmosphere, ebook-style poster, and character cards. */
type WallKind = 'atmosphere' | 'book' | 'characters';
/** Every wallpaper remembers the book it belongs to, so previews opened from search results show the right story. */
type WallPreview =
  | { kind: 'atmosphere'; mood: MoodKey; bookId: string }
  | { kind: 'book'; variant: number; bookId: string }
  | { kind: 'characters'; index: number; bookId: string };

const WALL_KINDS: { key: WallKind; label: string }[] = [
  { key: 'atmosphere', label: 'Atmosphere' },
  { key: 'book', label: 'Ebook poster' },
  { key: 'characters', label: 'Characters' },
];

const BOOK_POSTERS: { key: string; label: string; note: string }[] = [
  { key: 'classic', label: 'Classic edition', note: 'Framed cover' },
  { key: 'quote', label: 'Opening line', note: 'Tagline poster' },
  { key: 'midnight', label: 'Midnight', note: 'Dark monogram' },
];

/** Open a Pinterest search for ebook / character wallpaper ideas. No Pinterest account is connected. */
function pinterestUrl(query: string): string {
  return `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`;
}

/** One searchable wallpaper. `title` is what sits under the card, `hay` is everything the search bar matches against. */
type WallHit = {
  key: string;
  bookId: string;
  kind: WallKind;
  mood?: MoodKey;
  variant?: number;
  index?: number;
  title: string;
  sub: string;
  locked: boolean;
  hay: string;
};

const wallKindNoun = (kind: WallKind) => (kind === 'atmosphere' ? 'wallpaper' : kind === 'book' ? 'ebook poster' : 'character card');

/** Index every wallpaper of one book: its moods, its ebook posters and its cast cards. */
function wallHitsFor(b: Book, isPlus: boolean): WallHit[] {
  const base = `${b.title} ${b.author} ${b.genre}`.toLowerCase();
  const hits: WallHit[] = [];
  b.wallpaperMoods.forEach((k, i) => {
    const m = MOODS[k];
    hits.push({
      key: `${b.id}:atmosphere:${k}:${i}`,
      bookId: b.id,
      kind: 'atmosphere',
      mood: k,
      title: m.label,
      sub: m.note,
      locked: !isPlus && i >= FREE_WALLPAPERS,
      hay: `${base} ${m.label} ${m.note} ${m.key} atmosphere mood scene wallpaper`.toLowerCase(),
    });
  });
  BOOK_POSTERS.forEach((bp, i) => {
    hits.push({
      key: `${b.id}:book:${bp.key}`,
      bookId: b.id,
      kind: 'book',
      variant: i,
      title: bp.label,
      sub: bp.note,
      locked: !isPlus && i >= FREE_WALLPAPERS,
      hay: `${base} ${bp.label} ${bp.note} ${b.tagline} ebook poster cover book wallpaper`.toLowerCase(),
    });
  });
  b.characters.forEach((ch, i) => {
    hits.push({
      key: `${b.id}:characters:${ch.name}`,
      bookId: b.id,
      kind: 'characters',
      index: i,
      title: ch.name,
      sub: ch.role,
      locked: !isPlus && i >= FREE_WALLPAPERS,
      hay: `${base} ${ch.name} ${ch.role} ${ch.desc} character card cast wallpaper`.toLowerCase(),
    });
  });
  return hits;
}

/* ---------- Wallpaper art, drawn from each mood's palette ---------- */
function WallpaperArt({ book, mood, compact, lift = 30 }: { book: Book; mood: Mood; compact?: boolean; lift?: number }) {
  const size = compact ? 132 : 300;
  // Gradient ids must be unique per instance: duplicate ids across mounted SVGs collide in the DOM on web.
  const glowId = `wp-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={{ flex: 1, width: '100%', height: '100%', overflow: 'hidden' }}>
      <LinearGradient colors={mood.bg} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 200 340" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={mood.glow} stopOpacity={0.85} />
            <Stop offset="0.55" stopColor={mood.glow} stopOpacity={0.25} />
            <Stop offset="1" stopColor={mood.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={100} cy={104} r={size * 0.42} fill={`url(#${glowId})`} />
        <Circle cx={100} cy={104} r={58} stroke="rgba(255,255,255,0.25)" strokeWidth={0.8} fill="none" />
        <Circle cx={100} cy={104} r={78} stroke="rgba(255,255,255,0.14)" strokeWidth={0.8} fill="none" strokeDasharray="2 6" />
        <Circle cx={100} cy={104} r={34} fill={mood.glow} opacity={0.9} />
        {/* Horizon arcs */}
        <Circle cx={100} cy={300} r={150} stroke="rgba(255,255,255,0.16)" strokeWidth={1} fill="none" />
        <Circle cx={100} cy={300} r={120} stroke="rgba(255,255,255,0.10)" strokeWidth={1} fill="none" />
        {Array.from({ length: 26 }, (_, i) => {
          const s = 7 + i * 3571;
          const x = ((s * 9301 + 49297) % 233280) / 233280;
          const y = ((s * 233 + 7919) % 100003) / 100003;
          return <Circle key={i} cx={x * 200} cy={y * 230} r={i % 6 === 0 ? 1.2 : 0.7} fill="#FFFFFF" opacity={0.3 + (i % 4) * 0.1} />;
        })}
      </Svg>
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View style={{ position: 'absolute', left: 14, right: 14, bottom: compact ? 12 : lift, alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: compact ? 7.5 : 10, letterSpacing: 2, color: 'rgba(255,255,255,0.75)', marginBottom: compact ? 4 : 8 }}>{book.genre.toUpperCase()}</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: compact ? 16 : 30, lineHeight: compact ? 19 : 35, color: '#FFF9F0', textAlign: 'center' }} numberOfLines={3}>{book.title}</Text>
        <View style={{ width: 28, height: 2, borderRadius: 2, backgroundColor: mood.glow, marginVertical: compact ? 6 : 12 }} />
        <Text style={{ fontFamily: fonts.uiSemi, fontSize: compact ? 8.5 : 12, letterSpacing: 1.4, color: 'rgba(255,255,255,0.8)' }}>{mood.label.toUpperCase()} · {mood.note.toUpperCase()}</Text>
        {!compact ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 3, color: 'rgba(255,255,255,0.55)', marginTop: 22 }}>NARRIVA · STORY UNIVERSE</Text> : null}
      </View>
    </View>
  );
}

/* ---------- Ebook-poster wallpaper: an editorial cover drawn from the book's own palette ---------- */
function EbookPoster({ book, variant, compact, lift = 30 }: { book: Book; variant: number; compact?: boolean; lift?: number }) {
  const c = book.cover;
  const colors3: [string, string, string] =
    variant === 0 ? [c.from, c.via, c.to] : variant === 1 ? [c.via, c.from, c.to] : ['#0C0A1A', c.to, '#04030A'];
  const initial = book.title.trim().charAt(0).toUpperCase();
  const glowId = `eb-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={{ flex: 1, width: '100%', height: '100%', overflow: 'hidden' }}>
      <LinearGradient colors={colors3} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 200 340" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={c.accent} stopOpacity={0.5} />
            <Stop offset="0.6" stopColor={c.accent} stopOpacity={0.12} />
            <Stop offset="1" stopColor={c.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={150} cy={58} r={92} fill={`url(#${glowId})`} />
        <Circle cx={100} cy={compact ? 96 : 112} r={74} stroke="rgba(255,255,255,0.2)" strokeWidth={0.8} fill="none" />
        <Circle cx={100} cy={compact ? 96 : 112} r={62} stroke="rgba(255,255,255,0.14)" strokeWidth={0.8} fill="none" strokeDasharray="1.5 5" />
      </Svg>

      {variant === 2 ? (
        <Text style={{ position: 'absolute', alignSelf: 'center', top: compact ? 8 : 26, fontFamily: fonts.display, fontSize: compact ? 108 : 250, lineHeight: compact ? 120 : 270, color: 'rgba(255,255,255,0.09)' }} pointerEvents="none">
          {initial}
        </Text>
      ) : null}

      {/* Inner editorial frame */}
      <View style={{ position: 'absolute', left: compact ? 8 : 18, right: compact ? 8 : 18, top: compact ? 8 : 18, bottom: compact ? 8 : 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)', borderRadius: compact ? 10 : 14 }} pointerEvents="none" />
      {variant === 0 ? (
        <View style={{ position: 'absolute', left: compact ? 11 : 24, right: compact ? 11 : 24, top: compact ? 11 : 24, bottom: compact ? 11 : 24, borderWidth: 0.7, borderColor: 'rgba(255,255,255,0.18)', borderRadius: compact ? 8 : 10 }} pointerEvents="none" />
      ) : null}

      {variant === 1 ? (
        /* Quote poster — the opening line leads */
        <View style={{ position: 'absolute', left: compact ? 14 : 30, right: compact ? 14 : 30, top: compact ? 40 : 132, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.display, fontSize: compact ? 34 : 76, lineHeight: compact ? 34 : 70, color: c.accent, opacity: 0.7, marginBottom: compact ? -2 : 0 }}>&ldquo;</Text>
          <Text style={{ fontFamily: fonts.displayItalic, fontSize: compact ? 13.5 : 28, lineHeight: compact ? 17 : 36, color: '#FFF9F0', textAlign: 'center' }} numberOfLines={compact ? 6 : 7}>
            {book.tagline}
          </Text>
          <View style={{ width: 24, height: 2, borderRadius: 2, backgroundColor: c.accent, marginVertical: compact ? 10 : 20, opacity: 0.8 }} />
          <Text style={{ fontFamily: fonts.uiBold, fontSize: compact ? 8.5 : 13, letterSpacing: 1.6, color: 'rgba(255,255,255,0.9)', textAlign: 'center' }} numberOfLines={2}>
            {book.title.toUpperCase()}
          </Text>
          <Text style={{ fontFamily: fonts.uiSemi, fontSize: compact ? 7.5 : 12, letterSpacing: 1.2, color: 'rgba(255,255,255,0.65)', marginTop: compact ? 4 : 8, textAlign: 'center' }} numberOfLines={1}>
            {book.author.toUpperCase()}
          </Text>
        </View>
      ) : (
        /* Cover poster — classic & midnight */
        <View style={{ position: 'absolute', left: compact ? 12 : 26, right: compact ? 12 : 26, bottom: compact ? 18 : 64, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: compact ? 7 : 10, letterSpacing: 2.2, color: c.accent, opacity: 0.9, marginBottom: compact ? 6 : 12 }}>
            {variant === 2 ? 'A NARRIVA EDITION' : book.genre.toUpperCase()}
          </Text>
          <Text style={{ fontFamily: fonts.display, fontSize: compact ? 19 : 40, lineHeight: compact ? 21 : 44, color: '#FFF9F0', textAlign: 'center' }} numberOfLines={compact ? 3 : 4}>
            {book.title}
          </Text>
          <View style={{ width: compact ? 22 : 40, height: 2, borderRadius: 2, backgroundColor: c.accent, marginVertical: compact ? 7 : 16 }} />
          <Text style={{ fontFamily: fonts.uiSemi, fontSize: compact ? 8 : 13, letterSpacing: 1.8, color: 'rgba(255,255,255,0.85)', textAlign: 'center' }} numberOfLines={1}>
            {book.author.toUpperCase()}
          </Text>
        </View>
      )}
      {!compact ? <Text style={{ position: 'absolute', alignSelf: 'center', bottom: 30, fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 3, color: 'rgba(255,255,255,0.55)' }}>NARRIVA · EBOOK POSTER</Text> : null}
    </View>
  );
}

/* ---------- Character-card wallpaper: a portrait card for one member of the cast ---------- */
function CharacterCardArt({ book, ch, compact, lift = 34 }: { book: Book; ch: StoryCharacter; compact?: boolean; lift?: number }) {
  const Icon = UNI_ICONS[ch.icon] ?? Sparkles;
  const glowId = `cc-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={{ flex: 1, width: '100%', height: '100%', overflow: 'hidden' }}>
      <LinearGradient colors={['#1A1330', ch.tint, '#07060F']} locations={[0, 0.58, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 200 340" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
            <Stop offset="0.45" stopColor={ch.tint} stopOpacity={0.35} />
            <Stop offset="1" stopColor={ch.tint} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={100} cy={compact ? 74 : 128} r={compact ? 62 : 128} fill={`url(#${glowId})`} />
        {/* Halo rings — a little tarot-card feel */}
        <Circle cx={100} cy={compact ? 74 : 128} r={compact ? 42 : 88} stroke="rgba(255,255,255,0.4)" strokeWidth={0.9} fill="none" />
        <Circle cx={100} cy={compact ? 74 : 128} r={compact ? 52 : 108} stroke="rgba(255,255,255,0.2)" strokeWidth={0.8} fill="none" strokeDasharray="2 6" />
        {Array.from({ length: 14 }, (_, i) => {
          const s = 11 + i * 4219;
          const x = ((s * 9301 + 49297) % 233280) / 233280;
          const y = ((s * 233 + 7919) % 100003) / 100003;
          return <Circle key={i} cx={x * 200} cy={y * 250} r={i % 5 === 0 ? 1.1 : 0.7} fill="#FFFFFF" opacity={0.25 + (i % 4) * 0.1} />;
        })}
      </Svg>

      <View style={{ position: 'absolute', left: compact ? 8 : 18, right: compact ? 8 : 18, top: compact ? 8 : 18, bottom: compact ? 8 : 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', borderRadius: compact ? 10 : 16 }} pointerEvents="none" />

      {/* Portrait emblem */}
      <View style={{ position: 'absolute', alignSelf: 'center', top: compact ? 34 : 62, width: compact ? 80 : 180, height: compact ? 80 : 180, borderRadius: compact ? 40 : 90, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,6,18,0.42)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)' }}>
        <Icon size={compact ? 38 : 88} color="#FFF9F0" strokeWidth={1.8} />
      </View>

      <View style={{ position: 'absolute', left: compact ? 12 : 26, right: compact ? 12 : 26, top: compact ? 124 : 272, alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: compact ? 7 : 10, letterSpacing: 2, color: '#FFF9F0', opacity: 0.85, marginBottom: compact ? 3 : 8, textAlign: 'center' }} numberOfLines={1}>
          {ch.role.toUpperCase()}
        </Text>
        <Text style={{ fontFamily: fonts.display, fontSize: compact ? 15.5 : 34, lineHeight: compact ? 18 : 38, color: '#FFF9F0', textAlign: 'center' }} numberOfLines={2}>
          {ch.name}
        </Text>
      </View>

      {!compact ? (
        <View style={{ position: 'absolute', left: 34, right: 34, bottom: lift + 36, alignItems: 'center' }}>
          <View style={{ width: 36, height: 2, borderRadius: 2, backgroundColor: '#FFF9F0', opacity: 0.7, marginBottom: 14 }} />
          <Text style={{ fontFamily: fonts.displayItalic, fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.92)', textAlign: 'center' }} numberOfLines={4}>
            {ch.desc}
          </Text>
        </View>
      ) : null}

      <View style={{ position: 'absolute', left: compact ? 10 : 24, right: compact ? 10 : 24, bottom: compact ? 18 : 32, alignItems: 'center' }}>
        {compact ? (
          <Text style={{ fontFamily: fonts.uiSemi, fontSize: 7, letterSpacing: 0.8, color: 'rgba(255,255,255,0.75)', textAlign: 'center' }} numberOfLines={1}>
            {book.title.toUpperCase()}
          </Text>
        ) : (
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 3, color: 'rgba(255,255,255,0.7)' }} numberOfLines={1}>
            NARRIVA · {book.title.toUpperCase()}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Little note card used where an online classic has no hand-curated content yet. */
function NoteCard({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <Glass radius={22} style={styles.noteCard}>
      <View style={styles.noteIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.noteTitle}>{title}</Text>
        <Text style={styles.noteText}>{text}</Text>
      </View>
    </Glass>
  );
}

/** One wallpaper in the search results grid — drawn with that wallpaper's own book, not the selected one. */
function WallHitCard({ hit, book, onOpen, onPlus }: { hit: WallHit; book: Book; onOpen: () => void; onPlus: () => void }) {
  const noun = wallKindNoun(hit.kind);
  const label = hit.locked ? `${hit.title} ${noun} from ${book.title} — plus only` : `Preview ${hit.title} ${noun} from ${book.title}`;
  const ch = hit.kind === 'characters' ? book.characters[hit.index ?? -1] : undefined;

  if (hit.locked) {
    const cols: [string, string, string] =
      hit.kind === 'atmosphere' && hit.mood
        ? MOODS[hit.mood].bg
        : hit.kind === 'book'
          ? [book.cover.from, book.cover.via, book.cover.to]
          : ['#1A1330', ch?.tint ?? '#3A2E5C', '#07060F'];
    return (
      <PressableScale onPress={onPlus} scaleTo={0.95} accessibilityLabel={label}>
        <View style={[styles.hitCard, styles.wallLocked]}>
          <LinearGradient colors={cols} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.lockCenter}>
            <View style={styles.lockIcon}>
              <Lock size={17} color="#FFE3B8" strokeWidth={2.2} />
            </View>
            <Text style={styles.lockMood} numberOfLines={1}>{hit.title}</Text>
            <View style={styles.lockPill}>
              <Crown size={9} color={colors.gold} strokeWidth={2.3} />
              <Text style={styles.lockPillText}>PLUS</Text>
            </View>
          </View>
        </View>
      </PressableScale>
    );
  }

  return (
    <PressableScale onPress={onOpen} scaleTo={0.95} accessibilityLabel={label}>
      <View style={styles.hitCard}>
        {hit.kind === 'atmosphere' && hit.mood ? (
          <WallpaperArt book={book} mood={MOODS[hit.mood]} compact />
        ) : hit.kind === 'book' ? (
          <EbookPoster book={book} variant={hit.variant ?? 0} compact />
        ) : ch ? (
          <CharacterCardArt book={book} ch={ch} compact />
        ) : null}
        <View style={styles.wallZoom}>
          <Maximize2 size={13} color="#24122B" strokeWidth={2.4} />
        </View>
      </View>
    </PressableScale>
  );
}

/* ---------- Relationships web ---------- */
function StoryWeb({ book }: { book: Book }) {
  const [w, setW] = useState(0);
  const webGlowId = `web-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const H = 244;
  const center = { x: w / 2, y: 96 };
  const nodes = [
    { x: w * 0.17, y: 54 },
    { x: w * 0.83, y: 54 },
    { x: w * 0.5, y: 164 },
  ];
  return (
    <Glass radius={24} style={{ padding: 10, overflow: 'hidden' }}>
      <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <>
            <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id={webGlowId} cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={book.cover.from} stopOpacity={0.6} />
                  <Stop offset="1" stopColor={book.cover.from} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={center.x} cy={center.y} r={62} fill={`url(#${webGlowId})`} opacity={0.6} />
              {book.characters.slice(0, 3).map((c, i) => (
                <Line key={i} x1={center.x} y1={center.y} x2={nodes[i].x} y2={nodes[i].y} stroke={c.tint} strokeOpacity={0.55} strokeWidth={1.3} strokeDasharray="3 5" />
              ))}
            </Svg>

            {/* Center: the story */}
            <View style={[styles.webCenter, { left: center.x - 27, top: center.y - 27 }]}>
              <LinearGradient colors={[book.cover.from, book.cover.via]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <BookOpen size={22} color="#24122B" strokeWidth={2.3} style={{ position: 'relative', zIndex: 1 }} />
            </View>
            <Text style={[styles.webCenterLabel, { left: center.x - 60, top: center.y + 30, width: 120 }]}>THE STORY</Text>

            {book.characters.slice(0, 3).map((c, i) => {
              const Icon = UNI_ICONS[c.icon] ?? Sparkles;
              return (
                <View key={c.name} style={{ position: 'absolute', left: nodes[i].x - 47, top: nodes[i].y - 23, width: 94, alignItems: 'center' }}>
                  <View style={[styles.webNode, { backgroundColor: `${c.tint}26`, borderColor: `${c.tint}AA` }]}>
                    <Icon size={18} color={c.tint} strokeWidth={2.2} />
                  </View>
                  <Text style={styles.webName} numberOfLines={1}>{c.name}</Text>
                  <Text style={[styles.webRole, { color: c.tint }]} numberOfLines={1}>{c.role}</Text>
                </View>
              );
            })}
          </>
        ) : null}
      </View>
    </Glass>
  );
}

function UniverseScreen({
  onOpenBook,
  onOpenMenu,
  onOpenProfile,
  onOpenPlus,
}: {
  onOpenBook: (id: string, at?: OpenAt) => void;
  onOpenMenu: () => void;
  onOpenProfile: () => void;
  onOpenPlus: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { currentBook, bookProgress, online, bookOf, isPlus } = useApp();
  const [selectedId, setSelectedId] = useState(currentBook.id);
  const [wallpaper, setWallpaper] = useState<WallPreview | null>(null);
  const [wallKind, setWallKind] = useState<WallKind>('atmosphere');
  const [pinError, setPinError] = useState<string | null>(null);
  // Wallpaper search + its settings panel
  const [wallQuery, setWallQuery] = useState('');
  const [wallSettingsOpen, setWallSettingsOpen] = useState(false);
  const [wallScope, setWallScope] = useState<'story' | 'all'>('all');
  const [wallShow, setWallShow] = useState<'all' | 'free'>('all');
  const [searchKind, setSearchKind] = useState<'all' | WallKind>('all');

  const closeWallpaper = () => {
    setWallpaper(null);
    setPinError(null);
  };
  const openPin = async (query: string) => {
    tap();
    setPinError(null);
    try {
      await Linking.openURL(pinterestUrl(query));
    } catch {
      setPinError('Pinterest could not be opened on this device.');
    }
  };
  const kindSearch = (kind: WallKind) =>
    kind === 'characters' ? `${book.title} ${book.author} characters aesthetic wallpaper` : `${book.title} ${book.author} ebook cover poster aesthetic wallpaper`;
  /** Pinterest query for a wallpaper — built from the book that wallpaper belongs to. */
  const previewSearch = (w: WallPreview, b: Book) => {
    if (w.kind === 'atmosphere') return `${b.title} ${b.author} ${MOODS[w.mood].label.toLowerCase()} aesthetic wallpaper`;
    if (w.kind === 'book') return `${b.title} ${b.author} ${BOOK_POSTERS[w.variant]?.label.toLowerCase() ?? 'book cover'} poster`;
    const ch = b.characters[w.index];
    return ch ? `${ch.name} ${b.title} character aesthetic fanart` : `${b.title} ${b.author} characters aesthetic wallpaper`;
  };

  const allBooks = useMemo(() => {
    const extra: Book[] = [];
    Object.values(online).forEach((m) => {
      if (BOOKS.some((b) => b.id === m.bookKey)) return;
      const b = bookOf(m.bookKey);
      if (b) extra.push(b);
    });
    return [...BOOKS, ...extra];
  }, [online, bookOf]);

  const book: Book = useMemo(
    () => allBooks.find((b) => b.id === selectedId) ?? allBooks.find((b) => b.id === currentBook.id) ?? BOOKS[0],
    [allBooks, selectedId, currentBook.id],
  );
  const p = bookProgress(book.id);
  const isOnline = book.source === 'gutenberg';
  const hasPeople = book.characters.length > 0;
  const hasPlaces = book.places.length > 0;
  const shortName = book.title.split(' ').slice(0, 2).join(' ');

  const firstSceneOf = (mood: MoodKey, b: Book) => {
    const idx = b.pages.findIndex((pg) => pg.mood === mood);
    return Math.max(0, idx);
  };
  const openScene = (mood: MoodKey, b: Book) => {
    const idx = firstSceneOf(mood, b);
    setWallpaper(null);
    onOpenBook(b.id, { scene: idx });
  };

  /* ---------- Wallpaper search ---------- */
  const searching = wallQuery.trim().length > 0;
  const searchHits = useMemo(() => {
    const tokens = wallQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    const scope = wallScope === 'all' ? allBooks : [book];
    const out: WallHit[] = [];
    scope.forEach((b) => {
      wallHitsFor(b, isPlus).forEach((h) => {
        if (searchKind !== 'all' && h.kind !== searchKind) return;
        if (wallShow === 'free' && h.locked) return;
        if (tokens.every((t) => h.hay.includes(t))) out.push(h);
      });
    });
    return out;
  }, [wallQuery, wallScope, wallShow, searchKind, allBooks, book, isPlus]);

  // The preview modal always reads from the wallpaper's own book — search results can come from any story.
  const wallBook: Book = wallpaper ? allBooks.find((b) => b.id === wallpaper.bookId) ?? book : book;
  const filtersActive = wallScope === 'story' || (!isPlus && wallShow === 'free') || (searching && searchKind !== 'all');

  const clearSearch = () => {
    setWallQuery('');
    setSearchKind('all');
  };
  const openHit = (hit: WallHit) => {
    tap();
    setPinError(null);
    if (hit.kind === 'atmosphere' && hit.mood) setWallpaper({ kind: 'atmosphere', mood: hit.mood, bookId: hit.bookId });
    else if (hit.kind === 'book') setWallpaper({ kind: 'book', variant: hit.variant ?? 0, bookId: hit.bookId });
    else if (hit.index !== undefined) setWallpaper({ kind: 'characters', index: hit.index, bookId: hit.bookId });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 128 + insets.bottom }}>
        {/* Header */}
        <Reveal delay={0} style={styles.headerRow}>
          <MenuButton onPress={onOpenMenu} />
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>STORY UNIVERSE</Text>
            <Text style={styles.title}>Inside the story</Text>
          </View>
          <AvatarButton onPress={() => { tap(); onOpenProfile(); }} size={40} />
        </Reveal>
        <Reveal delay={30} style={{ paddingHorizontal: 22, marginTop: 6 }}>
          <Text style={styles.sub}>Characters, places and moods from the book you&apos;re reading — without ever leaving the story.</Text>
        </Reveal>

        {/* Book selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 8, paddingVertical: 4 }} style={{ marginTop: 16 }}>
          {allBooks.map((b) => {
            const on = b.id === book.id;
            return (
              <PressableScale key={b.id} onPress={() => { tap(); setSelectedId(b.id); }} scaleTo={0.94} accessibilityLabel={`Select ${b.title}`}>
                <View style={[styles.selChip, on && { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' }]}>
                  <View style={[styles.selDot, { backgroundColor: on ? '#24122B' : b.cover.via }]} />
                  <Text style={[styles.selChipText, on && { color: '#24122B' }]} numberOfLines={1}>
                    {b.title.split(' ').slice(0, 2).join(' ')}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </ScrollView>

        {/* Hero */}
        <Reveal delay={60} key={book.id} style={{ paddingHorizontal: 22, marginTop: 14 }}>
          <Glass radius={28} sheen={book.cover.from} style={styles.hero}>
            <View style={styles.heroAura} pointerEvents="none" />
            <View style={glow(book.cover.via, 0.55)}>
              <BookCover book={book} width={98} radius={12} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                <Sparkles size={11} color={colors.gold} strokeWidth={2.4} />
                <Text style={styles.heroGenre}>{book.genre.toUpperCase()} · {book.minutes} MIN</Text>
              </View>
              <Text style={styles.heroTitle}>{book.title}</Text>
              <Text style={styles.heroTagline}>{book.tagline}</Text>
              <Text style={styles.heroSynopsis}>{book.synopsis}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
                <View style={styles.heroMeta}><BookOpen size={12} color={colors.gold} strokeWidth={2.2} /><Text style={styles.heroMetaText}>{book.pages.length} {book.pages.length === 1 ? 'chapter' : 'chapters'}</Text></View>
                {hasPeople ? <View style={styles.heroMeta}><Users size={12} color={colors.gold} strokeWidth={2.2} /><Text style={styles.heroMetaText}>{book.characters.length} characters</Text></View> : null}
                {hasPlaces ? <View style={styles.heroMeta}><Orbit size={12} color={colors.gold} strokeWidth={2.2} /><Text style={styles.heroMetaText}>{book.places.length} places</Text></View> : null}
              </View>
            </View>
          </Glass>
          <Text style={styles.heroBy}>by {book.author}{isOnline ? ' · Project Gutenberg edition' : ''}</Text>
        </Reveal>

        {/* Characters */}
        <Reveal delay={100} style={{ paddingHorizontal: 22, marginTop: 24 }}>
          <SectionTitle title="Characters" caption={hasPeople ? 'Tap the book to meet them in the story' : 'Where they first step onto the page'} />
          {hasPeople ? (
            <View style={{ gap: 11 }}>
              {book.characters.map((c) => {
                const Icon = UNI_ICONS[c.icon] ?? Sparkles;
                return (
                  <Glass key={c.name} radius={22} style={styles.charCard}>
                    <View style={[styles.charAvatar, { backgroundColor: `${c.tint}22`, borderColor: `${c.tint}77` }]}>
                      <Icon size={22} color={c.tint} strokeWidth={2.1} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <Text style={styles.charName}>{c.name}</Text>
                        <View style={[styles.charTag, { backgroundColor: `${c.tint}1F`, borderColor: `${c.tint}55` }]}>
                          <Text style={[styles.charTagText, { color: c.tint }]}>{c.appearsOn === 0 ? 'FROM CHAPTER 1' : `FROM CH. ${c.appearsOn + 1}`}</Text>
                        </View>
                      </View>
                      <Text style={[styles.charRole, { color: c.tint }]}>{c.role}</Text>
                      <Text style={styles.charDesc}>{c.desc}</Text>
                    </View>
                  </Glass>
                );
              })}
            </View>
          ) : (
            <NoteCard
              icon={<Users size={19} color={colors.gold} strokeWidth={2.1} />}
              title="Not mapped yet for this classic"
              text="Written-for-Narriva stories come with a hand-built cast. Online classics arrive as plain text from Project Gutenberg, so there's no character list for this one — but while you read, StoryFlow still points out who appears and reminds you who they are."
            />
          )}
        </Reveal>

        {/* Places */}
        <Reveal delay={140} style={{ marginTop: 24 }}>
          <View style={{ paddingHorizontal: 22 }}>
            <SectionTitle title="Places" caption={hasPlaces ? 'The world this story happens in' : 'The setting of the story'} />
          </View>
          {hasPlaces ? (
            <ScrollView horizontal showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 11, paddingBottom: 4 }}>
              {book.places.map((pl) => {
                const Icon = UNI_ICONS[pl.icon] ?? Landmark;
                return (
                  <Glass key={pl.name} radius={22} style={styles.placeCard}>
                    <View style={[styles.placeIcon, { backgroundColor: `${book.cover.from}1F`, borderColor: `${book.cover.from}55` }]}>
                      <Icon size={18} color={book.cover.from} strokeWidth={2.2} />
                    </View>
                    <Text style={styles.placeName} numberOfLines={2}>{pl.name}</Text>
                    <Text style={styles.placeDetail}>{pl.detail}</Text>
                  </Glass>
                );
              })}
            </ScrollView>
          ) : (
            <View style={{ paddingHorizontal: 22 }}>
              <NoteCard
                icon={<Landmark size={19} color={colors.mint} strokeWidth={2.1} />}
                title="No curated place list for this classic"
                text="This edition is fetched as plain text, so its locations aren't catalogued here. Every chapter still brings its own atmosphere and mood as you read."
              />
            </View>
          )}
        </Reveal>

        {/* Story web */}
        {book.characters.length >= 2 ? (
          <Reveal delay={180} style={{ paddingHorizontal: 22, marginTop: 24 }}>
            <SectionTitle title="Relationship map" caption="How the story holds together" />
            <StoryWeb book={book} />
          </Reveal>
        ) : null}

        {/* Wallpapers */}
        <Reveal delay={220} style={{ marginTop: 24 }}>
          <View style={{ paddingHorizontal: 22 }}>
            <SectionTitle
              title="Wallpapers"
              caption={isPlus ? 'Moods, ebook posters and character cards — tap to preview full screen' : `Free plan: ${FREE_WALLPAPERS} previews in each style · Plus unlocks the rest`}
            />
          </View>

          {/* Search + settings bar */}
          <View style={styles.wallBarRow}>
            <View style={styles.wallSearch}>
              <Search size={15} color={colors.gold} strokeWidth={2.3} />
              <TextInput
                value={wallQuery}
                onChangeText={(t) => {
                  setWallQuery(t);
                  if (!t.trim()) setSearchKind('all');
                }}
                placeholder="Search wallpapers, moods, characters…"
                placeholderTextColor={colors.faint}
                style={styles.wallSearchInput}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel="Search wallpapers"
              />
              {wallQuery.length > 0 ? (
                <PressableScale onPress={() => { tap(); clearSearch(); }} scaleTo={0.9} accessibilityLabel="Clear wallpaper search">
                  <View style={styles.wallSearchClear}>
                    <X size={12} color="#24122B" strokeWidth={2.8} />
                  </View>
                </PressableScale>
              ) : null}
            </View>
            <PressableScale onPress={() => { tap(); setWallSettingsOpen((v) => !v); }} scaleTo={0.94} accessibilityLabel="Wallpaper settings">
              <View style={[styles.wallSettingsBtn, (wallSettingsOpen || filtersActive) && styles.wallSettingsBtnOn]}>
                <SlidersHorizontal size={18} color={wallSettingsOpen || filtersActive ? '#24122B' : colors.soft} strokeWidth={2.2} />
                {filtersActive && !wallSettingsOpen ? <View style={styles.wallSettingsDot} /> : null}
              </View>
            </PressableScale>
          </View>

          {/* Settings panel: where to search + what to show */}
          {wallSettingsOpen ? (
            <View style={styles.wallSettings}>
              <Text style={styles.wallSetLabel}>SEARCH IN</Text>
              <View style={styles.wallSetRow}>
                {([['story', 'This story'], ['all', 'All stories']] as const).map(([key, label]) => {
                  const on = wallScope === key;
                  return (
                    <PressableScale key={key} onPress={() => { tap(); setWallScope(key); }} scaleTo={0.95} accessibilityLabel={`Search in ${label}`}>
                      <View style={[styles.wallSetChip, on && styles.wallSetChipOn]}>
                        <Text style={[styles.wallSetChipText, on && styles.wallSetChipTextOn]}>{label}</Text>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>

              <Text style={[styles.wallSetLabel, { marginTop: 12 }]}>SHOW</Text>
              {isPlus ? (
                <Text style={styles.wallSetHint}>Narriva Plus is active — every wallpaper is unlocked, so there is nothing to hide.</Text>
              ) : (
                <View style={styles.wallSetRow}>
                  {([['all', 'Everything'], ['free', 'Free previews only']] as const).map(([key, label]) => {
                    const on = wallShow === key;
                    return (
                      <PressableScale
                        key={key}
                        onPress={() => { tap(); setWallShow(key); }}
                        scaleTo={0.95}
                        accessibilityLabel={key === 'free' ? 'Show free previews only' : 'Show everything'}
                      >
                        <View style={[styles.wallSetChip, on && styles.wallSetChipOn]}>
                          <Text style={[styles.wallSetChipText, on && styles.wallSetChipTextOn]}>{label}</Text>
                        </View>
                      </PressableScale>
                    );
                  })}
                </View>
              )}

              <Text style={styles.wallSetHint}>
                Search matches book titles, authors, moods, ebook poster styles and character names or roles. Filters apply while you type — clear the search to browse the carousels again.
              </Text>
            </View>
          ) : null}

          {/* Style picker: browsing filters the carousel, searching filters the results */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 8, paddingBottom: 12, paddingTop: 2 }}>
            {searching ? (
              <PressableScale onPress={() => { tap(); setSearchKind('all'); }} scaleTo={0.94} accessibilityLabel="Search all styles">
                <View style={[styles.selChip, searchKind === 'all' && { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' }]}>
                  <Text style={[styles.selChipText, searchKind === 'all' && { color: '#24122B' }]} numberOfLines={1}>All styles</Text>
                </View>
              </PressableScale>
            ) : null}
            {WALL_KINDS.map((k) => {
              const on = searching ? searchKind === k.key : wallKind === k.key;
              return (
                <PressableScale
                  key={k.key}
                  onPress={() => { tap(); if (searching) setSearchKind(k.key); else setWallKind(k.key); }}
                  scaleTo={0.94}
                  accessibilityLabel={searching ? `Search ${k.label} only` : `Show ${k.label} wallpapers`}
                >
                  <View style={[styles.selChip, on && { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' }]}>
                    <Text style={[styles.selChipText, on && { color: '#24122B' }]} numberOfLines={1}>{k.label}</Text>
                  </View>
                </PressableScale>
              );
            })}
          </ScrollView>

          {searching ? (
            /* ---------- Search results: a wrapping two-column grid across the chosen stories ---------- */
            <View style={{ paddingHorizontal: 22 }}>
              <View style={styles.wallResultsMeta}>
                <Text style={styles.wallResultsCount}>
                  {searchHits.length} {searchHits.length === 1 ? 'match' : 'matches'}
                </Text>
                <Text style={styles.wallResultsScope} numberOfLines={1}>
                  {wallScope === 'all' ? `Across ${allBooks.length} ${allBooks.length === 1 ? 'story' : 'stories'}` : `In “${book.title}”`}
                  {searchKind !== 'all' ? ` · ${WALL_KINDS.find((k) => k.key === searchKind)?.label}` : ''}
                  {wallShow === 'free' && !isPlus ? ' · Free previews' : ''}
                </Text>
              </View>
              {searchHits.length ? (
                <View style={styles.wallGrid}>
                  {searchHits.map((hit) => {
                    const hb = allBooks.find((b) => b.id === hit.bookId) ?? book;
                    return (
                      <View key={hit.key} style={styles.hitCol}>
                        <WallHitCard hit={hit} book={hb} onOpen={() => openHit(hit)} onPlus={() => { tap(); onOpenPlus(); }} />
                        <Text style={styles.hitTitle} numberOfLines={1}>{hit.title}</Text>
                        <Text style={styles.hitSub} numberOfLines={2}>{hit.sub} · {hb.title}</Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <NoteCard
                  icon={<Search size={19} color={colors.gold} strokeWidth={2.1} />}
                  title="No wallpapers match that search"
                  text={
                    wallScope === 'story'
                      ? `Nothing in “${book.title}” matches “${wallQuery.trim()}”. Try “All stories” in the settings button, or a mood, character or poster style such as “mystery”, “ebook” or “midnight”.`
                      : `Nothing matches “${wallQuery.trim()}” with the current filters. Try a mood, character, poster style or book title — or loosen the filters in the settings button.`
                  }
                />
              )}
              <Text style={[styles.wallNote, { paddingHorizontal: 0 }]}>
                Search covers every wallpaper Narriva renders on this device — mood wallpapers, ebook posters and character cards for the stories installed here and the online classics you have opened.
                {isPlus ? '' : ' Free previews open fully; Plus-only designs show a lock.'}
              </Text>
            </View>
          ) : (
          <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 12, paddingBottom: 4 }}>
            {/* ---------- Atmosphere ---------- */}
            {wallKind === 'atmosphere' ? book.wallpaperMoods.map((k, i) => {
              const m = MOODS[k];
              const locked = !isPlus && i >= FREE_WALLPAPERS;
              if (locked) {
                return (
                  <PressableScale key={k} onPress={() => { tap(); onOpenPlus(); }} scaleTo={0.95} style={{ width: 128 }} accessibilityLabel={`${m.label} wallpaper — plus only`}>
                    <View style={[styles.wallCard, styles.wallLocked]}>
                      <LinearGradient colors={m.bg} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                      <View style={styles.lockCenter}>
                        <View style={styles.lockIcon}>
                          <Lock size={17} color="#FFE3B8" strokeWidth={2.2} />
                        </View>
                        <Text style={styles.lockMood} numberOfLines={1}>{m.label}</Text>
                        <View style={styles.lockPill}>
                          <Crown size={9} color={colors.gold} strokeWidth={2.3} />
                          <Text style={styles.lockPillText}>PLUS</Text>
                        </View>
                      </View>
                    </View>
                  </PressableScale>
                );
              }
              return (
                <PressableScale key={k} onPress={() => { tap(); setPinError(null); setWallpaper({ kind: 'atmosphere', mood: k, bookId: book.id }); }} scaleTo={0.95} style={{ width: 128 }} accessibilityLabel={`Preview ${m.label} wallpaper`}>
                  <View style={styles.wallCard}>
                    <WallpaperArt book={book} mood={m} compact />
                    <View style={styles.wallZoom}>
                      <Maximize2 size={13} color="#24122B" strokeWidth={2.4} />
                    </View>
                  </View>
                </PressableScale>
              );
            }) : null}

            {/* ---------- Ebook poster ---------- */}
            {wallKind === 'book' ? BOOK_POSTERS.map((bp, i) => {
              const locked = !isPlus && i >= FREE_WALLPAPERS;
              if (locked) {
                return (
                  <PressableScale key={bp.key} onPress={() => { tap(); onOpenPlus(); }} scaleTo={0.95} style={{ width: 128 }} accessibilityLabel={`${bp.label} ebook wallpaper — plus only`}>
                    <View style={[styles.wallCard, styles.wallLocked]}>
                      <LinearGradient colors={[book.cover.from, book.cover.via, book.cover.to]} locations={[0, 0.55, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                      <View style={styles.lockCenter}>
                        <View style={styles.lockIcon}>
                          <Lock size={17} color="#FFE3B8" strokeWidth={2.2} />
                        </View>
                        <Text style={styles.lockMood} numberOfLines={1}>{bp.label}</Text>
                        <View style={styles.lockPill}>
                          <Crown size={9} color={colors.gold} strokeWidth={2.3} />
                          <Text style={styles.lockPillText}>PLUS</Text>
                        </View>
                      </View>
                    </View>
                  </PressableScale>
                );
              }
              return (
                <PressableScale key={bp.key} onPress={() => { tap(); setPinError(null); setWallpaper({ kind: 'book', variant: i, bookId: book.id }); }} scaleTo={0.95} style={{ width: 128 }} accessibilityLabel={`Preview ${bp.label} ebook poster`}>
                  <View style={styles.wallCard}>
                    <EbookPoster book={book} variant={i} compact />
                    <View style={styles.wallZoom}>
                      <Maximize2 size={13} color="#24122B" strokeWidth={2.4} />
                    </View>
                  </View>
                </PressableScale>
              );
            }) : null}

            {/* ---------- Characters ---------- */}
            {wallKind === 'characters' && book.characters.length > 0 ? book.characters.map((ch, i) => {
              const locked = !isPlus && i >= FREE_WALLPAPERS;
              if (locked) {
                return (
                  <PressableScale key={ch.name} onPress={() => { tap(); onOpenPlus(); }} scaleTo={0.95} style={{ width: 128 }} accessibilityLabel={`${ch.name} character wallpaper — plus only`}>
                    <View style={[styles.wallCard, styles.wallLocked]}>
                      <LinearGradient colors={['#1A1330', ch.tint, '#07060F']} locations={[0, 0.58, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
                      <View style={styles.lockCenter}>
                        <View style={styles.lockIcon}>
                          <Lock size={17} color="#FFE3B8" strokeWidth={2.2} />
                        </View>
                        <Text style={styles.lockMood} numberOfLines={1}>{ch.name}</Text>
                        <View style={styles.lockPill}>
                          <Crown size={9} color={colors.gold} strokeWidth={2.3} />
                          <Text style={styles.lockPillText}>PLUS</Text>
                        </View>
                      </View>
                    </View>
                  </PressableScale>
                );
              }
              return (
                <PressableScale key={ch.name} onPress={() => { tap(); setPinError(null); setWallpaper({ kind: 'characters', index: i, bookId: book.id }); }} scaleTo={0.95} style={{ width: 128 }} accessibilityLabel={`Preview ${ch.name} character card`}>
                  <View style={styles.wallCard}>
                    <CharacterCardArt book={book} ch={ch} compact />
                    <View style={styles.wallZoom}>
                      <Maximize2 size={13} color="#24122B" strokeWidth={2.4} />
                    </View>
                  </View>
                </PressableScale>
              );
            }) : null}
          </ScrollView>

          {/* Online classics have no hand-built cast → honest note + Pinterest search */}
          {wallKind === 'characters' && book.characters.length === 0 ? (
            <View style={{ paddingHorizontal: 22, marginTop: 2 }}>
              <NoteCard
                icon={<Users size={19} color={colors.gold} strokeWidth={2.1} />}
                title="No character cards for this classic yet"
                text="Character wallpapers are drawn from Narriva's hand-built casts. This edition comes from Project Gutenberg as plain text, so there is no cast to illustrate — try the Ebook poster style, or look for character art on Pinterest."
              />
            </View>
          ) : null}

          <Text style={styles.wallNote}>
            {wallKind === 'atmosphere'
              ? 'Mood posters drawn from each scene’s atmosphere. Opening one lets you jump straight to that chapter.'
              : wallKind === 'book'
                ? 'Ebook posters built from this book’s own cover palette, title, author and opening line — rendered live on this device.'
                : 'Character cards built from this story’s cast and each character’s signature colour — rendered live on this device.'}
            {isPlus ? '' : ' The rest of every style comes with Narriva Plus.'}
          </Text>
          <View style={{ paddingHorizontal: 22, marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <PressableScale onPress={() => openPin(kindSearch(wallKind))} scaleTo={0.96} accessibilityLabel="Explore ebook and character pins on Pinterest">
              <View style={styles.pinPill}>
                <Search size={13} color="#FF9DB6" strokeWidth={2.4} />
                <Text style={styles.pinPillText}>Explore ebook &amp; character pins</Text>
                <ArrowRight size={12} color="#FF9DB6" strokeWidth={2.4} />
              </View>
            </PressableScale>
          </View>
          {pinError ? <Text style={styles.pinError}>{pinError}</Text> : null}
          </>
          )}
          {!isPlus ? (
            <View style={{ paddingHorizontal: 22, marginTop: 10 }}>
              <PressableScale onPress={() => { tap(); onOpenPlus(); }} scaleTo={0.97} accessibilityLabel="See Narriva Plus">
                <View style={styles.plusBar}>
                  <Crown size={14} color={colors.gold} strokeWidth={2.3} />
                  <Text style={styles.plusBarText}>Unlock every wallpaper with Narriva Plus</Text>
                  <ArrowRight size={14} color={colors.gold} strokeWidth={2.4} />
                </View>
              </PressableScale>
            </View>
          ) : null}
        </Reveal>

        {/* Back to book */}
        <Reveal delay={260} style={{ paddingHorizontal: 22, marginTop: 26, alignItems: 'center' }}>
          <GradientButton
            label={p.started ? `Continue “${shortName}…”` : 'Open this book'}
            icon={<BookOpen size={16} color="#24122B" strokeWidth={2.4} />}
            onPress={() => { tap(); onOpenBook(book.id, p.finished ? 0 : p.started ? { word: p.words } : 0); }}
            glowColor={book.cover.via}
          />
          <Text style={styles.footNote}>The narrator waits for you. Tap Listen when you want it to begin — Auto keeps reading, Manual reads one page.</Text>
        </Reveal>
      </ScrollView>

      {/* Wallpaper full-screen modal */}
      <Modal visible={wallpaper !== null} animationType="fade" transparent onRequestClose={closeWallpaper}>
        <View style={styles.modalBackdrop}>
          {wallpaper ? (
            <>
              <View style={[styles.modalTop, { paddingTop: insets.top + 8 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Sparkles size={14} color={colors.gold} strokeWidth={2.2} />
                  <Text style={styles.modalEyebrow}>
                    {wallpaper.kind === 'atmosphere' ? 'ATMOSPHERE PREVIEW' : wallpaper.kind === 'book' ? 'EBOOK POSTER' : 'CHARACTER CARD'}
                  </Text>
                </View>
                <IconButton icon={<X size={18} color={colors.ink} strokeWidth={2.4} />} size={40} onPress={closeWallpaper} accessibilityLabel="Close wallpaper preview" />
              </View>

              {/* The poster sits in its own frame above the controls, so nothing overlaps it. */}
              <View style={styles.modalArtBox}>
                {wallpaper.kind === 'atmosphere' ? (
                  <WallpaperArt book={wallBook} mood={MOODS[wallpaper.mood]} />
                ) : wallpaper.kind === 'book' ? (
                  <EbookPoster book={wallBook} variant={wallpaper.variant} />
                ) : wallBook.characters[wallpaper.index] ? (
                  <CharacterCardArt book={wallBook} ch={wallBook.characters[wallpaper.index]} />
                ) : null}
              </View>

              <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 16 }]}>
                <Text style={styles.modalHint}>
                  {wallpaper.kind === 'atmosphere'
                    ? (() => {
                        const idx = firstSceneOf(wallpaper.mood, wallBook);
                        return wallBook.pages[idx] ? `This atmosphere lives in chapter ${idx + 1} of “${wallBook.title}”.` : `Atmosphere from “${wallBook.title}”.`;
                      })()
                    : wallpaper.kind === 'book'
                      ? `${BOOK_POSTERS[wallpaper.variant]?.label ?? 'Ebook poster'} — drawn from “${wallBook.title}” in its own cover colours.`
                      : `${wallBook.characters[wallpaper.index]?.name ?? 'Character'} from “${wallBook.title}”.`}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {wallpaper.kind === 'atmosphere' ? (
                    <GradientButton label="Open this scene" icon={<ArrowRight size={15} color="#24122B" strokeWidth={2.4} />} size="sm" onPress={() => openScene(wallpaper.mood, wallBook)} />
                  ) : null}
                  <PressableScale onPress={() => openPin(previewSearch(wallpaper, wallBook))} style={{ borderRadius: 999 }} accessibilityLabel="Explore on Pinterest">
                    <View style={[styles.modalGhost, wallpaper.kind !== 'atmosphere' && styles.modalPinPrimary]}>
                      <Search size={14} color="#FFE3EA" strokeWidth={2.5} />
                      <Text style={styles.modalGhostText}>Explore on Pinterest</Text>
                    </View>
                  </PressableScale>
                  <PressableScale onPress={closeWallpaper} style={{ borderRadius: 999 }} accessibilityLabel="Keep browsing wallpapers">
                    <View style={styles.modalGhost}>
                      <Text style={styles.modalGhostText}>Keep browsing</Text>
                    </View>
                  </PressableScale>
                </View>
                {pinError ? <Text style={styles.modalPinError}>{pinError}</Text> : null}
                <Text style={styles.modalFoot}>
                  Pinterest opens its app or website with this search — Narriva is not connected to any Pinterest account. Saving wallpapers to your phone gallery is coming in the next build.
                </Text>
              </View>
            </>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 4, gap: 11 },
  eyebrow: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 2, color: colors.gold, marginBottom: 2 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.ink, letterSpacing: -0.5 },
  sub: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19.5, color: colors.soft, opacity: 0.86 },

  selChip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 9, paddingHorizontal: 13, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  selDot: { width: 7, height: 7, borderRadius: 7 },
  selChipText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.soft },

  hero: { flexDirection: 'row', gap: 15, padding: 16, alignItems: 'center' },
  heroAura: { position: 'absolute', right: -60, top: -70, width: 220, height: 220, borderRadius: 160, backgroundColor: 'rgba(255,255,255,0.06)' },
  heroGenre: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.5, color: colors.gold },
  heroTitle: { fontFamily: fonts.display, fontSize: 21, lineHeight: 25, color: colors.ink },
  heroTagline: { fontFamily: fonts.displayItalic, fontSize: 13, lineHeight: 18, color: colors.soft, marginTop: 4 },
  heroSynopsis: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 17, color: colors.muted, marginTop: 7 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroMetaText: { fontFamily: fonts.uiSemi, fontSize: 10.5, color: colors.soft },
  heroBy: { fontFamily: fonts.uiMedium, fontSize: 11, color: colors.faint, marginTop: 8, marginLeft: 6 },

  noteCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 15 },
  noteIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.line },
  noteTitle: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink, marginBottom: 3 },
  noteText: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 17.5, color: colors.soft, opacity: 0.9 },

  charCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 13, padding: 14 },
  charAvatar: { width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  charName: { fontFamily: fonts.uiBold, fontSize: 14.5, color: colors.ink, flexShrink: 1 },
  charRole: { fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 0.8, marginTop: 2 },
  charDesc: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 17.5, color: colors.soft, marginTop: 5, opacity: 0.9 },
  charTag: { paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, borderWidth: 1 },
  charTagText: { fontFamily: fonts.uiExtra, fontSize: 7.5, letterSpacing: 1 },

  placeCard: { width: 178, padding: 14, minHeight: 132 },
  placeIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 10 },
  placeName: { fontFamily: fonts.displaySemi, fontSize: 15.5, lineHeight: 19, color: colors.ink },
  placeDetail: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 16.5, color: colors.muted, marginTop: 4 },

  webCenter: { position: 'absolute', width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)' },
  webCenterLabel: { position: 'absolute', textAlign: 'center', fontFamily: fonts.uiExtra, fontSize: 8.5, letterSpacing: 1.6, color: colors.gold },
  webNode: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  webName: { fontFamily: fonts.uiBold, fontSize: 11, color: colors.ink, marginTop: 5 },
  webRole: { fontFamily: fonts.uiSemi, fontSize: 8.5, letterSpacing: 0.4, marginTop: 1 },

  wallCard: { width: 128, height: 222, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  wallZoom: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFD58F', alignItems: 'center', justifyContent: 'center' },
  wallLocked: { borderColor: 'rgba(255,201,122,0.35)' },
  lockCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, backgroundColor: 'rgba(6,5,14,0.52)' },
  lockIcon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10,8,20,0.6)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.5)', marginBottom: 9 },
  lockMood: { fontFamily: fonts.uiBold, fontSize: 12, color: '#FFF9F0', textAlign: 'center' },
  lockPill: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(255,201,122,0.18)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.55)' },
  lockPillText: { fontFamily: fonts.uiExtra, fontSize: 8.5, letterSpacing: 1.3, color: colors.gold },
  wallNote: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 16, color: colors.faint, paddingHorizontal: 22, marginTop: 10 },

  wallBarRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 22, marginBottom: 12 },
  wallSearch: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, height: 46, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line },
  wallSearchInput: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 13.5, color: colors.ink, paddingVertical: 0 },
  wallSearchClear: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFD58F' },
  wallSettingsBtn: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line },
  wallSettingsBtnOn: { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' },
  wallSettingsDot: { position: 'absolute', top: 9, right: 9, width: 7, height: 7, borderRadius: 7, backgroundColor: '#FF9A62', borderWidth: 1, borderColor: '#FFD58F' },
  wallSettings: { marginHorizontal: 22, marginBottom: 12, padding: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  wallSetLabel: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.6, color: colors.gold, marginBottom: 8 },
  wallSetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wallSetChip: { paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  wallSetChipOn: { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' },
  wallSetChipText: { fontFamily: fonts.uiBold, fontSize: 12, color: colors.soft },
  wallSetChipTextOn: { color: '#24122B' },
  wallSetHint: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 16, color: colors.faint, marginTop: 10 },
  wallResultsMeta: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  wallResultsCount: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.ink },
  wallResultsScope: { fontFamily: fonts.uiSemi, fontSize: 11, color: colors.muted, flexShrink: 1, textAlign: 'right' },
  wallGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  hitCol: { width: '48.2%' },
  hitCard: { width: '100%', aspectRatio: 128 / 222, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  hitTitle: { fontFamily: fonts.uiBold, fontSize: 12.5, color: colors.ink, marginTop: 7 },
  hitSub: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.muted, marginTop: 2 },
  pinPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 9, paddingHorizontal: 13, borderRadius: 999, backgroundColor: 'rgba(230,0,35,0.16)', borderWidth: 1, borderColor: 'rgba(255,143,177,0.45)' },
  pinPillText: { fontFamily: fonts.uiBold, fontSize: 12, color: '#FFD3DE' },
  pinError: { fontFamily: fonts.uiSemi, fontSize: 11, color: '#FFC7D6', paddingHorizontal: 22, marginTop: 8 },
  plusBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,201,122,0.1)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.35)' },
  plusBarText: { fontFamily: fonts.uiBold, fontSize: 12.5, color: '#FFE3B8', flexShrink: 1 },

  footNote: { fontFamily: fonts.uiMedium, fontSize: 11, color: colors.muted, marginTop: 10 },

  modalBackdrop: { flex: 1, backgroundColor: '#05040C' },
  modalTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10 },
  modalArtBox: { flex: 1, marginHorizontal: 16, marginBottom: 14, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: '#0B0916' },
  modalSheet: { alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 2 },
  modalEyebrow: { fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 2, color: colors.ink },
  modalHint: { fontFamily: fonts.uiSemi, fontSize: 12.5, lineHeight: 17, color: colors.ink, textAlign: 'center' },
  modalGhost: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  modalPinPrimary: { backgroundColor: 'rgba(230,0,35,0.72)', borderColor: 'rgba(255,255,255,0.4)' },
  modalGhostText: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink },
  modalPinError: { fontFamily: fonts.uiSemi, fontSize: 11.5, color: '#FFC7D6', textAlign: 'center' },
  modalFoot: { fontFamily: fonts.uiMedium, fontSize: 10.5, lineHeight: 15, color: 'rgba(255,255,255,0.6)', marginTop: 6, textAlign: 'center' },
});

export default memo(UniverseScreen);

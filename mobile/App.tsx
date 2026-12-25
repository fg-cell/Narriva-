import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen, Sparkles } from 'lucide-react-native';

import { PlayfairDisplay_400Regular_Italic, PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold, PlayfairDisplay_700Bold_Italic } from '@expo-google-fonts/playfair-display';
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Lora_400Regular, Lora_400Regular_Italic, Lora_500Medium, Lora_600SemiBold } from '@expo-google-fonts/lora';

import { AppProvider, useApp } from './src/state/AppState';
import AuroraBackground from './src/components/AuroraBackground';
import TabBar, { TabKey } from './src/components/TabBar';
import DiscoverScreen from './src/screens/DiscoverScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import UniverseScreen from './src/screens/UniverseScreen';
import InsightsScreen from './src/screens/InsightsScreen';
import ReaderScreen, { ReaderStart } from './src/screens/ReaderScreen';
import SideMenu from './src/screens/SideMenu';
import OnlineScreen from './src/screens/OnlineScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import PlusScreen from './src/screens/PlusScreen';
import { AURORA, colors, fonts } from './src/theme';

const USE_NATIVE = Platform.OS !== 'web';

const TAB_PALETTES: Record<TabKey, readonly string[]> = {
  discover: AURORA,
  library: ['#FF8A5B', '#FFC97A', '#6F5BFF', '#FF4E9B'],
  universe: ['#7C5BFF', '#2FE3C3', '#FF4E9B', '#FFB35C'],
  insights: ['#FFB35C', '#FF6FA5', '#7C5BFF', '#2FE3C3'],
};

/** Where a reader can start: a numeric scene/page index (legacy) or an exact spot. */
export type OpenAt = number | { word?: number; scene?: number } | undefined;

type OverlayKey = 'online' | 'profile' | 'plus';
type Pending = { tab?: TabKey; overlay?: OverlayKey | null };
type ReaderState = { bookId: string; startAt: ReaderStart; key: number };

function Splash() {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(pulse, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.9] });
  return (
    <View style={styles.splash}>
      <LinearGradient colors={['#120C2C', '#070512', '#030209']} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.splashGlow, { opacity: glowOpacity }]} />
      <Animated.View style={{ transform: [{ scale }], alignItems: 'center' }}>
        <LinearGradient colors={['#FFD58F', '#FF9A62', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.splashMark}>
          <BookOpen size={34} color="#24122B" strokeWidth={2.2} style={{ position: 'relative', zIndex: 1 }} />
        </LinearGradient>
        <Text style={styles.splashBrand}>Narriva</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 }}>
          <Sparkles size={13} color="#FFD58F" strokeWidth={2} />
          <Text style={styles.splashTag}>Beyond reading. Into the story.</Text>
        </View>
      </Animated.View>
      <Text style={styles.splashFoot}>Warming up the narrator…</Text>
    </View>
  );
}

/** Full-screen reader with a soft entrance. */
function ReaderOverlay({
  bookId,
  startAt,
  onClose,
  onOpenUniverse,
  onOpenMenu,
  drawerOpen,
  closeTick,
}: {
  bookId: string;
  startAt: ReaderStart;
  onClose: () => void;
  onOpenUniverse: () => void;
  onOpenMenu: () => void;
  drawerOpen: boolean;
  closeTick: number;
}) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }).start();
  }, [t]);
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.965, 1] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.readerOverlay, { opacity: t, transform: [{ scale }] }]}>
      <ReaderScreen
        bookId={bookId}
        startAt={startAt}
        onClose={onClose}
        onOpenUniverse={onOpenUniverse}
        onOpenMenu={onOpenMenu}
        drawerOpen={drawerOpen}
        closeTick={closeTick}
      />
    </Animated.View>
  );
}

/** Overlay screen (online library, profile, Plus) with a gentle rise-in. */
function SlideOverlay({ children }: { children: React.ReactNode }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }).start();
  }, [t]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [26, 0] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.slideOverlay, { opacity: t, transform: [{ translateY }] }]}>{children}</Animated.View>
  );
}

function Shell() {
  const [tab, setTab] = useState<TabKey>('discover');
  const [reader, setReader] = useState<ReaderState | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [overlay, setOverlay] = useState<OverlayKey | null>(null);
  // Incremented when the drawer asks an open book to close itself (so it can save progress first).
  const [closeTick, setCloseTick] = useState(0);
  const pendingRef = useRef<Pending | null>(null);
  const readerOpenRef = useRef(false);
  const keyRef = useRef(0);
  readerOpenRef.current = reader !== null;

  const openBook = useCallback((id: string, at?: OpenAt) => {
    const startAt: ReaderStart = typeof at === 'number' ? { scene: at } : at ?? null;
    pendingRef.current = null;
    keyRef.current += 1;
    setOverlay(null);
    setMenuOpen(false);
    setReader({ bookId: id, startAt, key: keyRef.current });
  }, []);

  // Called by the reader itself once it has saved progress and listening time.
  const closeReader = useCallback(() => {
    const p = pendingRef.current;
    pendingRef.current = null;
    setReader(null);
    setMenuOpen(false);
    if (!p) return;
    if (p.tab) setTab(p.tab);
    if (p.overlay !== undefined) setOverlay(p.overlay);
  }, []);

  /** Go to a tab or overlay. If a book is open, it is closed properly first (progress saved). */
  const leaveOrGo = useCallback((dest: Pending) => {
    if (readerOpenRef.current) {
      pendingRef.current = dest;
      setCloseTick((n) => n + 1);
    } else {
      if (dest.tab) setTab(dest.tab);
      if (dest.overlay !== undefined) setOverlay(dest.overlay);
    }
  }, []);

  const openUniverseFromReader = useCallback(() => {
    // Only reachable from the "The end" screen, where progress is already recorded.
    pendingRef.current = null;
    setReader(null);
    setMenuOpen(false);
    setTab('universe');
  }, []);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const openOnline = useCallback(() => leaveOrGo({ overlay: 'online' }), [leaveOrGo]);
  const openProfile = useCallback(() => leaveOrGo({ overlay: 'profile' }), [leaveOrGo]);
  const openPlus = useCallback(() => leaveOrGo({ overlay: 'plus' }), [leaveOrGo]);
  const closeBook = useCallback(() => leaveOrGo({}), [leaveOrGo]);
  const switchTab = useCallback((key: TabKey) => leaveOrGo({ tab: key }), [leaveOrGo]);
  // Stable callbacks so memoised tab screens only re-render when their data changes — not on tab switch.
  const goUniverse = useCallback(() => setTab('universe'), []);
  const goDiscover = useCallback(() => setTab('discover'), []);
  const changeTab = useCallback((key: TabKey) => {
    setTab(key);
    setMenuOpen(false);
  }, []);
  const navigateFromMenu = useCallback((key: TabKey) => leaveOrGo({ tab: key }), [leaveOrGo]);

  return (
    <View style={styles.root}>
      <AuroraBackground palette={TAB_PALETTES[tab]} dustCount={16} />

      {/* All four tabs stay mounted so scroll position and filters survive tab switches. */}
      <View style={styles.screens}>
        <View style={[StyleSheet.absoluteFill, { display: tab === 'discover' ? 'flex' : 'none' }]}>
          <DiscoverScreen onOpenBook={openBook} onGoUniverse={goUniverse} onOpenMenu={openMenu} onOpenOnline={openOnline} onOpenProfile={openProfile} />
        </View>
        <View style={[StyleSheet.absoluteFill, { display: tab === 'library' ? 'flex' : 'none' }]}>
          <LibraryScreen onOpenBook={openBook} onGoDiscover={goDiscover} onOpenMenu={openMenu} onOpenOnline={openOnline} onOpenProfile={openProfile} />
        </View>
        <View style={[StyleSheet.absoluteFill, { display: tab === 'universe' ? 'flex' : 'none' }]}>
          <UniverseScreen onOpenBook={openBook} onOpenMenu={openMenu} onOpenProfile={openProfile} onOpenPlus={openPlus} />
        </View>
        <View style={[StyleSheet.absoluteFill, { display: tab === 'insights' ? 'flex' : 'none' }]}>
          <InsightsScreen onOpenBook={openBook} onOpenMenu={openMenu} onOpenProfile={openProfile} />
        </View>
      </View>

      {!reader ? <TabBar active={tab} onChange={changeTab} /> : null}

      {reader ? (
        <ReaderOverlay
          key={reader.key}
          bookId={reader.bookId}
          startAt={reader.startAt}
          onClose={closeReader}
          onOpenUniverse={openUniverseFromReader}
          onOpenMenu={openMenu}
          drawerOpen={menuOpen}
          closeTick={closeTick}
        />
      ) : null}

      {overlay ? (
        <SlideOverlay key={overlay}>
          {overlay === 'online' ? (
            <OnlineScreen onClose={() => setOverlay(null)} onRead={(bookKey) => openBook(bookKey)} onGoPlus={() => setOverlay('plus')} />
          ) : null}
          {overlay === 'profile' ? <ProfileScreen onClose={() => setOverlay(null)} /> : null}
          {overlay === 'plus' ? <PlusScreen onClose={() => setOverlay(null)} onOpenOnline={() => setOverlay('online')} /> : null}
        </SlideOverlay>
      ) : null}

      {/* The hamburger menu sits above everything — tabs, overlays and the open book. */}
      <SideMenu
        open={menuOpen}
        tab={tab}
        readerOpen={reader !== null}
        onClose={closeMenu}
        onNavigate={navigateFromMenu}
        onOpenOnline={openOnline}
        onOpenProfile={openProfile}
        onOpenPlus={openPlus}
        onCloseBook={closeBook}
      />
    </View>
  );
}

/**
 * Holds the app on the splash screen until the saved library, settings and plan have been read from
 * storage. Without this, the shell would build on placeholder defaults and could overwrite the save
 * (or let a tap act on the wrong state) before hydration finished.
 */
function HydratedApp() {
  const { ready } = useApp();
  return ready ? <Shell /> : <Splash />;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    Lora_400Regular,
    Lora_400Regular_Italic,
    Lora_500Medium,
    Lora_600SemiBold,
  });

  const ready = fontsLoaded || Boolean(fontError);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {ready ? (
        <AppProvider>
          <HydratedApp />
        </AppProvider>
      ) : (
        <Splash />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgDeep },
  screens: { flex: 1 },
  readerOverlay: { zIndex: 20, backgroundColor: '#05040C' },
  slideOverlay: { zIndex: 40, backgroundColor: '#05040C', overflow: 'hidden' },

  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#030209' },
  splashGlow: { position: 'absolute', width: 320, height: 320, borderRadius: 200, backgroundColor: '#6F5BFF', opacity: 0.5 },
  splashMark: { width: 86, height: 86, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  splashBrand: { fontFamily: fonts.display, fontSize: 44, color: '#FFF9F0', marginTop: 20, letterSpacing: -0.5 },
  splashTag: { fontFamily: fonts.displayItalic, fontSize: 15, color: '#E5DDF8' },
  splashFoot: { position: 'absolute', bottom: 54, fontFamily: fonts.uiSemi, fontSize: 11.5, letterSpacing: 1.4, color: '#8C85AC' },
});

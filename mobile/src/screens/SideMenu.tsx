import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpen,
  ChartColumn,
  ChevronRight,
  Compass,
  Crown,
  Globe,
  Library,
  LogOut,
  Menu,
  Telescope,
  UserRound,
  X,
} from 'lucide-react-native';
import { useApp } from '../state/AppState';
import { colors, fonts } from '../theme';
import { TabKey } from '../components/TabBar';
import { PressableScale } from '../components/ui';
import { select } from '../utils/feedback';
import { paystackConfigured } from '../utils/paystack';

const USE_NATIVE = Platform.OS !== 'web';

/* ---------- Shared round buttons (used in every screen header and in the reader) ---------- */

export function MenuButton({ onPress, style }: { onPress: () => void; style?: object }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.92} accessibilityLabel="Open menu" style={style}>
      <View style={styles.roundBtn}>
        <Menu size={19} color={colors.ink} strokeWidth={2.4} />
      </View>
    </PressableScale>
  );
}

export function AvatarButton({ onPress, size = 40 }: { onPress: () => void; size?: number }) {
  const { profile } = useApp();
  return (
    <PressableScale onPress={onPress} scaleTo={0.92} accessibilityLabel={profile ? 'Open profile' : 'Create profile'}>
      <View
        style={[
          styles.avatarBtn,
          { width: size, height: size, borderRadius: size, backgroundColor: profile ? `${profile.tint}2A` : 'rgba(255,255,255,0.07)', borderColor: profile ? `${profile.tint}AA` : colors.line },
        ]}
      >
        {profile ? <Text style={{ fontSize: size * 0.46 }}>{profile.avatar}</Text> : <UserRound size={size * 0.48} color={colors.ink} strokeWidth={2.2} />}
      </View>
    </PressableScale>
  );
}

/* ---------- Drawer ---------- */

const TABS_MENU: { key: TabKey; label: string; icon: typeof Compass }[] = [
  { key: 'discover', label: 'Discover', icon: Compass },
  { key: 'library', label: 'Library', icon: Library },
  { key: 'universe', label: 'Story Universe', icon: Telescope },
  { key: 'insights', label: 'Insights', icon: ChartColumn },
];

export type SideMenuProps = {
  open: boolean;
  tab: TabKey;
  readerOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: TabKey) => void;
  onOpenOnline: () => void;
  onOpenProfile: () => void;
  onOpenPlus: () => void;
  onCloseBook: () => void;
};

function SideMenu({ open, tab, readerOpen, onClose, onNavigate, onOpenOnline, onOpenProfile, onOpenPlus, onCloseBook }: SideMenuProps) {
  const insets = useSafeAreaInsets();
  const { profile, plusLabel, isPlus, openOnlineCount } = useApp();
  const [render, setRender] = useState(open);
  const anim = useRef(new Animated.Value(open ? 1 : 0)).current;

  useEffect(() => {
    if (open) setRender(true);
    Animated.timing(anim, { toValue: open ? 1 : 0, duration: open ? 300 : 220, easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.quad), useNativeDriver: USE_NATIVE }).start(({ finished }) => {
      if (finished && !open) setRender(false);
    });
  }, [open, anim]);

  if (!render) return null;

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [-340, 0] });
  const backdrop = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const go = (key: TabKey) => {
    select();
    onNavigate(key);
    onClose();
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdrop }]}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4,3,10,0.66)' }]} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>

      <Animated.View style={[styles.panel, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16, transform: [{ translateX }] }]}>
        <LinearGradient colors={['#1A1238', '#0D0A20', '#070512']} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.panelGlow} pointerEvents="none" />

        {/* Brand */}
        <View style={styles.brandRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <LinearGradient colors={['#FFD58F', '#FF9A62', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.brandMark}>
              <BookOpen size={18} color="#24122B" strokeWidth={2.3} style={{ position: 'relative', zIndex: 1 }} />
            </LinearGradient>
            <View>
              <Text style={styles.brand}>Narriva</Text>
              <Text style={styles.brandTag}>Beyond reading. Into the story.</Text>
            </View>
          </View>
          <PressableScale onPress={onClose} scaleTo={0.9} accessibilityLabel="Close menu">
            <View style={styles.roundBtn}>
              <X size={18} color={colors.ink} strokeWidth={2.4} />
            </View>
          </PressableScale>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 18 }}>
          {/* Profile card */}
          <PressableScale
            onPress={() => {
              select();
              onClose();
              onOpenProfile();
            }}
            scaleTo={0.97}
            accessibilityLabel={profile ? `Profile: ${profile.name}` : 'Create your profile'}
          >
            <View style={[styles.profileCard, { borderColor: profile ? `${profile.tint}55` : colors.line }]}>
              <View style={[styles.profileAvatar, { backgroundColor: profile ? `${profile.tint}2A` : 'rgba(255,255,255,0.07)', borderColor: profile ? `${profile.tint}AA` : colors.lineStrong }]}>
                {profile ? <Text style={{ fontSize: 26 }}>{profile.avatar}</Text> : <UserRound size={24} color={colors.soft} strokeWidth={2} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {profile ? profile.name : 'Create your reading profile'}
                </Text>
                <Text style={styles.profileSub} numberOfLines={1}>
                  {profile ? `${profile.genre} reader · growing your shelf` : 'Pick a name, an avatar and a favourite genre'}
                </Text>
              </View>
              <ChevronRight size={17} color={colors.muted} strokeWidth={2.2} />
            </View>
          </PressableScale>

          {/* Reading tabs */}
          <Text style={styles.section}>READ</Text>
          {TABS_MENU.map((t) => {
            const active = !readerOpen && tab === t.key;
            const Icon = t.icon;
            return (
              <PressableScale key={t.key} onPress={() => go(t.key)} scaleTo={0.98} accessibilityLabel={t.label}>
                <View style={[styles.item, active && styles.itemActive]}>
                  <View style={[styles.itemIcon, active && { backgroundColor: 'rgba(255,201,122,0.18)', borderColor: 'rgba(255,201,122,0.55)' }]}>
                    <Icon size={17} color={active ? colors.gold : colors.soft} strokeWidth={2.1} />
                  </View>
                  <Text style={[styles.itemLabel, active && { color: colors.ink }]}>{t.label}</Text>
                  {active ? <View style={styles.activeDot} /> : null}
                </View>
              </PressableScale>
            );
          })}

          <PressableScale
            onPress={() => {
              select();
              onClose();
              onOpenOnline();
            }}
            scaleTo={0.98}
            accessibilityLabel="Online library"
          >
            <View style={styles.item}>
              <View style={[styles.itemIcon, { backgroundColor: 'rgba(124,236,208,0.14)', borderColor: 'rgba(124,236,208,0.42)' }]}>
                <Globe size={17} color={colors.mint} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemLabel}>Online library</Text>
                <Text style={styles.itemHint}>Classics from Project Gutenberg</Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{isPlus ? 'Unlimited' : `${openOnlineCount} saved`}</Text>
              </View>
            </View>
          </PressableScale>

          {/* You */}
          <Text style={styles.section}>YOU</Text>
          <PressableScale
            onPress={() => {
              select();
              onClose();
              onOpenProfile();
            }}
            scaleTo={0.98}
            accessibilityLabel="Profile"
          >
            <View style={styles.item}>
              <View style={styles.itemIcon}>
                <UserRound size={17} color={colors.soft} strokeWidth={2.1} />
              </View>
              <Text style={[styles.itemLabel, { flex: 1 }]}>Your profile</Text>
              <ChevronRight size={16} color={colors.faint} strokeWidth={2.2} />
            </View>
          </PressableScale>

          <PressableScale
            onPress={() => {
              select();
              onClose();
              onOpenPlus();
            }}
            scaleTo={0.98}
            accessibilityLabel="Narriva Plus"
          >
            <View style={[styles.item, styles.plusItem]}>
              <LinearGradient colors={['rgba(255,201,122,0.26)', 'rgba(255,111,165,0.14)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <View style={[styles.itemIcon, { backgroundColor: 'rgba(255,201,122,0.2)', borderColor: 'rgba(255,201,122,0.6)' }]}>
                <Crown size={17} color={colors.gold} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemLabel, { color: '#FFE3B8' }]}>Narriva Plus</Text>
                <Text style={styles.itemHint}>{plusLabel}</Text>
              </View>
              <ChevronRight size={16} color={colors.gold} strokeWidth={2.2} />
            </View>
          </PressableScale>

          {readerOpen ? (
            <>
              <Text style={styles.section}>NOW READING</Text>
              <PressableScale
                onPress={() => {
                  select();
                  onClose();
                  onCloseBook();
                }}
                scaleTo={0.98}
                accessibilityLabel="Close book"
              >
                <View style={styles.item}>
                  <View style={styles.itemIcon}>
                    <LogOut size={17} color={colors.soft} strokeWidth={2.1} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemLabel}>Close book</Text>
                    <Text style={styles.itemHint}>Your place is saved — it will be on your Library shelf</Text>
                  </View>
                </View>
              </PressableScale>
            </>
          ) : null}
        </ScrollView>

        {/* Honest footer */}
        <View style={styles.footNote}>
          <Text style={styles.footNoteText}>
            {paystackConfigured
              ? 'Profile and plan are stored on this device only. Payments are handled securely by Paystack.'
              : 'Demo build · profile and plans are stored on this device only. Payments are not connected.'}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 60 },
  panel: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 312, maxWidth: '86%', paddingHorizontal: 18, borderTopRightRadius: 28, borderBottomRightRadius: 28, borderRightWidth: 1, borderColor: colors.lineStrong, overflow: 'hidden' },
  panelGlow: { position: 'absolute', top: -110, left: -90, width: 280, height: 280, borderRadius: 200, backgroundColor: '#6F5BFF', opacity: 0.28 },

  roundBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: colors.line },
  avatarBtn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },

  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  brandMark: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: fonts.display, fontSize: 23, color: '#FFF9F0', letterSpacing: 0.2, lineHeight: 26 },
  brandTag: { fontFamily: fonts.displayItalic, fontSize: 11.5, color: colors.muted, marginTop: 1 },

  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, marginBottom: 6 },
  profileAvatar: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  profileName: { fontFamily: fonts.uiBold, fontSize: 14.5, color: colors.ink },
  profileSub: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.muted, marginTop: 2 },

  section: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.7, color: colors.faint, marginTop: 16, marginBottom: 7, marginLeft: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 16, marginBottom: 4, overflow: 'hidden' },
  itemActive: { backgroundColor: 'rgba(255,201,122,0.09)', borderWidth: 1, borderColor: 'rgba(255,201,122,0.22)' },
  itemIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line },
  itemLabel: { fontFamily: fonts.uiBold, fontSize: 14, color: colors.soft },
  itemHint: { fontFamily: fonts.uiMedium, fontSize: 11, color: colors.muted, marginTop: 1.5 },
  activeDot: { width: 7, height: 7, borderRadius: 7, backgroundColor: colors.gold },
  plusItem: { borderWidth: 1, borderColor: 'rgba(255,201,122,0.3)' },
  countPill: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 999, backgroundColor: 'rgba(124,236,208,0.14)', borderWidth: 1, borderColor: 'rgba(124,236,208,0.35)' },
  countPillText: { fontFamily: fonts.uiBold, fontSize: 10, color: colors.mint },

  footNote: { paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  footNoteText: { fontFamily: fonts.uiMedium, fontSize: 10.5, lineHeight: 15, color: colors.faint },
});

export default memo(SideMenu);

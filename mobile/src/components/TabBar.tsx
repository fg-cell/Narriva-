import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Compass, Library, Telescope, ChartColumn, LucideIcon } from 'lucide-react-native';
import { colors, fonts, glow } from '../theme';
import { tap } from '../utils/feedback';

export type TabKey = 'discover' | 'library' | 'universe' | 'insights';

export const TABS: { key: TabKey; label: string; icon: LucideIcon }[] = [
  { key: 'discover', label: 'Discover', icon: Compass },
  { key: 'library', label: 'Library', icon: Library },
  { key: 'universe', label: 'Universe', icon: Telescope },
  { key: 'insights', label: 'Insights', icon: ChartColumn },
];

const USE_NATIVE = Platform.OS !== 'web';
const BAR_H = 62;
const PAD = 6;
const R = 31;

/**
 * Floating glass tab bar. Four calm icon-over-label tabs sit inside a blurred capsule;
 * the selected tab is marked by a light "liquid glass" lens that slides between tabs,
 * stretching while it travels and settling back like a droplet.
 */
function TabBar({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, TABS.findIndex((t) => t.key === active));

  const slide = useRef(new Animated.Value(index)).current;
  /** Horizontal stretch of the lens while it travels (1 = resting). */
  const stretch = useRef(new Animated.Value(1)).current;
  /** 1 while travelling, fades the specular sparkle in and out. */
  const travel = useRef(new Animated.Value(0)).current;
  const lastIndex = useRef(index);

  // Keep the very first layout in sync without animating in from tab 0.
  const placed = useRef(false);
  useEffect(() => {
    if (!placed.current) {
      placed.current = true;
      slide.setValue(index);
      lastIndex.current = index;
      return;
    }
    const dist = Math.abs(index - lastIndex.current);
    lastIndex.current = index;
    if (!dist) return;

    stretch.stopAnimation();
    travel.stopAnimation();
    stretch.setValue(1);
    const peak = 1 + Math.min(0.32, 0.14 * dist);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(stretch, { toValue: peak, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.spring(stretch, { toValue: 1, speed: 13, bounciness: 12, useNativeDriver: USE_NATIVE }),
      ]),
      Animated.sequence([
        Animated.timing(travel, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
        Animated.timing(travel, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
      ]),
      Animated.spring(slide, { toValue: index, speed: 14, bounciness: 9, useNativeDriver: USE_NATIVE }),
    ]).start();
  }, [index, slide, stretch, travel]);

  const tabW = width > 0 ? (width - PAD * 2) / TABS.length : 0;
  const travelX = slide.interpolate({ inputRange: [0, TABS.length - 1], outputRange: [0, tabW * (TABS.length - 1)] });
  // scaleX grows from the centre, so pull the lens back by half the extra width to keep it centred in its tab.
  const lensX = Animated.subtract(travelX, Animated.multiply(Animated.subtract(stretch, 1), tabW / 2));
  const sparkle = travel.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.42] });

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View
        style={[styles.bar, glow('#6F5BFF', 0.32), Platform.OS === 'android' && styles.barAndroidTint]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {/* Real backdrop blur where the platform does it natively and cheaply (iOS, web). On Android
            Expo Go has no live blur target, so the tint layers below carry the glass look without the cost. */}
        {Platform.OS !== 'android' ? (
          <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
        ) : null}
        {/* dark glass tint so labels stay readable over any screen */}
        <View style={styles.tint} pointerEvents="none" />
        {/* top glass sheen + rim */}
        <LinearGradient colors={['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0)']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={styles.rim} pointerEvents="none" />

        {tabW > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.lens, { width: tabW, transform: [{ translateX: lensX }, { scaleX: stretch }] }]}
          >
            {/* refractive body of the lens */}
            <LinearGradient
              colors={['rgba(255,255,255,0.34)', 'rgba(201,184,255,0.20)', 'rgba(255,143,177,0.10)']}
              locations={[0, 0.5, 1]}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: R - PAD }]}
            />
            {/* soft inner bloom that travels with the lens */}
            <Animated.View style={[styles.bloom, { opacity: sparkle }]} />
            {/* specular edge along the top */}
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.specular}
            />
            {/* crisp glass outline */}
            <View style={styles.lensRim} />
          </Animated.View>
        ) : null}

        {TABS.map((t) => {
          const on = t.key === active;
          const Icon = t.icon;
          return (
            <Pressable
              key={t.key}
              style={styles.tab}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              onPress={() => {
                if (!on) {
                  tap();
                  onChange(t.key);
                }
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label}
            >
              <View style={styles.iconWrap}>
                <Icon size={20} color={on ? '#FFFFFF' : colors.muted} strokeWidth={on ? 2.35 : 1.95} />
              </View>
              <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1} allowFontScaling={false}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 16, paddingTop: 6 },
  bar: {
    width: '100%',
    maxWidth: 460,
    height: BAR_H,
    borderRadius: R,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAD,
    backgroundColor: 'rgba(14,10,30,0.62)',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  barAndroidTint: { backgroundColor: 'rgba(14,10,30,0.8)' },
  tint: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(10,8,24,0.34)' },
  rim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: R, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },

  lens: { position: 'absolute', left: PAD, top: PAD, bottom: PAD, borderRadius: R - PAD, overflow: 'hidden' },
  bloom: { position: 'absolute', left: '18%', top: '8%', width: '64%', height: '52%', borderRadius: 99, backgroundColor: '#FFFFFF' },
  specular: { position: 'absolute', top: 0.75, left: 14, right: 14, height: 1.6, borderRadius: 2 },
  lensRim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: R - PAD, borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)' },

  tab: { flex: 1, height: BAR_H - PAD * 2, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: R - PAD },
  iconWrap: { height: 22, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.uiBold, fontSize: 10, lineHeight: 13, letterSpacing: 0.2, color: colors.muted, textAlign: 'center' },
  labelOn: { color: '#FFFFFF' },
});

// `active` and `onChange` are stable, so the bar only re-renders when the selected tab actually changes.
export default memo(TabBar);

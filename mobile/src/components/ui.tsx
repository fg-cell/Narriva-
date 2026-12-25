import React, { useEffect, useId, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { colors, fonts, glow as glowStyle } from '../theme';

const USE_NATIVE = Platform.OS !== 'web';

/* ---------- Glass surface ---------- */
export function Glass({
  children,
  style,
  radius = 24,
  borderColor = colors.line,
  sheen,
  intensity = 28,
  bg = 'rgba(20,16,42,0.52)',
}: {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  borderColor?: string;
  sheen?: string;
  intensity?: number;
  bg?: string;
}) {
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: 1, borderColor, backgroundColor: bg }, style]}>
      {/* Android has no live blur target here (expo-blur falls back to a no-op), so skip the extra native view per card. */}
      {Platform.OS !== 'android' ? <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
      {sheen ? (
        <LinearGradient
          colors={[sheen, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: 0.3 }]}
        />
      ) : null}
      {children}
    </View>
  );
}

/* ---------- Pressable with a springy scale ---------- */
export function PressableScale({
  children,
  onPress,
  onLongPress,
  style,
  containerStyle,
  scaleTo = 0.96,
  disabled,
  hitSlop,
  accessibilityLabel,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Style for the inner animated view (gets the press scale). */
  style?: StyleProp<ViewStyle>;
  /** Style for the outer pressable (use for flex / width in a row). */
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  disabled?: boolean;
  hitSlop?: number;
  accessibilityLabel?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) => {
    Animated.spring(scale, { toValue: to, useNativeDriver: USE_NATIVE, speed: 42, bounciness: 0 }).start();
  };
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => spring(scaleTo)}
      onPressOut={() => spring(1)}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={containerStyle}
    >
      <Animated.View style={[style, { transform: [{ scale }] }, disabled ? { opacity: 0.45 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ---------- Gradient CTA ---------- */
export function GradientButton({
  label,
  icon,
  onPress,
  gradient = ['#FFD58F', '#FF9A62'],
  labelColor = '#24122B',
  style,
  glowColor,
  size = 'md',
  disabled,
}: {
  label: string;
  icon?: React.ReactNode;
  onPress?: () => void;
  gradient?: readonly [string, string] | string[];
  labelColor?: string;
  style?: StyleProp<ViewStyle>;
  glowColor?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      style={[{ borderRadius: 999 }, glowColor ? glowStyle(glowColor, 0.45) : null, style]}
      accessibilityLabel={label}
    >
      <LinearGradient
        colors={gradient as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.cta,
          size === 'sm' && { paddingVertical: 9, paddingHorizontal: 14 },
          { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
        ]}
      >
        {icon}
        <Text style={[styles.ctaText, { color: labelColor }, size === 'sm' && { fontSize: 13 }]}>{label}</Text>
      </LinearGradient>
    </PressableScale>
  );
}

/* ---------- Round glass icon button ---------- */
export function IconButton({
  icon,
  onPress,
  size = 42,
  badge,
  accessibilityLabel,
  active,
}: {
  icon: React.ReactNode;
  onPress?: () => void;
  size?: number;
  badge?: boolean;
  accessibilityLabel?: string;
  active?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      style={[
        styles.iconBtn,
        { width: size, height: size, borderRadius: size },
        active && { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: colors.lineStrong },
      ]}
      accessibilityLabel={accessibilityLabel}
    >
      {icon}
      {badge ? <View style={styles.badgeDot} /> : null}
    </PressableScale>
  );
}

/* ---------- Small gradient icon tile ---------- */
export function IconTile({
  icon,
  tint,
  size = 44,
  radius = 14,
  gradient,
}: {
  icon: React.ReactNode;
  tint: string;
  size?: number;
  radius?: number;
  gradient?: readonly [string, string];
}) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {gradient ? (
        <LinearGradient colors={gradient as [string, string]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: `${tint}26`, borderWidth: 1, borderColor: `${tint}55` }]} />
      )}
      {icon}
    </View>
  );
}

/* ---------- Pill chip ---------- */
export function Pill({
  label,
  icon,
  active,
  onPress,
  tint = colors.lilac,
  style,
}: {
  label: string;
  icon?: React.ReactNode;
  active?: boolean;
  onPress?: () => void;
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const inner = (
    <View
      style={[
        styles.pill,
        active && { backgroundColor: `${tint}2E`, borderColor: `${tint}AA` },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.pillText, active && { color: colors.ink }]}>{label}</Text>
    </View>
  );
  if (!onPress) return inner;
  return (
    <PressableScale onPress={onPress} scaleTo={0.94}>
      {inner}
    </PressableScale>
  );
}

/* ---------- Section header ---------- */
export function SectionTitle({
  title,
  caption,
  action,
  onAction,
}: {
  title: string;
  caption?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionRow}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <LinearGradient colors={['#FFD58F', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ width: 4, height: 18, borderRadius: 4 }} />
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        {caption ? <Text style={styles.sectionCaption}>{caption}</Text> : null}
      </View>
      {action ? (
        <PressableScale onPress={onAction} scaleTo={0.94} style={{ paddingVertical: 4, paddingLeft: 10 }}>
          <Text style={styles.sectionAction}>{action}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

/* ---------- Animated progress ring ---------- */
export function ProgressRing({
  size = 48,
  stroke = 5,
  progress,
  gradient = ['#FFD58F', '#FF6FA5'],
  track = 'rgba(255,255,255,0.14)',
  children,
}: {
  size?: number;
  stroke?: number;
  progress: number;
  gradient?: readonly [string, string];
  track?: string;
  children?: React.ReactNode;
}) {
  const raw = useId();
  const gid = `ring${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgLinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gradient[0]} />
            <Stop offset="1" stopColor={gradient[1]} />
          </SvgLinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - clamped)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/* ---------- Tiny dot + label meta ---------- */
export function Meta({ icon, text, color = colors.muted, textStyle }: { icon?: React.ReactNode; text: string; color?: string; textStyle?: TextStyle }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {icon}
      <Text style={[{ fontFamily: fonts.uiSemi, fontSize: 11.5, color, letterSpacing: 0.2 }, textStyle]}>{text}</Text>
    </View>
  );
}

/* ---------- Entrance reveal ---------- */
export function Reveal({
  children,
  delay = 0,
  style,
  distance = 18,
}: {
  children?: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  distance?: number;
}) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }).start();
  }, [t, delay]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[style, { opacity: t, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 999,
    overflow: 'hidden',
  },
  ctaText: { fontFamily: fonts.uiExtra, fontSize: 14.5, letterSpacing: 0.2 },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'visible',
  },
  badgeDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 7,
    backgroundColor: '#FF7FA5',
    borderWidth: 1.5,
    borderColor: '#1A1233',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderWidth: 1,
    borderColor: colors.line,
  },
  pillText: { fontFamily: fonts.uiSemi, fontSize: 12.5, color: colors.soft },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, paddingHorizontal: 2 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 23, color: colors.ink, letterSpacing: 0.1 },
  sectionCaption: { fontFamily: fonts.uiMedium, fontSize: 12, color: colors.faint, marginTop: 3, marginLeft: 13 },
  sectionAction: { fontFamily: fonts.uiBold, fontSize: 12.5, color: colors.gold },
});

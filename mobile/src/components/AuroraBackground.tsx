import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { AURORA } from '../theme';

const USE_NATIVE = Platform.OS !== 'web';

type OrbProps = {
  color: string;
  size: number;
  left: number;
  top: number;
  driftX: number;
  driftY: number;
  duration: number;
  delay?: number;
  opacity?: number;
  scaleTo?: number;
  id: string;
};

const GlowOrb = memo(function GlowOrb({ color, size, left, top, driftX, driftY, duration, delay = 0, opacity = 0.9, scaleTo = 1.18, id }: OrbProps) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(t, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
        Animated.timing(t, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, duration, delay]);

  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [0, driftX] });
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, driftY] });
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: size,
        height: size,
        opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.62} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.26} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
});

type Dust = {
  left: number; top: number; size: number; duration: number; delay: number; rise: number; sway: number; color: string; kind: 'dot' | 'spark';
};

const makeDust = (count: number, colors: string[]): Dust[] => {
  // Deterministic pseudo-random so the scene is stable between renders.
  let seed = 20261223;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, (_, i) => ({
    left: rnd(),
    top: 0.12 + rnd() * 0.86,
    size: 2 + rnd() * 3.4,
    duration: 6000 + rnd() * 7000,
    delay: rnd() * 6000,
    rise: 60 + rnd() * 130,
    sway: (rnd() - 0.5) * 44,
    color: colors[i % colors.length],
    kind: rnd() > 0.62 ? 'spark' : 'dot',
  }));
};

const DustMote = memo(function DustMote({ d, W, H }: { d: Dust; W: number; H: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(d.delay),
        Animated.timing(t, { toValue: 1, duration: d.duration, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, d]);

  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -d.rise] });
  const translateX = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, d.sway, d.sway * 0.3] });
  const opacity = t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 0.9, 0.55, 0] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '120deg'] });

  if (d.kind === 'spark') {
    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: d.left * W,
          top: d.top * H,
          opacity,
          transform: [{ translateY }, { translateX }, { rotate }],
        }}
      >
        {/* Four-point sparkle drawn with two thin crossed bars. */}
        <View style={{ width: d.size * 3, height: d.size * 3, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: d.size * 3, height: 1.2, backgroundColor: d.color, borderRadius: 2 }} />
          <View style={{ position: 'absolute', width: 1.2, height: d.size * 3, backgroundColor: d.color, borderRadius: 2 }} />
          <View style={{ width: d.size * 0.9, height: d.size * 0.9, borderRadius: d.size, backgroundColor: d.color, opacity: 0.9 }} />
        </View>
      </Animated.View>
    );
  }
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: d.left * W,
        top: d.top * H,
        width: d.size,
        height: d.size,
        borderRadius: d.size,
        backgroundColor: d.color,
        opacity,
        transform: [{ translateY }, { translateX }],
      }}
    />
  );
});

type Props = {
  /** Four glow colours in the corners. */
  palette?: readonly string[];
  base?: [string, string, string];
  dustCount?: number;
  fadeBottom?: boolean;
  dim?: number;
};

function AuroraBackground({ palette = AURORA, base = ['#0E0A26', '#080614', '#04030A'], dustCount = 18, fadeBottom = true, dim = 0 }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const dust = useMemo(() => makeDust(dustCount, ['#FFE2B0', '#C9B8FF', '#8FE8FF', '#FFB7D0']), [dustCount]);
  const big = Math.max(W, 420) * 1.02;
  const p = palette.length >= 4 ? palette : AURORA;

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: base[2] }]} pointerEvents="none">
      <LinearGradient colors={base} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} />

      {/* Slow-drifting aurora glows. They stay mounted and just take the new palette, so switching scenes
          never tears down and rebuilds four large gradient SVGs (which made tab changes feel sluggish). */}
      <GlowOrb id="orb-a" color={p[0]} size={big * 0.95} left={-W * 0.36} top={-H * 0.16} driftX={W * 0.22} driftY={H * 0.07} duration={9000} opacity={0.95} />
      <GlowOrb id="orb-b" color={p[1]} size={big * 0.85} left={W * 0.34} top={H * 0.02} driftX={-W * 0.2} driftY={H * 0.1} duration={11000} delay={600} opacity={0.8} />
      <GlowOrb id="orb-c" color={p[2]} size={big * 0.8} left={-W * 0.25} top={H * 0.42} driftX={W * 0.26} driftY={-H * 0.1} duration={12500} delay={1200} opacity={0.7} />
      <GlowOrb id="orb-d" color={p[3]} size={big * 0.72} left={W * 0.38} top={H * 0.56} driftX={-W * 0.24} driftY={-H * 0.08} duration={10500} delay={300} opacity={0.55} />

      {/* Fine starfield for depth. */}
      <Svg style={StyleSheet.absoluteFill} width={W} height={H} pointerEvents="none">
        {Array.from({ length: 46 }, (_, i) => {
          const s = 20261223 + i * 7919;
          const x = ((s * 9301 + 49297) % 233280) / 233280;
          const y = ((s * 233 + 7919) % 100003) / 100003;
          return <Circle key={i} cx={x * W} cy={y * H} r={i % 9 === 0 ? 1.6 : 0.9} fill="#FFFFFF" opacity={0.1 + (i % 5) * 0.055} />;
        })}
      </Svg>

      {dust.map((d, i) => (
        <DustMote key={i} d={d} W={W} H={H} />
      ))}

      {dim > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(4,3,10,${dim})` }]} />}
      {fadeBottom && (
        <LinearGradient colors={['rgba(6,5,13,0)', 'rgba(6,5,13,0.35)', 'rgba(6,5,13,0.96)']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      )}
    </View>
  );
}

// Only re-render when the palette (or other visual props) actually changes.
export default memo(AuroraBackground);

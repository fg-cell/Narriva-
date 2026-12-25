import React, { useId, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, Line, LinearGradient as SvgLinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Book, Motif } from '../data/stories';
import { fonts } from '../theme';
import { Flame, KeyRound, Mail, Compass } from 'lucide-react-native';

function MotifArt({ motif, accent, uid }: { motif: Motif; accent: string; uid: string }) {
  const glowId = `glow-${uid}`;
  const line = 'rgba(255,255,255,0.72)';
  const soft = 'rgba(255,255,255,0.38)';

  if (motif === 'lantern') {
    return (
      <>
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFF2C9" stopOpacity={0.95} />
            <Stop offset="0.35" stopColor={accent} stopOpacity={0.6} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={132} cy={104} r={74} fill={`url(#${glowId})`} />
        <Circle cx={132} cy={104} r={23} fill="#FFF6DA" opacity={0.95} />
        <Circle cx={132} cy={104} r={44} stroke={soft} strokeWidth={1} fill="none" />
        <Circle cx={132} cy={104} r={68} stroke="rgba(255,255,255,0.2)" strokeWidth={1} fill="none" strokeDasharray="2 6" />
        {/* Lighthouse beams */}
        <Path d="M132 104 L24 44 L54 24 Z" fill="#FFF2C9" opacity={0.2} />
        <Path d="M132 104 L186 14 L200 46 Z" fill="#FFF2C9" opacity={0.16} />
        {/* Tower silhouette */}
        <Path d="M112 292 L122 132 L142 132 L152 292 Z" fill="rgba(18,6,14,0.72)" />
        <Path d="M116 176 L148 176 M118 156 L146 156 M120 214 L144 214" stroke="rgba(255,255,255,0.35)" strokeWidth={1.2} />
        <Path d="M122 132 L132 116 L142 132 Z" fill="rgba(18,6,14,0.8)" />
        {/* Sea glints */}
        <Path d="M30 258 q14 -8 28 0 t28 0 M128 252 q14 -8 28 0 t28 0 M46 276 q12 -7 24 0 t24 0" stroke="rgba(255,255,255,0.35)" strokeWidth={1.4} fill="none" strokeLinecap="round" />
        {/* Stars */}
        {[
          [34, 86, 1.6], [62, 52, 1.2], [176, 92, 1.4], [24, 140, 1.1], [168, 152, 1.2], [92, 36, 1.1],
        ].map(([x, y, r], i) => (
          <Circle key={i} cx={x} cy={y} r={r} fill="#FFF6DA" opacity={0.85} />
        ))}
      </>
    );
  }

  if (motif === 'archive') {
    return (
      <>
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#C9CFFF" stopOpacity={0.85} />
            <Stop offset="1" stopColor="#6E78FF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={100} cy={112} r={82} fill={`url(#${glowId})`} opacity={0.65} />
        {/* Moon */}
        <Circle cx={132} cy={92} r={40} stroke={line} strokeWidth={1.3} fill="none" />
        <Path d="M132 52 A40 40 0 0 1 132 132 A52 52 0 0 1 132 52 Z" fill="rgba(255,255,255,0.14)" />
        <Circle cx={132} cy={92} r={56} stroke={soft} strokeWidth={0.9} fill="none" strokeDasharray="1.5 5" />
        {/* Arches */}
        <Path d="M44 246 L44 172 Q44 134 82 134 Q120 172 120 172 L120 246" stroke={line} strokeWidth={1.4} fill="rgba(8,8,40,0.42)" />
        <Path d="M66 246 L66 180 Q66 160 84 160 Q102 180 102 180 L102 246" stroke={soft} strokeWidth={1.1} fill="none" />
        {/* Shelves of books */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Rect key={i} x={142 + i * 6.2} y={i % 3 === 1 ? 206 : 196} width={3.6} height={i % 3 === 1 ? 40 : 50} rx={1} fill={i % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.28)'} />
        ))}
        <Line x1={22} y1={248} x2={178} y2={248} stroke={line} strokeWidth={1.2} />
        {/* Floating page lines */}
        <Path d="M34 64 l20 -8 l0 26 l-20 8 z" fill="rgba(255,255,255,0.3)" />
        <Path d="M40 70 l9 -3.5 M40 76 l9 -3.5 M40 82 l6 -2.4" stroke="rgba(255,255,255,0.65)" strokeWidth={1} />
        {[[58, 36], [170, 150], [30, 130], [156, 44]].map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={1.3} fill="#E6E9FF" opacity={0.8} />
        ))}
      </>
    );
  }

  if (motif === 'storm') {
    return (
      <>
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFE7C2" stopOpacity={0.95} />
            <Stop offset="0.6" stopColor="#FF9A6C" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#FF9A6C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={100} cy={120} r={86} fill={`url(#${glowId})`} />
        <Circle cx={100} cy={126} r={50} fill="#FFE9CC" opacity={0.92} />
        <Circle cx={100} cy={126} r={66} stroke={soft} strokeWidth={1} fill="none" />
        <Circle cx={100} cy={126} r={84} stroke="rgba(255,255,255,0.2)" strokeWidth={1} fill="none" strokeDasharray="2 6" />
        {/* Rain */}
        {[30, 46, 164, 176, 62, 140].map((x, i) => (
          <Line key={i} x1={x} y1={48 + (i % 3) * 16} x2={x - 12} y2={92 + (i % 3) * 16} stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} strokeLinecap="round" />
        ))}
        {/* Horizon waves */}
        <Path d="M14 214 q14 -10 28 0 t28 0 t28 0 t28 0 t28 0 t28 0" stroke={line} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <Path d="M24 230 q14 -10 28 0 t28 0 t28 0 t28 0 t28 0" stroke={soft} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        {/* Envelope */}
        <G>
          <Rect x={60} y={142} width={80} height={52} rx={6} fill="#FFF7EC" opacity={0.96} />
          <Path d="M60 148 L100 178 L140 148" stroke="#C2521C" strokeWidth={2} fill="none" strokeLinejoin="round" />
          <Circle cx={100} cy={170} r={7} fill="#E8673E" />
        </G>
        {[[36, 62], [168, 70], [22, 152], [178, 180]].map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={1.3} fill="#FFF2DA" opacity={0.85} />
        ))}
      </>
    );
  }

  // compass
  return (
    <>
      <Defs>
        <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#B8FFE0" stopOpacity={0.8} />
          <Stop offset="1" stopColor="#2FE3C3" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={100} cy={120} r={86} fill={`url(#${glowId})`} opacity={0.55} />
      <Circle cx={100} cy={120} r={64} stroke={line} strokeWidth={1.3} fill="rgba(3,28,32,0.35)" />
      <Circle cx={100} cy={120} r={52} stroke={soft} strokeWidth={1} fill="none" strokeDasharray="3 5" />
      <Circle cx={100} cy={120} r={74} stroke="rgba(255,255,255,0.22)" strokeWidth={1} fill="none" />
      {/* Compass rose */}
      <Path d="M100 58 L110 110 L162 120 L110 130 L100 182 L90 130 L38 120 L90 110 Z" fill="rgba(255,255,255,0.28)" stroke={line} strokeWidth={1.3} strokeLinejoin="round" />
      <Path d="M100 58 L100 182 M38 120 L162 120" stroke={soft} strokeWidth={0.8} />
      <Path d="M100 120 L154 74 L110 110 Z M100 120 L46 166 L90 130 Z" fill="#062B2E" opacity={0.55} />
      <Circle cx={100} cy={120} r={7} fill="#F2C879" stroke="#062B2E" strokeWidth={1.5} />
      {/* Ticks */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return <Line key={i} x1={100 + Math.cos(a) * 64} y1={120 + Math.sin(a) * 64} x2={100 + Math.cos(a) * 71} y2={120 + Math.sin(a) * 71} stroke={line} strokeWidth={1.4} strokeLinecap="round" />;
      })}
      {/* Dotted voyage */}
      <Path d="M22 236 C 56 206, 80 262, 118 236 S 170 220, 184 244" stroke="rgba(255,255,255,0.55)" strokeWidth={1.4} fill="none" strokeDasharray="2 6" strokeLinecap="round" />
      <Circle cx={118} cy={236} r={3.4} fill="#F2C879" />
      {[[38, 60], [172, 64], [26, 160], [176, 176]].map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={1.3} fill="#E6FFF5" opacity={0.85} />
      ))}
    </>
  );
}

export default function BookCover({ book, width, radius = 14 }: { book: Book; width: number; radius?: number }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  const height = Math.round(width * 1.5);
  const c = book.cover;
  // All typography and spacing scale with the cover so thumbnails stay as tidy as full covers.
  const pad = Math.max(9, width * 0.1);
  const titleSize = Math.max(8.5, Math.min(23, width * 0.125));
  const MotifIcon = c.motif === 'lantern' ? Flame : c.motif === 'archive' ? KeyRound : c.motif === 'storm' ? Mail : Compass;
  const [imgFailed, setImgFailed] = useState(false);

  // Library books carry their real scanned cover; fall back to the drawn cover if the image can't load.
  if (c.image && !imgFailed) {
    return (
      <View style={{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: c.to }}>
        <Image
          source={{ uri: c.image }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setImgFailed(true)}
          accessibilityIgnoresInvertColors
        />
        {/* Spine shadow + highlight so scanned covers still sit on the shelf like the drawn ones */}
        <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.max(10, width * 0.07) }} pointerEvents="none" />
        <LinearGradient colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: Math.max(10, width * 0.07), top: 0, bottom: 0, width: 1.5 }} pointerEvents="none" />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }]} />
      </View>
    );
  }

  return (
    <View style={{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: c.to }}>
      <LinearGradient colors={[c.from, c.via, c.to]} locations={[0, 0.56, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.92, y: 1 }} style={StyleSheet.absoluteFill} />

      <Svg viewBox="0 0 200 300" style={StyleSheet.absoluteFill} pointerEvents="none">
        <MotifArt motif={c.motif} accent={c.accent} uid={raw} />
      </Svg>

      {/* Text legibility fade */}
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.06)', 'rgba(0,0,0,0.72)']}
        locations={[0, 0.45, 1]}
        style={[StyleSheet.absoluteFill, { top: undefined, height: height * 0.62, position: 'absolute', bottom: 0 }]}
      />
      {/* Spine shadow + highlight */}
      <LinearGradient colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.max(12, width * 0.09) }} />
      <LinearGradient colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: Math.max(12, width * 0.09), top: 0, bottom: 0, width: 1.5 }} />

      {/* Top ornament: tiny genre word + motif icon */}
      <View style={{ position: 'absolute', left: pad, right: Math.max(7, width * 0.06), top: Math.max(8, width * 0.08), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {width >= 96 ? (
          <Text style={{ fontFamily: fonts.uiBold, fontSize: Math.max(5.5, width * 0.04), letterSpacing: Math.max(1, width * 0.012), color: 'rgba(255,255,255,0.82)' }} numberOfLines={1}>{book.genre.toUpperCase()}</Text>
        ) : null}
        <View style={{ width: Math.max(16, width * 0.11), height: Math.max(16, width * 0.11), borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center', marginLeft: 4 }}>
          <MotifIcon size={Math.max(9, width * 0.058)} color="#FFF7E8" strokeWidth={2} />
        </View>
      </View>

      {/* Title block */}
      <View style={{ position: 'absolute', left: pad, right: Math.max(7, width * 0.06), bottom: Math.max(8, width * 0.085) }}>
        <LinearGradient colors={['#FFE2A8', '#FF9A62']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: Math.max(14, width * 0.17), height: Math.max(1.6, width * 0.015), borderRadius: 2, marginBottom: Math.max(4, width * 0.045) }} />
        <Text style={{ fontFamily: fonts.display, fontSize: titleSize, lineHeight: titleSize * 1.16, color: '#FFF9F0', textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } }} numberOfLines={4}>
          {book.title}
        </Text>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: Math.max(5.5, width * 0.042), letterSpacing: Math.max(0.8, width * 0.01), color: 'rgba(255,255,255,0.78)', marginTop: Math.max(4, width * 0.05) }} numberOfLines={1}>
          {book.author.toUpperCase()}
        </Text>
      </View>

      {/* Inner hairline */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }]} />
    </View>
  );
}

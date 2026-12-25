import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Award,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  CloudRain,
  Flame,
  Headphones,
  Leaf,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  Target,
  Trophy,
  Zap,
} from 'lucide-react-native';
import type { OpenAt } from '../../App';
import { BOOKS, MOODS, MoodKey } from '../data/stories';
import { computeStreak, dayKey, todaySeconds, useApp } from '../state/AppState';
import { colors, fonts } from '../theme';
import { Glass, PressableScale, ProgressRing, Reveal, SectionTitle } from '../components/ui';
import { AvatarButton, MenuButton } from './SideMenu';
import { tap } from '../utils/feedback';

const USE_NATIVE = Platform.OS !== 'web';
const GOALS = [10, 15, 20, 30];
const MOOD_ICONS: Record<MoodKey, typeof Sun> = { warm: Sunset, mystery: Moon, joy: Sun, sad: CloudRain, storm: Zap, vintage: Leaf };

function WeekBars({ daily }: { daily: Record<string, number> }) {
  const bars = useMemo(() => {
    const out: { key: string; label: string; minutes: number; today: boolean }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = dayKey(d);
      out.push({ key, label: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()], minutes: Math.round((daily[key] ?? 0) / 60), today: i === 0 });
    }
    return out;
  }, [daily]);
  const max = Math.max(1, ...bars.map((b) => b.minutes));
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 900, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE }).start();
  }, [anim]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 128, marginTop: 10 }}>
      {bars.map((b) => {
        const fraction = b.minutes > 0 ? Math.max(0.14, b.minutes / max) : 0.045;
        return (
          <View key={b.key} style={{ flex: 1, alignItems: 'center', gap: 7 }}>
            <Text style={[styles.barValue, b.today && { color: colors.gold }]}>{b.minutes > 0 ? `${b.minutes}m` : ''}</Text>
            <View style={styles.barTrack}>
              <Animated.View style={{ width: '100%', height: `${fraction * 100}%`, transformOrigin: 'bottom', transform: [{ scaleY: anim }] }}>
                <LinearGradient
                  colors={b.today ? ['#FFE0A6', '#FF6FA5'] : b.minutes > 0 ? ['#B9A7FF', '#6F5BFF'] : ['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.1)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={{ flex: 1, borderRadius: 8, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 }}
                />
              </Animated.View>
            </View>
            <Text style={[styles.barLabel, b.today && { color: colors.ink, fontFamily: fonts.uiExtra }]}>{b.label}</Text>
          </View>
        );
      })}
      <Text style={{ position: 'absolute', right: 0, top: -4, fontFamily: fonts.uiSemi, fontSize: 10, color: colors.faint }}>minutes / day</Text>
    </View>
  );
}

function InsightsScreen({
  onOpenBook,
  onOpenMenu,
  onOpenProfile,
}: {
  onOpenBook: (id: string, at?: OpenAt) => void;
  onOpenMenu: () => void;
  onOpenProfile: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { stats, setGoal, bookProgress, progress, bookExists } = useApp();
  const streak = computeStreak(stats.days);
  const todayMin = Math.round(todaySeconds(stats) / 60);
  const goalPct = Math.min(1, todayMin / Math.max(1, stats.goalMinutes));
  const totalMin = Math.round(stats.seconds / 60);
  // Count every story finished — the four written-for-Narriva books and any online classics on the shelf.
  const finishedEntries = Object.entries(progress).filter(([id, e]) => e?.finished && bookExists(id));
  const finished = finishedEntries.length;
  const localFinished = BOOKS.filter((b) => progress[b.id]?.finished).length;

  const badges = [
    { key: 'first', title: 'First page', hint: 'Open any book', icon: BookOpen, tint: '#FFB35C', done: Object.keys(progress).length > 0 },
    { key: 'chapter', title: 'Chapter finisher', hint: 'Finish one book', icon: Trophy, tint: '#FFD58F', done: stats.chaptersFinished > 0 || finished > 0 },
    { key: 'moods', title: 'Mood explorer', hint: 'Feel 4 moods', icon: Sparkles, tint: '#FF8FB1', done: stats.moods.length >= 4 },
    { key: 'streak', title: 'Three-day spell', hint: 'Listen 3 days running', icon: Flame, tint: '#9A8CFF', done: streak >= 3 },
    { key: 'marathon', title: 'Deep listener', hint: 'Listen for 30 minutes', icon: Headphones, tint: '#7CECD0', done: totalMin >= 30 },
    { key: 'shelf', title: 'Whole shelf', hint: 'Finish every written-for-Narriva book', icon: Award, tint: '#FFE0A6', done: localFinished >= BOOKS.length },
  ];
  const unlocked = badges.filter((b) => b.done).length;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 128 + insets.bottom }}>
        <Reveal delay={0} style={styles.headerRow}>
          <MenuButton onPress={onOpenMenu} />
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>READING INTELLIGENCE</Text>
            <Text style={styles.title}>Insights</Text>
          </View>
          <AvatarButton onPress={() => { tap(); onOpenProfile(); }} size={40} />
        </Reveal>
        <Reveal delay={30} style={{ paddingHorizontal: 22, marginTop: 6 }}>
          <Text style={styles.sub}>Your listening, remembered — and gently nudged.</Text>
        </Reveal>

        {/* Goal ring card */}
        <Reveal delay={70} style={{ paddingHorizontal: 22, marginTop: 22 }}>
          <Glass radius={28} sheen="#FFD58F" style={styles.goalCard}>
            <ProgressRing size={128} stroke={11} progress={goalPct} gradient={['#FFE0A6', '#FF6FA5']} track="rgba(255,255,255,0.1)">
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.goalValue}>{todayMin}</Text>
                <Text style={styles.goalUnit}>MIN TODAY</Text>
              </View>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Target size={14} color={colors.gold} strokeWidth={2.3} />
                <Text style={styles.goalTitle}>Today&apos;s listening goal</Text>
              </View>
              <Text style={styles.goalText}>
                {todayMin >= stats.goalMinutes
                  ? `Goal reached — ${todayMin} of ${stats.goalMinutes} min. Beautiful listening.`
                  : `${stats.goalMinutes - todayMin} min to go. Open a book and let the narrator handle it.`}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {GOALS.map((g) => (
                  <PressableScale key={g} onPress={() => { tap(); setGoal(g); }} scaleTo={0.92}>
                    <View style={[styles.goalChip, stats.goalMinutes === g && styles.goalChipOn]}>
                      <Text style={[styles.goalChipText, stats.goalMinutes === g && { color: '#24122B' }]}>{g}m</Text>
                    </View>
                  </PressableScale>
                ))}
              </View>
            </View>
          </Glass>
          <Text style={styles.goalNote}>
            {goalPct >= 1 ? 'Goal reached for today — choose a new goal anytime.' : "Listens count only while a narrator is reading. The goal resets at midnight."}
          </Text>
        </Reveal>

        {/* Weekly chart */}
        <Reveal delay={120} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle title="This week" caption="Minutes the narrator read to you" />
          <Glass radius={24} style={{ padding: 16, paddingTop: 20 }}>
            <WeekBars daily={stats.daily ?? {}} />
          </Glass>
        </Reveal>

        {/* Stat grid */}
        <Reveal delay={160} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle title="Your numbers" />
          <View style={styles.statGrid}>
            {[
              { icon: Clock, tint: '#FFB35C', value: `${totalMin}`, unit: 'min', label: 'Total listening' },
              { icon: BookOpen, tint: '#9A8CFF', value: `${stats.pagesTurned}`, unit: '', label: 'Pages turned' },
              { icon: Trophy, tint: '#FFD58F', value: `${finished}`, unit: finished === 1 ? 'book' : 'books', label: 'Finished cover to cover' },
              { icon: Flame, tint: '#FF8FB1', value: `${streak}`, unit: streak === 1 ? 'day' : 'days', label: 'Listening streak' },
            ].map((s, i) => {
              const Icon = s.icon;
              return (
                <Glass key={i} radius={20} style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: `${s.tint}22`, borderColor: `${s.tint}55` }]}>
                    <Icon size={16} color={s.tint} strokeWidth={2.3} />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                    <Text style={styles.statValue}>{s.value}</Text>
                    {s.unit ? <Text style={styles.statUnit}>{s.unit}</Text> : null}
                  </View>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </Glass>
              );
            })}
          </View>
        </Reveal>

        {/* Moods */}
        <Reveal delay={200} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle title="Moods you've felt" caption={`${stats.moods.length} of ${Object.keys(MOODS).length} atmospheres unlocked`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(MOODS) as MoodKey[]).map((k) => {
              const m = MOODS[k];
              const seen = stats.moods.includes(k);
              const Icon = MOOD_ICONS[k];
              return (
                <View key={k} style={[styles.moodChip, seen ? { borderColor: `${m.glow}AA`, backgroundColor: `${m.glow}1F` } : null]}>
                  <View style={[styles.moodDot, { backgroundColor: m.glow, opacity: seen ? 1 : 0.35 }]} />
                  <Icon size={13} color={seen ? m.glow : colors.faint} strokeWidth={2.2} />
                  <Text style={[styles.moodChipText, !seen && { color: colors.faint }]}>{m.label}</Text>
                  {seen ? <Check size={12} color={m.glow} strokeWidth={2.8} /> : null}
                </View>
              );
            })}
          </View>
        </Reveal>

        {/* Badges */}
        <Reveal delay={240} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle title="Story badges" caption={`${unlocked} of ${badges.length} earned`} />
          <View style={styles.badgeGrid}>
            {badges.map((b) => {
              const Icon = b.icon;
              return (
                <Glass key={b.key} radius={20} style={[styles.badgeCard, !b.done && { opacity: 0.62 }]}>
                  <View style={[styles.badgeIcon, b.done ? { backgroundColor: `${b.tint}26`, borderColor: `${b.tint}88` } : { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: colors.line }]}>
                    <Icon size={17} color={b.done ? b.tint : colors.faint} strokeWidth={2.2} />
                  </View>
                  <Text style={[styles.badgeTitle, !b.done && { color: colors.soft }]}>{b.title}</Text>
                  <Text style={styles.badgeHint}>{b.done ? 'Earned' : b.hint}</Text>
                </Glass>
              );
            })}
          </View>
        </Reveal>

        {/* Smart nudge */}
        <Reveal delay={280} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <Glass radius={24} sheen="#C9B8FF" style={styles.nudge}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <CalendarDays size={15} color={colors.lilac} strokeWidth={2.2} />
              <Text style={styles.nudgeTitle}>StoryFlow says</Text>
            </View>
            <Text style={styles.nudgeText}>
              {streak === 0
                ? 'Open any story for a minute tonight. Tap Listen and let the narrator carry you — you only have to hold the book.'
                : finished === 0
                  ? `You're on a ${streak}-day listening streak. The story waiting closest to its ending is “${BOOKS.find((b) => bookProgress(b.id).started && !bookProgress(b.id).finished)?.title ?? BOOKS[0].title}”.`
                  : `You've finished ${finished} ${finished === 1 ? 'story' : 'stories'} and felt ${stats.moods.length} moods. Try a book in a genre you haven't opened yet — or browse the online library from the menu.`}
            </Text>
            <PressableScale
              onPress={() => {
                tap();
                const next = BOOKS.find((b) => bookProgress(b.id).started && !bookProgress(b.id).finished) ?? BOOKS.find((b) => !bookProgress(b.id).started) ?? BOOKS[0];
                const p = bookProgress(next.id);
                onOpenBook(next.id, p.started && !p.finished ? { word: p.words } : 0);
              }}
              style={{ marginTop: 13, alignSelf: 'flex-start', borderRadius: 999 }}
            >
              <LinearGradient colors={['#FFD58F', '#FF9A62']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.nudgeBtn}>
                <Sparkles size={14} color="#24122B" strokeWidth={2.4} />
                <Text style={styles.nudgeBtnText}>Read my next chapter</Text>
              </LinearGradient>
            </PressableScale>
          </Glass>
        </Reveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 4, gap: 11 },
  eyebrow: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 2, color: colors.gold, marginBottom: 2 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.ink, letterSpacing: -0.5 },
  sub: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19.5, color: colors.soft, marginTop: 7, opacity: 0.86 },

  goalCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  goalValue: { fontFamily: fonts.display, fontSize: 34, color: colors.ink, lineHeight: 38 },
  goalUnit: { fontFamily: fonts.uiBold, fontSize: 8.5, letterSpacing: 1.4, color: colors.gold },
  goalTitle: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink },
  goalText: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 16.5, color: colors.muted },
  goalChip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(255,255,255,0.05)' },
  goalChipOn: { backgroundColor: '#FFD58F', borderColor: '#FFE7BE' },
  goalChipText: { fontFamily: fonts.uiBold, fontSize: 11.5, color: colors.soft },
  goalNote: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.faint, marginTop: 8, marginLeft: 4 },

  barValue: { fontFamily: fonts.uiBold, fontSize: 9.5, color: colors.muted, height: 13 },
  barTrack: { width: '100%', height: 70, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.05)', overflow: 'hidden', justifyContent: 'flex-end' },
  barLabel: { fontFamily: fonts.uiSemi, fontSize: 11, color: colors.muted },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: { width: '47%', flexGrow: 1, padding: 15 },
  statIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 10 },
  statValue: { fontFamily: fonts.display, fontSize: 26, color: colors.ink, lineHeight: 30 },
  statUnit: { fontFamily: fonts.uiBold, fontSize: 11, color: colors.gold, marginLeft: 2 },
  statLabel: { fontFamily: fonts.uiSemi, fontSize: 11, color: colors.muted, marginTop: 2 },

  moodChip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: colors.line },
  moodDot: { width: 6, height: 6, borderRadius: 6 },
  moodChipText: { fontFamily: fonts.uiSemi, fontSize: 12, color: colors.soft },

  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  badgeCard: { width: '47%', flexGrow: 1, padding: 14 },
  badgeIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 10 },
  badgeTitle: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.ink },
  badgeHint: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.muted, marginTop: 2 },

  nudge: { padding: 17 },
  nudgeTitle: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink },
  nudgeText: { fontFamily: fonts.uiMedium, fontSize: 12.5, lineHeight: 19, color: colors.soft },
  nudgeBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 999 },
  nudgeBtnText: { fontFamily: fonts.uiExtra, fontSize: 13, color: '#24122B' },
});

export default memo(InsightsScreen);

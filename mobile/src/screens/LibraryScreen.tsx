import React, { memo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen, Check, Clock, Flame, Globe, Headphones, Play, Plus, Sparkles } from 'lucide-react-native';
import type { OpenAt } from '../../App';
import { BOOKS, MOODS } from '../data/stories';
import { computeStreak, useApp } from '../state/AppState';
import { colors, fonts, glow } from '../theme';
import BookCover from '../components/BookCover';
import { Glass, PressableScale, ProgressRing, Reveal, SectionTitle } from '../components/ui';
import { AvatarButton, MenuButton } from './SideMenu';
import { tap } from '../utils/feedback';

function LibraryScreen({
  onOpenBook,
  onGoDiscover,
  onOpenMenu,
  onOpenOnline,
  onOpenProfile,
}: {
  onOpenBook: (id: string, at?: OpenAt) => void;
  onGoDiscover: () => void;
  onOpenMenu: () => void;
  onOpenOnline: () => void;
  onOpenProfile: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { stats, continueBook, continueWord, bookProgress, progress, online, bookOf, isPlus, freeOnlineLeft } = useApp();
  const continueP = continueBook ? bookProgress(continueBook.id) : null;
  const continueFinished = continueP?.finished ?? false;
  const streak = computeStreak(stats.days);
  const listenedMin = Math.round(stats.seconds / 60);
  const onlineList = Object.values(online);
  const startedCount = BOOKS.filter((b) => progress[b.id]).length + onlineList.filter((m) => progress[m.bookKey]).length;
  const finishedCount = BOOKS.filter((b) => progress[b.id]?.finished).length + onlineList.filter((m) => progress[m.bookKey]?.finished).length;
  const openContinued = () => {
    if (!continueBook) return;
    tap();
    onOpenBook(continueBook.id, { word: continueWord });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: 128 + insets.bottom }}>
        {/* Header */}
        <Reveal delay={0} style={styles.header}>
          <MenuButton onPress={onOpenMenu} />
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>MY LIBRARY</Text>
            <Text style={styles.title}>Your shelf</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PressableScale onPress={() => { tap(); onGoDiscover(); }} scaleTo={0.92} accessibilityLabel="Find a new story">
              <View style={styles.addBtn}>
                <Plus size={20} color="#24122B" strokeWidth={2.6} />
              </View>
            </PressableScale>
            <AvatarButton onPress={() => { tap(); onOpenProfile(); }} size={40} />
          </View>
        </Reveal>
        <Reveal delay={30} style={{ paddingHorizontal: 22, marginTop: 6 }}>
          <Text style={styles.sub}>Everything you&apos;ve opened, and exactly where the narrator will pick up.</Text>
        </Reveal>

        {/* Summary strip */}
        <Reveal delay={70} style={styles.strip}>
          {[
            { icon: Headphones, tint: '#FFB35C', value: `${listenedMin}`, unit: 'min', label: 'listened' },
            { icon: BookOpen, tint: '#9A8CFF', value: `${stats.pagesTurned}`, unit: '', label: 'pages turned' },
            { icon: Flame, tint: '#FF8FB1', value: `${streak}`, unit: 'day', label: 'streak' },
          ].map((s, i) => {
            const Icon = s.icon;
            return (
              <Glass key={i} radius={20} style={styles.stripCard}>
                <View style={[styles.stripIcon, { backgroundColor: `${s.tint}22`, borderColor: `${s.tint}55` }]}>
                  <Icon size={15} color={s.tint} strokeWidth={2.3} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Text style={styles.stripValue}>{s.value}</Text>
                  {s.unit ? <Text style={styles.stripUnit}>{s.unit}</Text> : null}
                </View>
                <Text style={styles.stripLabel}>{s.label}</Text>
              </Glass>
            );
          })}
        </Reveal>

        {/* Continue listening */}
        {continueBook && continueP?.started ? (
          <Reveal delay={120} style={{ paddingHorizontal: 22, marginTop: 24 }}>
            <SectionTitle title={continueFinished ? 'Your latest story' : 'Pick up where you stopped'} />
            <PressableScale onPress={openContinued} scaleTo={0.975}>
              <Glass radius={26} sheen={continueBook.cover.from} style={styles.continue}>
                <View style={[glow(continueBook.cover.via, 0.5), { position: 'relative' }]}>
                  <BookCover book={continueBook} width={74} radius={11} />
                  <View style={styles.bookmark}>
                    <Play size={11} color="#24122B" fill="#24122B" strokeWidth={2.6} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.continueEyebrow}>{continueFinished ? 'FINISHED — READ IT AGAIN' : 'THE NARRATOR IS WAITING'}</Text>
                  <Text style={styles.continueTitle} numberOfLines={2}>{continueBook.title}</Text>
                  <Text style={styles.continueMeta}>
                    {continueFinished
                      ? `${continueP.pages} pages · completed`
                      : `Page ${continueP.page + 1} of ${Math.max(1, continueP.pages)} · ${MOODS[continueP.mood ?? 'warm'].label}`}
                  </Text>
                  <View style={styles.track}>
                    <LinearGradient colors={['#FFD58F', '#FF6FA5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(7, (continueFinished ? 1 : continueP.fraction) * 100)}%` }]} />
                  </View>
                </View>
                <ProgressRing size={50} stroke={5} progress={continueFinished ? 1 : continueP.fraction} gradient={[continueBook.cover.from, continueBook.cover.via]}>
                  <Play size={16} color={colors.ink} fill={colors.ink} strokeWidth={2} />
                </ProgressRing>
              </Glass>
            </PressableScale>
          </Reveal>
        ) : null}

        {/* Online shelf */}
        <Reveal delay={150} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle
            title="Online shelf"
            caption={
              onlineList.length
                ? `${onlineList.length} ${onlineList.length === 1 ? 'classic' : 'classics'} from Project Gutenberg · ${isPlus ? 'Unlimited plan' : `${freeOnlineLeft} free slots left`}`
                : 'Classics from Project Gutenberg, read inside Narriva'
            }
          />
          {onlineList.length === 0 ? (
            <PressableScale onPress={() => { tap(); onOpenOnline(); }} scaleTo={0.98} accessibilityLabel="Browse the online library">
              <Glass radius={22} sheen="#7CECD0" style={styles.emptyOnline}>
                <View style={styles.emptyIcon}>
                  <Globe size={20} color="#0E2A26" strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.emptyTitle}>Browse the online library</Text>
                  <Text style={styles.emptyText}>Search thousands of public-domain classics and add them to your shelf.</Text>
                </View>
              </Glass>
            </PressableScale>
          ) : (
            <View style={{ gap: 12 }}>
              {onlineList.map((m) => {
                const b = bookOf(m.bookKey);
                if (!b) return null;
                const p = bookProgress(m.bookKey);
                const moodKey = p.mood ?? 'warm';
                return (
                  <PressableScale key={m.bookKey} onPress={() => { tap(); onOpenBook(m.bookKey, p.started && !p.finished ? { word: p.words } : 0); }} scaleTo={0.98}>
                    <Glass radius={22} style={styles.bookRow}>
                      <View style={glow(b.cover.via, 0.4)}>
                        <BookCover book={b} width={58} radius={9} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 }}>
                          <View style={[styles.genreTag, { backgroundColor: 'rgba(124,236,208,0.16)', borderColor: 'rgba(124,236,208,0.5)' }]}>
                            <Text style={[styles.genreTagText, { color: colors.mint }]}>ONLINE · {m.genreLabel.toUpperCase()}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                            <Clock size={10} color={colors.muted} strokeWidth={2.2} />
                            <Text style={styles.metaTiny}>{b.minutes} min</Text>
                          </View>
                        </View>
                        <Text style={styles.bookTitle} numberOfLines={2}>{b.title}</Text>
                        <Text style={styles.bookAuthor}>{b.author}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                          <View style={styles.track}>
                            <LinearGradient colors={[b.cover.from, b.cover.via]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(p.started ? 8 : 0, p.fraction * 100)}%` }]} />
                          </View>
                          <Text style={styles.bookStatus}>
                            {p.finished ? 'Finished' : p.started ? `Page ${p.page + 1} · ${MOODS[moodKey].label}` : 'Not opened yet'}
                          </Text>
                        </View>
                      </View>
                      <View style={[styles.playBtn, p.finished && { backgroundColor: 'rgba(124,236,208,0.18)', borderColor: 'rgba(124,236,208,0.55)' }]}>
                        {p.finished ? <Check size={17} color={colors.mint} strokeWidth={2.6} /> : p.started ? <Play size={16} color="#24122B" fill="#24122B" strokeWidth={2.2} /> : <Headphones size={16} color={colors.ink} strokeWidth={2.2} />}
                      </View>
                    </Glass>
                  </PressableScale>
                );
              })}
              <PressableScale onPress={() => { tap(); onOpenOnline(); }} scaleTo={0.97} accessibilityLabel="Find more online books">
                <View style={styles.moreOnline}>
                  <Globe size={15} color={colors.mint} strokeWidth={2.3} />
                  <Text style={styles.moreOnlineText}>Find more books online</Text>
                </View>
              </PressableScale>
            </View>
          )}
        </Reveal>

        {/* Books */}
        <Reveal delay={190} style={{ paddingHorizontal: 22, marginTop: 26 }}>
          <SectionTitle title="Written for Narriva" caption={`${BOOKS.length} stories · ${startedCount} started · ${finishedCount} finished`} />
          <View style={{ gap: 12 }}>
            {BOOKS.map((b) => {
              const p = bookProgress(b.id);
              const moodKey = p.mood ?? 'warm';
              return (
                <PressableScale key={b.id} onPress={() => { tap(); onOpenBook(b.id, p.started && !p.finished ? { word: p.words } : 0); }} scaleTo={0.98}>
                  <Glass radius={22} style={styles.bookRow}>
                    <View style={glow(b.cover.via, 0.4)}>
                      <BookCover book={b} width={58} radius={9} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 }}>
                        <View style={[styles.genreTag, { backgroundColor: `${b.cover.via}33`, borderColor: `${b.cover.via}77` }]}>
                          <Text style={[styles.genreTagText, { color: b.cover.from }]}>{b.genre.toUpperCase()}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Clock size={10} color={colors.muted} strokeWidth={2.2} />
                          <Text style={styles.metaTiny}>{b.minutes} min</Text>
                        </View>
                      </View>
                      <Text style={styles.bookTitle} numberOfLines={2}>{b.title}</Text>
                      <Text style={styles.bookAuthor}>{b.author}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                        <View style={styles.track}>
                          <LinearGradient colors={[b.cover.from, b.cover.via]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(p.started ? 8 : 0, p.fraction * 100)}%` }]} />
                        </View>
                        <Text style={styles.bookStatus}>
                          {p.finished ? 'Finished' : p.started ? `Page ${p.page + 1} · ${MOODS[moodKey].label}` : 'Not opened yet'}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.playBtn, p.finished && { backgroundColor: 'rgba(124,236,208,0.18)', borderColor: 'rgba(124,236,208,0.55)' }]}>
                      {p.finished ? <Check size={17} color={colors.mint} strokeWidth={2.6} /> : p.started ? <Play size={16} color="#24122B" fill="#24122B" strokeWidth={2.2} /> : <Headphones size={16} color={colors.ink} strokeWidth={2.2} />}
                    </View>
                  </Glass>
                </PressableScale>
              );
            })}
          </View>
        </Reveal>

        {/* Tip */}
        <Reveal delay={220} style={{ paddingHorizontal: 22, marginTop: 24 }}>
          <Glass radius={22} style={styles.tip}>
            <Sparkles size={16} color={colors.gold} strokeWidth={2.2} />
            <Text style={styles.tipText}>
              <Text style={{ fontFamily: fonts.uiBold, color: colors.ink }}>Narriva remembers. </Text>
              Close any book at any moment — when you return, the narrator recaps the scene and carries on from the same page. Progress is saved on this device.
            </Text>
          </Glass>
        </Reveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 6, gap: 11 },
  eyebrow: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 2, color: colors.gold, marginBottom: 2 },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, color: colors.ink, letterSpacing: -0.5 },
  sub: { fontFamily: fonts.uiMedium, fontSize: 13, lineHeight: 19.5, color: colors.soft, opacity: 0.86, maxWidth: 320 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFD58F', alignItems: 'center', justifyContent: 'center' },

  strip: { flexDirection: 'row', gap: 10, paddingHorizontal: 22, marginTop: 18 },
  stripCard: { flex: 1, padding: 13, borderRadius: 20 },
  stripIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 9 },
  stripValue: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  stripUnit: { fontFamily: fonts.uiBold, fontSize: 10.5, color: colors.gold, letterSpacing: 0.4, marginLeft: 2 },
  stripLabel: { fontFamily: fonts.uiSemi, fontSize: 10.5, color: colors.muted, marginTop: 2 },

  continue: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingRight: 16 },
  bookmark: { position: 'absolute', right: -5, bottom: -5, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFD58F', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#1A1333' },
  continueEyebrow: { fontFamily: fonts.uiBold, fontSize: 9, letterSpacing: 1.5, color: colors.gold },
  continueTitle: { fontFamily: fonts.display, fontSize: 19, lineHeight: 23, color: colors.ink, marginTop: 3 },
  continueMeta: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.muted, marginTop: 3, marginBottom: 9 },
  track: { height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden', flex: 1 },
  fill: { height: '100%', borderRadius: 4 },

  emptyOnline: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  emptyIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#8FF0C4' },
  emptyTitle: { fontFamily: fonts.uiBold, fontSize: 13.5, color: colors.ink, marginBottom: 2 },
  emptyText: { fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 16, color: colors.muted },
  moreOnline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 999, backgroundColor: 'rgba(124,236,208,0.08)', borderWidth: 1, borderColor: 'rgba(124,236,208,0.32)' },
  moreOnlineText: { fontFamily: fonts.uiBold, fontSize: 13, color: colors.mint },

  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 12, paddingRight: 14 },
  genreTag: { paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, borderWidth: 1 },
  genreTagText: { fontFamily: fonts.uiExtra, fontSize: 8, letterSpacing: 1.2 },
  metaTiny: { fontFamily: fonts.uiSemi, fontSize: 10.5, color: colors.muted },
  bookTitle: { fontFamily: fonts.displaySemi, fontSize: 16.5, lineHeight: 20, color: colors.ink },
  bookAuthor: { fontFamily: fonts.uiMedium, fontSize: 11.5, color: colors.muted, marginTop: 2 },
  bookStatus: { fontFamily: fonts.uiSemi, fontSize: 10, color: colors.muted, width: 108 },
  playBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFD58F', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)' },

  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 15 },
  tipText: { flex: 1, fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 18, color: colors.soft },
});

export default memo(LibraryScreen);

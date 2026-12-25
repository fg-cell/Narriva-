import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronLeft, Sparkles, UserRound } from 'lucide-react-native';
import { useApp } from '../state/AppState';
import { colors, fonts } from '../theme';
import { Glass, GradientButton, IconButton, PressableScale, Reveal } from '../components/ui';
import { select, success, tap } from '../utils/feedback';

/* ====================================================================== */
/*  Reading profile — created and stored on this device                     */
/* ====================================================================== */

const AVATARS: { emoji: string; tint: string }[] = [
  { emoji: '🦉', tint: '#FFC97A' },
  { emoji: '🌙', tint: '#B9C0FF' },
  { emoji: '🦊', tint: '#FFA27C' },
  { emoji: '🌿', tint: '#9AF5BC' },
  { emoji: '📚', tint: '#F2C879' },
  { emoji: '✨', tint: '#C9B8FF' },
  { emoji: '🔥', tint: '#FF8A5B' },
  { emoji: '🌊', tint: '#7CD6E8' },
  { emoji: '☕', tint: '#E8C4A0' },
  { emoji: '🕯️', tint: '#FFD9A0' },
  { emoji: '🧭', tint: '#8FF0C4' },
  { emoji: '🪶', tint: '#F3A6C8' },
];

const GENRES = ['Fantasy', 'Mystery', 'Romance', 'Adventure', 'Sci-Fi', 'Classics', 'Poetry', 'Philosophy'];

export default function ProfileScreen({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { profile, saveProfile, plusLabel, stats, bookProgress } = useApp();

  const [name, setName] = useState(profile?.name ?? '');
  const [avatar, setAvatar] = useState(profile ? profile.avatar : AVATARS[0].emoji);
  const [tint, setTint] = useState(profile ? profile.tint : AVATARS[0].tint);
  const [genre, setGenre] = useState(profile?.genre ?? 'Fantasy');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const valid = cleanName.length >= 2;

  const reading = useMemo(() => {
    const started = ['lantern', 'midnight', 'letters', 'cartographer'].filter((id) => bookProgress(id).started).length;
    return { minutes: Math.round(stats.seconds / 60), started, finished: stats.chaptersFinished };
  }, [bookProgress, stats]);

  const pickAvatar = (a: { emoji: string; tint: string }) => {
    select();
    setAvatar(a.emoji);
    setTint(a.tint);
    setSaved(false);
  };

  const save = () => {
    if (!valid) {
      setError('Give your narrator a name to call you — at least 2 characters.');
      return;
    }
    setError(null);
    saveProfile({ name: cleanName, genre, avatar, tint });
    success();
    setSaved(true);
  };

  const joined = profile ? new Date(profile.joinedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={['#190F2E', '#0B0719', '#04030A']} style={StyleSheet.absoluteFill} />
      <View style={styles.topGlow} pointerEvents="none" />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <IconButton icon={<ChevronLeft size={20} color={colors.ink} strokeWidth={2.4} />} onPress={onClose} size={40} accessibilityLabel="Close profile" />
        <View style={{ flex: 1, paddingHorizontal: 10 }}>
          <Text style={styles.title}>{profile ? 'Your reading profile' : 'Create your profile'}</Text>
          <Text style={styles.subtitle}>Stored on this device only — no account needed</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: 36 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        {/* Live preview card */}
        <Reveal>
          <Glass radius={26} sheen={tint} style={styles.preview} intensity={40}>
            <View style={styles.previewGlow}>
              <LinearGradient colors={[`${tint}55`, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            </View>
            <View style={[styles.previewAvatar, { backgroundColor: `${tint}26`, borderColor: `${tint}AA` }]}>
              <Text style={{ fontSize: 42 }}>{avatar}</Text>
            </View>
            <Text style={styles.previewName} numberOfLines={1}>
              {cleanName || 'Your name here'}
            </Text>
            <View style={[styles.previewTag, { backgroundColor: `${tint}22`, borderColor: `${tint}66` }]}>
              <Sparkles size={11} color={tint} strokeWidth={2.3} />
              <Text style={[styles.previewTagText, { color: tint }]}>{genre} reader</Text>
            </View>
            <View style={styles.previewStats}>
              <Text style={styles.previewStat}>{reading.minutes} min listened</Text>
              <View style={styles.previewDot} />
              <Text style={styles.previewStat}>{reading.finished} {reading.finished === 1 ? 'book' : 'books'} finished</Text>
              <View style={styles.previewDot} />
              <Text style={styles.previewStat}>{plusLabel}</Text>
            </View>
          </Glass>
        </Reveal>

        {/* Name */}
        <Text style={styles.label}>WHAT SHOULD THE NARRATOR CALL YOU?</Text>
        <View style={styles.inputBox}>
          <UserRound size={17} color={colors.muted} strokeWidth={2.2} />
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              setSaved(false);
              if (error) setError(null);
            }}
            placeholder="e.g. Sam"
            placeholderTextColor={colors.faint}
            style={styles.input}
            maxLength={24}
            returnKeyType="done"
            autoCapitalize="words"
            accessibilityLabel="Your name"
          />
          <Text style={styles.counter}>{name.trim().length}/24</Text>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Avatar */}
        <Text style={styles.label}>PICK YOUR AVATAR</Text>
        <View style={styles.avatarGrid}>
          {AVATARS.map((a) => {
            const on = a.emoji === avatar;
            return (
              <PressableScale
                key={a.emoji}
                onPress={() => pickAvatar(a)}
                scaleTo={0.9}
                style={[styles.avatarCell, { backgroundColor: on ? `${a.tint}2E` : 'rgba(255,255,255,0.055)', borderColor: on ? a.tint : colors.line }]}
                accessibilityLabel={`Avatar ${a.emoji}`}
              >
                <Text style={{ fontSize: 24 }}>{a.emoji}</Text>
                {on ? (
                  <View style={[styles.avatarCheck, { backgroundColor: a.tint }]}>
                    <Check size={10} color="#1D1733" strokeWidth={3} />
                  </View>
                ) : null}
              </PressableScale>
            );
          })}
        </View>

        {/* Favourite genre */}
        <Text style={styles.label}>FAVOURITE KIND OF STORY</Text>
        <View style={styles.genreWrap}>
          {GENRES.map((g) => {
            const on = g === genre;
            return (
              <PressableScale
                key={g}
                onPress={() => {
                  select();
                  setGenre(g);
                  setSaved(false);
                }}
                scaleTo={0.94}
                accessibilityLabel={`Genre ${g}`}
              >
                <View style={[styles.genreChip, on && { backgroundColor: `${tint}2E`, borderColor: `${tint}BB` }]}>
                  <Text style={[styles.genreChipText, on && { color: colors.ink }]}>{g}</Text>
                </View>
              </PressableScale>
            );
          })}
        </View>

        {/* Save */}
        <View style={{ marginTop: 22, gap: 10 }}>
          <GradientButton label={profile ? 'Save changes' : 'Create profile'} icon={<Check size={16} color="#24122B" strokeWidth={2.8} />} onPress={save} />
          {saved ? (
            <View style={styles.savedRow}>
              <Check size={14} color={colors.mint} strokeWidth={2.8} />
              <Text style={styles.savedText}>Profile saved on this device.</Text>
              <PressableScale onPress={() => { tap(); onClose(); }}>
                <Text style={styles.savedLink}>Done</Text>
              </PressableScale>
            </View>
          ) : (
            <Text style={styles.footNote}>
              {joined ? `Reading with Narriva since ${joined}. ` : ''}Your profile only lives in this app on this device — nothing is uploaded anywhere.
            </Text>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  topGlow: { position: 'absolute', top: -120, left: -80, width: 300, height: 300, borderRadius: 220, backgroundColor: '#6F5BFF', opacity: 0.24 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 10 },
  title: { fontFamily: fonts.display, fontSize: 23, color: '#FFF9F0' },
  subtitle: { fontFamily: fonts.uiSemi, fontSize: 11.5, color: colors.muted, marginTop: 1 },

  body: { paddingHorizontal: 18, paddingTop: 8 },
  preview: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 18, borderRadius: 26, marginBottom: 20, overflow: 'hidden' },
  previewGlow: { position: 'absolute', top: -60, left: -40, right: -40, height: 200, transform: [{ rotate: '-8deg' }] },
  previewAvatar: { width: 88, height: 88, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, marginBottom: 12 },
  previewName: { fontFamily: fonts.display, fontSize: 27, color: '#FFF9F0', letterSpacing: 0.1, textAlign: 'center' },
  previewTag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, marginTop: 8 },
  previewTagText: { fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 0.3 },
  previewStats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 7, marginTop: 14 },
  previewStat: { fontFamily: fonts.uiSemi, fontSize: 11, color: colors.muted },
  previewDot: { width: 3, height: 3, borderRadius: 3, backgroundColor: colors.faint },

  label: { fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.6, color: colors.gold, marginBottom: 9, marginTop: 4, marginLeft: 2 },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 9, height: 50, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.line },
  input: { flex: 1, fontFamily: fonts.uiSemi, fontSize: 15, color: colors.ink, paddingVertical: 0 },
  counter: { fontFamily: fonts.uiMedium, fontSize: 10.5, color: colors.faint },
  error: { fontFamily: fonts.uiMedium, fontSize: 12, color: colors.rose, marginTop: 7, marginLeft: 4 },

  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 18 },
  avatarCell: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  avatarCheck: { position: 'absolute', right: -4, top: -4, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#0B0719' },

  genreWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genreChip: { paddingVertical: 9, paddingHorizontal: 15, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.055)', borderWidth: 1, borderColor: colors.line },
  genreChipText: { fontFamily: fonts.uiSemi, fontSize: 12.5, color: colors.soft },

  savedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 4 },
  savedText: { fontFamily: fonts.uiSemi, fontSize: 12, color: colors.mint },
  savedLink: { fontFamily: fonts.uiBold, fontSize: 12.5, color: colors.gold, marginLeft: 6 },
  footNote: { fontFamily: fonts.uiMedium, fontSize: 11, lineHeight: 16, color: colors.faint, textAlign: 'center', paddingHorizontal: 10 },
});

import * as Speech from 'expo-speech';
import type { NarratorStyle } from '../state/AppState';

type RawVoice = { identifier: string; name: string; language?: string; quality?: string };

/**
 * Picking a good narrator voice on the device.
 *
 * Phones ship with a lot of voices: a handful of natural-sounding "enhanced / premium / neural"
 * ones, a few decent standard ones, and a pile of novelty voices (bells, bubbles, bad news…).
 * Narriva ranks the English voices, never offers the novelty ones, and lets the reader choose.
 */

export type VoiceOption = {
  /** Identifier accepted by Speech.speak({ voice }). */
  id: string;
  /** Friendly label for the picker. */
  name: string;
  rawName: string;
  lang: string;
  quality: 'premium' | 'enhanced' | 'standard';
  local: boolean;
  score: number;
};

/** Novelty / low-quality engines are never offered. */
const AVOID = [
  'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'deranged', 'good news',
  'hysterical', 'jester', 'pipe organ', 'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox',
  'rocko', 'shelley', 'sandy', 'flo', 'eddy', 'reed', 'grandma', 'grandpa', 'junior', 'ralph',
  'kathy', 'fred', 'espeak', 'compact', 'eloquence', 'organ', 'bob', 'alice',
];

const NAMED: [string, number][] = [
  ['samantha', 4], ['aria', 4], ['jenny', 4], ['ava', 4], ['serena', 3], ['karen', 3], ['daniel', 3],
  ['alex', 3], ['sonia', 3], ['libby', 3], ['moira', 3], ['joanna', 3], ['ivy', 3], ['guy', 3],
  ['tessa', 2], ['ryan', 2], ['brian', 2], ['emma', 2], ['oliver', 2], ['arthur', 2], ['allison', 2],
  ['kate', 2], ['stephanie', 2], ['matthew', 2], ['kendra', 2], ['kimberly', 2], ['salli', 2],
  ['tom', 2], ['zoe', 2], ['george', 2], ['mark', 2], ['victoria', 2], ['nicky', 2], ['aaron', 2],
  ['sara', 2], ['nora', 2], ['lisa', 2],
];

const STYLE_HINTS: Record<NarratorStyle, string[]> = {
  Storyteller: ['samantha', 'serena', 'karen', 'aria', 'jenny', 'sonia', 'libby', 'emma', 'allison', 'ava', 'joanna', 'ivy', 'google us english', 'natural'],
  Dramatic: ['daniel', 'guy', 'ryan', 'george', 'oliver', 'arthur', 'brian', 'alex', 'matthew', 'google uk english male', 'natural'],
  Calm: ['moira', 'tessa', 'sonia', 'libby', 'serena', 'samantha', 'karen', 'ivy', 'kendra', 'salli', 'joanna', 'natural'],
};

function langLabel(lang: string): string {
  const [a, b] = lang.replace('_', '-').split('-');
  const region = (b ?? '').toUpperCase();
  const names: Record<string, string> = { 'en-US': 'English (US)', 'en-GB': 'English (UK)', 'en-AU': 'English (Australia)', 'en-IE': 'English (Ireland)', 'en-CA': 'English (Canada)', 'en-IN': 'English (India)', 'en-ZA': 'English (South Africa)', 'en-NZ': 'English (New Zealand)' };
  return names[lang] ?? (a === 'en' ? `English${region ? ` (${region})` : ''}` : lang);
}

function qualityOf(raw: string, reported?: string): VoiceOption['quality'] {
  const low = raw.toLowerCase();
  if (/premium|neural|natural|studio|wavenet/.test(low)) return 'premium';
  if (/enhanced/.test(low) || reported === 'Enhanced') return 'enhanced';
  // A network voice on Android is normally the higher-quality Google engine voice.
  if (/network/.test(low)) return 'enhanced';
  return 'standard';
}

function friendlyName(raw: string, lang: string, quality: VoiceOption['quality']): string {
  let n = raw.trim();
  // Android engine voices look like "en-us-x-sfg#female_1-local" / "en-us-x-tpd-network".
  if (/#|^[a-z]{2}[-_][a-z]{2}[-_]x[-_]/i.test(n)) {
    const low = n.toLowerCase();
    const gender = low.includes('#female') ? 'female' : low.includes('#male') ? 'male' : '';
    const kind = /network/.test(low) ? 'online' : 'on-device';
    const label = `${langLabel(lang.replace('_', '-'))}${gender ? ` · ${gender}` : ''} · ${kind}`;
    return label;
  }
  n = n
    .replace(/^Microsoft\s+/i, '')
    .replace(/\s*\(Natural\)/i, ' Natural')
    .replace(/\s+Online\b/i, '')
    .replace(/\s*-\s*English.*$/i, '')
    .replace(/\s*\(United States\)/i, '')
    .replace(/\s*\(Enhanced\)/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Web "Google UK English Female" reads better as "Google UK English Female" already; just tag quality.
  if (quality === 'premium') return `${n} · Natural`;
  if (quality === 'enhanced') return `${n} · Enhanced`;
  return n;
}

function scoreVoice(raw: string, lang: string, quality: VoiceOption['quality'], local: boolean, style: NarratorStyle): number {
  const low = raw.toLowerCase();
  let s = 0;
  if (quality === 'premium') s += 7;
  else if (quality === 'enhanced') s += 6;
  if (/google/.test(low)) s += 4;
  if (/siri/.test(low)) s += 4;
  if (/network/.test(low) && /google|speech/i.test(low)) s += 2;
  for (const [name, pts] of NAMED) if (low.includes(name)) { s += pts; break; }
  const l = lang.toLowerCase().replace('_', '-');
  if (l === 'en-us' || l === 'en-gb') s += 2;
  else if (/^en-(au|ie|ca|nz|za|in|sg)$/.test(l)) s += 1;
  if (local) s += 1;
  // In-browser voices are all network voices; nothing extra to add.
  if (STYLE_HINTS[style].some((h) => low.includes(h))) s += 3;
  return s;
}

/** English voices only, junk removed, best first. Duplicate labels are collapsed. */
export function rankVoices(list: RawVoice[], style: NarratorStyle = 'Storyteller'): VoiceOption[] {
  const out: VoiceOption[] = [];
  for (const v of list ?? []) {
    const lang = (v.language ?? '').replace('_', '-');
    if (!/^en(-|$)/i.test(lang)) continue;
    const raw = `${v.name ?? ''} ${v.identifier ?? ''}`;
    const low = raw.toLowerCase();
    if (AVOID.some((a) => low.includes(a))) continue;
    const quality = qualityOf(raw, v.quality);
    // "Local" voices: Android marks them with "-local" or a non-network name; iOS lives on device unless marked "online".
    const local = /-local\b/.test(v.identifier ?? '') || /-network\b/.test(v.identifier ?? '') ? /-local\b/.test(v.identifier ?? '') : !/online|network/i.test(raw);
    out.push({
      id: v.identifier,
      name: friendlyName(v.name ?? v.identifier, lang, quality),
      rawName: v.name ?? v.identifier,
      lang: lang.slice(0, 5),
      quality,
      local,
      score: scoreVoice(raw, lang, quality, local, style),
    });
  }
  out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const seen = new Set<string>();
  return out.filter((v) => {
    const k = v.name.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Choose the voice to narrate with: the reader's pick, or the best match for the style. */
export function pickVoice(voices: VoiceOption[], style: NarratorStyle, preferredId?: string | null): VoiceOption | null {
  if (!voices.length) return null;
  if (preferredId) {
    const found = voices.find((v) => v.id === preferredId);
    if (found) return found;
  }
  const hinted = voices.filter((v) => STYLE_HINTS[style].some((h) => v.id.toLowerCase().includes(h) || v.rawName.toLowerCase().includes(h)));
  const pool = hinted.length ? hinted : voices;
  return [...pool].sort((a, b) => b.score - a.score)[0] ?? voices[0];
}

/** Pitch and pace multipliers per narrator style. */
export function voiceCues(style: NarratorStyle, pace: number): { pitch: number; rate: number } {
  const styleRate = style === 'Dramatic' ? 1.02 : style === 'Calm' ? 0.88 : 0.96;
  const pitch = style === 'Dramatic' ? 0.86 : style === 'Calm' ? 1.02 : 0.96;
  return { pitch, rate: Math.max(0.1, Math.min(2, pace * styleRate)) };
}

let rawCache: RawVoice[] | null = null;
let pending: Promise<RawVoice[]> | null = null;

async function fetchRaw(force = false): Promise<RawVoice[]> {
  if (rawCache && !force) return rawCache;
  if (pending && !force) return pending;
  pending = (async () => {
    try {
      const raw = await Promise.race([
        Speech.getAvailableVoicesAsync(),
        new Promise<RawVoice[]>((resolve) => setTimeout(() => resolve([]), 3500)),
      ]);
      const list = (raw ?? []) as unknown as RawVoice[];
      if (list.length) rawCache = list;
      return list;
    } catch {
      return rawCache ?? [];
    } finally {
      pending = null;
    }
  })();
  return pending;
}

/** Voices installed on this device, ranked for the given narrator style. Never throws. */
export async function loadVoices(style: NarratorStyle = 'Storyteller', force = false): Promise<VoiceOption[]> {
  const raw = await fetchRaw(force);
  return rankVoices(raw, style);
}

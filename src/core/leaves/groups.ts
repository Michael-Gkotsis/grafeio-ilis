// Leave kinds that share one limit of days (ΚΥΑ 2016).
//
// Purpose: `LEAVE_GROUPS` (the constant table) and `groupOf` (the shared limit of a key in this unit).
// Does NOT: count days or judge a leave (check.ts).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: Αγροτική, Φοιτητική and Θεομηνίας have 20 days together; Αιμοδοσίας and Ορκωμοσίας are inside the days of the Τιμητική.
// @decision Michael 23/12 (ΦΕΚ proposal 9).
// Covering test: test/leave-ready-kinds.test.ts.
import type { Settings } from '../model/settings';
import { HON_KEY, kindKey, ownKindKey, ruleOf } from './rules';
import type { LeaveSet } from './sets';

/** Days of Αγροτική, Φοιτητική and Θεομηνίας together (ΚΥΑ 2016, άρθρα 32-34). */
export const RARE_MAX = 20;

/** One shared limit: its keys and the words of the warning. */
export const LEAVE_GROUPS = [
  {
    id: 'rare',
    keys: [kindKey('Αγροτική'), kindKey('Φοιτητική'), kindKey('Θεομηνίας')],
    words: 'αγροτική, φοιτητική και θεομηνίας',
  },
  // the limit is «Το πολύ» of the Τιμητική (άρθρο 30): the first key
  {
    id: 'hon',
    keys: [HON_KEY, kindKey('Αιμοδοσίας'), kindKey('Ορκωμοσίας')],
    words: 'τιμητική, αιμοδοσίας και ορκωμοσίας',
  },
] as const;

/** The days of the shared limit of the three «rare» kinds in this unit; null = no limit. */
export const rareMax = (s: Pick<Settings, 'leaveCommon'>): number | null => {
  const v = s.leaveCommon?.rare;
  return v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0) ? v : RARE_MAX;
};

/** The shared limit of a key: its member keys, the most days and the words; null = none (also for ΕΠΟΠ and ΟΒΑ). */
export function groupOf(
  s: Pick<Settings, 'lists' | 'leaveRules' | 'leaveSets' | 'leaveCommon' | 'border'>,
  key: string,
  set: LeaveSet,
): { keys: string[]; words: string; max: number } | null {
  const g = set === 'con' ? LEAVE_GROUPS.find((x) => (x.keys as readonly string[]).includes(key)) : undefined;
  if (!g || ownKindKey(s, key)) return null;
  const max = g.id === 'rare' ? rareMax(s) : ruleOf(s, HON_KEY).max;
  return max === null ? null : { keys: g.keys.filter((k) => !ownKindKey(s, k)), words: g.words, max };
}

// The split «Οργανική / ΕΣΣΟ / Όλοι» of a unit that «Λειτουργεί και ως Κέντρο» (PD.2b, Michael 15/12, mockup A27).
//
// Purpose: say who is organic and who is a guest (`splitOf`), keep one value of the switch (`splitVal`), judge a person
//   against it (`inSplit`), count the groups (`splitCounts`) and word the lines of the screens (`splitLine`,
//   `splitButtons`, `splitNote`, `seriesMark`).
// Does NOT: read the route, draw, or change any person or paper: the screens cut only the rows they DRAW.
// Owner layer: core/esso (pure: no fs, no Electron, no React).
// Why: Δύναμη, Στρατιώτες, Εξοδούχοι and the «Ημερολόγιο μήνα» must agree on the two groups; `splitOf` returns null
//   when the unit has no guest soldier, so a unit without guests pays nothing and its screens do not change.
// Covering test: test/pd2b-split.test.ts.
import { dm } from '../lib/dates';
import type { GuestEsso } from '../model/documents';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { essoPersonTxt } from './esso';
import { guestOf, guestWord, guestsOn } from './guests';
import { HK_SOLDIERS_ROW } from '../people/hkRows';

/** The value of the switch: organic only, guests only, everybody (the default, as the screens always were). */
export type SplitVal = 'o' | 'e' | 'all';

/** The route param value → the switch value; a missing or wrong value is «Όλοι». */
export const splitVal = (param: unknown): SplitVal => (param === 'o' || param === 'e' ? param : 'all');

/** The two groups of a unit with guests. */
export interface Split {
  /** The ids of the guest soldiers in strength. */
  guests: Set<number>;
  /** Guest id → his series entry. */
  of: Map<number, GuestEsso>;
  /** The series that have at least one man in strength, in the order of the settings. */
  series: GuestEsso[];
}

/**
 * The split of the state; null when the unit has no active guest soldier (mode, switch, no series, or nobody), so the
 * caller draws nothing extra. One pass over `people`.
 */
export function splitOf(s: Pick<AppState, 'settings' | 'people'>): Split | null {
  const on = guestsOn(s.settings);
  if (!on) return null;
  const of = new Map<number, GuestEsso>();
  for (const p of s.people) {
    const g = guestOf(s.settings, p);
    // the entry of `on` itself (not the copy `guestOf` read), so `series.indexOf` finds it
    const own = g && on.find((x) => x.y === g.y && x.s === g.s);
    if (own) of.set(p.id, own);
  }
  if (!of.size) return null;
  const used = new Set(of.values());
  return { guests: new Set(of.keys()), of, series: on.filter((g) => used.has(g)) };
}

/** A fast test: does the person belong to the group the switch shows? `null` split = everybody. */
export function inSplit(split: Split | null, val: SplitVal): (p: Pick<Person, 'id'>) => boolean {
  if (!split || val === 'all') return () => true;
  return val === 'e' ? (p) => split.guests.has(p.id) : (p) => !split.guests.has(p.id);
}

/** The numbers behind the line: organic men, guest men, and the men of each series (same order as `split.series`). */
export interface SplitCounts {
  organic: number;
  guests: number;
  bySeries: number[];
}

/** Counts the people in strength (`active`) of each group. */
export function splitCounts(split: Split, people: Pick<Person, 'id' | 'active'>[]): SplitCounts {
  const bySeries = split.series.map(() => 0);
  let organic = 0;
  for (const p of people) {
    if (!p.active) continue;
    const g = split.of.get(p.id);
    if (!g) organic++;
    else bySeries[split.series.indexOf(g)]++;
  }
  return { organic, guests: bySeries.reduce((a, b) => a + b, 0), bySeries };
}

/** The word of the guests in the switch and the notes: «ΕΣΣΟ 2026 Δ΄» for one series, «ΕΣΣΟ» for two. */
export const guestsWord = (split: Split): string => (split.series.length === 1 ? guestWord(split.series[0]) : 'ΕΣΣΟ');

/** The three buttons of the switch: value and Greek label. */
export function splitButtons(split: Split): [SplitVal, string][] {
  return [
    ['o', 'Οργανική'],
    ['e', guestsWord(split)],
    ['all', 'Όλοι'],
  ];
}

/** The small mark of a guest row when two series are hosted: «2026 Δ΄»; '' for an organic man or with one series. */
export function seriesMark(split: Split | null, id: number): string {
  if (!split || split.series.length < 2) return '';
  const g = split.of.get(id);
  return g ? essoPersonTxt(g) : '';
}

/** The line under the head of Δύναμη: «Οργανική 96 · ΕΣΣΟ 2026 Δ΄ 64 · ως 05/02». */
export function splitLine(split: Split, c: SplitCounts): string {
  const parts = split.series.map((g, i) => {
    const end = g.to && split.series.length === 1 ? ' · ως ' + dm(g.to) : '';
    return guestWord(g) + ' ' + c.bySeries[i] + end;
  });
  return ['Οργανική ' + c.organic, ...parts].join(' · ');
}

/** The second line of a counter: «96 οργανική · 64 ΕΣΣΟ». */
export const splitSub = (organic: number, guests: number): string => organic + ' οργανική · ' + guests + ' ΕΣΣΟ';

/** The note of Εξοδούχοι when a group is shown: the paper still has everybody. '' for «Όλοι». */
export function splitNote(val: SplitVal): string {
  if (val === 'o') return 'Δείχνει μόνο την οργανική· το χαρτί έχει όλους.';
  if (val === 'e') return 'Δείχνει μόνο την ΕΣΣΟ· το χαρτί έχει όλους.';
  return '';
}

/** The label of the ΗΚΑΙ row of a hosted series: «Στρατιώτες ΕΣΣΟ 2026 Δ΄» (PD.2c1; here so `hkaiCounts` needs no cycle). */
export const guestRowName = (g: Pick<GuestEsso, 's' | 'y'>): string => HK_SOLDIERS_ROW + ' ' + guestWord(g);

const GUEST_KEY = /^esso:(\d+)\|(.+)$/;

/**
 * The pseudo ΗΚΑΙ row key of a hosted series, stored in `RowRule.keys` of a unit's map (PF.3, Michael 17/12): `esso:2027|Α`.
 * An older version never matches it, so it writes 0 there and keeps the guests inside «Στρατιώτες» (its totals stay right).
 */
export const guestRowKey = (g: Pick<GuestEsso, 's' | 'y'>): string => 'esso:' + g.y + '|' + g.s;

/** The series of a key made by `guestRowKey`; null for any other text (a normal ΗΚΑΙ row key). */
export function readGuestKey(key: string): Pick<GuestEsso, 's' | 'y'> | null {
  const m = GUEST_KEY.exec(key);
  return m ? { y: Number(m[1]), s: m[2] as GuestEsso['s'] } : null;
}

/** The name of a row key on a screen: the label of a guest row, else null (the caller reads the normal row name). */
export const guestKeyLabel = (key: string): string | null => {
  const g = readGuestKey(key);
  return g ? guestRowName(g) : null;
};

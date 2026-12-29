// The shapes of the ΗΚΑΙ count: a row, a person in it, and the classification of a day.
//
// Purpose: the types `HkaiRow`, `HkWho`, `HkClass` (re-exported by hkaiCount.ts).
// Does NOT: count anybody.
// Owner layer: core/duty (types only).
// Why: hkaiCount.ts and hkaiJoined.ts both use them, and the two must not import each other.
// Covering test: test/levels-joined-state.test.ts.
import type { Cadre } from '../model/cadreRecord';
import type { Person } from '../model/person';

/** One ΗΚΑΙ row: `n` people, `attached` of them attached, `c` the people per column. */
export interface HkaiRow {
  n: number;
  attached: number;
  c: Record<string, number>;
} // c.ab = μισθοτροφοδοτηθέντες (by hand only)

/** One person of the ΗΚΑΙ: the row and the column he counts in (`col` null = nowhere). */
export interface HkWho {
  kind: 'soldier' | 'cadre';
  p?: Person;
  c?: Cadre;
  row: string;
  col: string | null;
  attached: boolean;
  origin: string;
  rank: string;
  /** PF.3: the key of the hosted series (`guestRowKey`) of a guest man in «Στρατιώτες»; missing for everybody else and for a unit with no guests. */
  g?: string;
}
/** The classification of a day: who is in which row and column at the ΗΚΑΙ time. */
export interface HkClass {
  who: HkWho[];
  rows: string[];
  /** All the absent columns, base and own (the «Διαθέσιμοι» of the adaptive engine takes them away). */
  absKeys: string[];
  fixed: Record<string, number>;
  manual: Record<string, Record<string, number>>;
  noCol: { p: Person; kind: string }[];
  /** Only from a joined state: «Μετρά ως» summed over the offices, each by its own lists. */
  moved?: Record<string, HkaiRow>;
}

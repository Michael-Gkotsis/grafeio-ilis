// The shapes of the page Δύναμη.
//
// Purpose: the types of `strengthView` (strengthView.ts re-exports them; import them from there).
// Does NOT: hold any code.
// Owner layer: core/outs (types only). Why: strengthView.ts stays under the size limit.
// Covering test: test/strength-view.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';

/** The three categories of the page: present, prevented, away. */
export type SvCat = 'present' | 'kol' | 'away';
/** One person row: what they have, its colour, the span, the return (and whether it is bad) and the ΗΚΑΙ column tag. */
export interface SvRow {
  p: Person;
  what: string;
  tone: string;
  range: string;
  ret: string;
  retBad: boolean;
  tag?: string;
}
/** A group of rows with its key, label and optional tooltip. */
export interface SvGroup {
  key: string;
  label: string;
  tip?: string;
  rows: SvRow[];
}
/** A category with its count and groups. */
export interface SvCatView {
  cat: SvCat;
  label: string;
  n: number;
  groups: SvGroup[];
}
/** The whole page: the moment, the four numbers, the three categories and the line «Π + Κ + Α = Σ · στις ΩΩ:ΛΛ». */
export interface StrengthView {
  date: ISODate;
  at: number;
  time: string;
  total: number;
  present: number;
  kol: number;
  absent: number;
  cats: Record<SvCat, SvCatView>;
  line: string;
}

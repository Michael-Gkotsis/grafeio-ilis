// Statuses: the type table (what each kind blocks) and the dated status record.
//
// Purpose: `TYPES` (label, category and flags of every status kind: away, no duty, no armed seat, no out, light),
//   the `Status` record with its dates, `coversDay`, and `noPending`.
// Does NOT: apply the flags (core/duty and core/outs do) or read the Excel files that declare statuses.
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the flags ARE the sergeant's rule table (10 §2): changing a flag changes duties and outs everywhere.
// @decision Michael 17/10: penalties take effect at once, without approval (noPending).
// Covering tests: test/status-fix.test.ts, test/kolyomenoi.test.ts, test/rules.test.ts.
import type { ISODate } from '../lib/dates';
import { kolColName, stepColOf } from './kol';

/** Key of a status kind. */
export type TypeKey =
  | 'EY'
  | 'EA'
  | 'EARV'
  | 'EO'
  | 'NOS'
  | 'STEP'
  | 'PUN'
  | 'LEAVE'
  | 'HON'
  | 'SICK'
  | 'OUT'
  | 'DN'
  | 'KOL'
  | 'AGN'
  | 'LIP'
  | 'ADK'
  | 'APS';
/** Category of a status kind: medical, absence, out, other, penalty, prevented. */
export type Cat = 'med' | 'abs' | 'out' | 'other' | 'pun' | 'kol';
/**
 * Definition of a status kind. Flags: away = absent · noDuty = no duty at all · noArmed = no armed seat · noOut = does
 * not go out
 * · light = ΕΟ/ΕΑ (sergeant, 10/10): no kitchen, guard only if nobody else is available.
 */
export interface TypeDef {
  label: string;
  long: string;
  tone: string;
  cat: Cat;
  away?: boolean;
  noDuty?: boolean;
  noArmed?: boolean;
  noOut?: boolean;
  light?: boolean;
  hkai?: string; // «ΗΚΑΙ» column
  // prevented automatically: removed from the present in the strength; in the «ΗΚΑΙ» only if STEP_COL has a column
  // (rules.ts kolView)
  kolAuto?: boolean;
  code?: string; // code in the prevented-absent calendar
}
/** The table of status kinds. Labels and flags are the sergeant's rules; see the file header. */
export const TYPES: Record<TypeKey, TypeDef> = {
  EY: {
    label: 'ΕΥ',
    long: 'Ελεύθερος Υπηρεσίας',
    tone: 'ey',
    cat: 'med',
    noDuty: true,
    noOut: true,
    hkai: 'ey',
    code: 'Ε.Υ',
  },
  EA: { label: 'ΕΑ', long: 'Ελεύθερος Ασκήσεων', tone: 'ey', cat: 'med', noArmed: true, light: true, code: 'Ε.Α' },
  // no restriction on duties and outs (sergeant, 12/10)
  EARV: { label: 'ΕΑΡΒ', long: 'Ελεύθερος Αρβύλων', tone: 'ey', cat: 'med' },
  EO: { label: 'ΕΟ', long: 'Ελεύθερος Ορθοστασίας', tone: 'ey', cat: 'med', noArmed: true, light: true },
  STEP: {
    label: 'ΣΤΕΠ',
    long: 'Εισαγωγή ΣΤΕΠ',
    tone: 'ey',
    cat: 'other',
    noDuty: true,
    noArmed: true,
    noOut: true,
    kolAuto: true,
    // admission inside the camp: no duty, no out (Michael, 13-14/10); prevented automatically, removed from the present
    // in the strength and in «Σήμερα», not in a «ΗΚΑΙ» column (Michael, 29/10)
  },
  NOS: {
    label: 'Νοσοκομείο',
    long: 'Εισαγωγή σε νοσοκομείο',
    tone: 'bad',
    cat: 'other',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'nos',
  },
  PUN: { label: 'Ποινή', long: 'Τιμωρημένος', tone: 'bad', cat: 'pun', noOut: true, hkai: 'tim' },
  LEAVE: {
    label: 'ΚΑ',
    long: 'Κανονική άδεια',
    tone: 'info',
    cat: 'abs',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'ka',
    code: 'Κ.Α',
  },
  HON: {
    label: 'Τιμητική',
    long: 'Τιμητική άδεια',
    tone: 'info',
    cat: 'abs',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'eid',
  },
  SICK: {
    label: 'Αναρρωτική',
    long: 'Αναρρωτική άδεια',
    tone: 'bad',
    cat: 'abs',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'an',
    code: 'ΑΝ.ΑΔ',
  },
  // Unknown whereabouts / desertion / unexcused absence (Michael, 17/11): absent, on no duty, no out; in the «ΗΚΑΙ» in the
  // column «Αγνοούμενοι / Αδικαιολογήτως Απών» (adik) and in 6. ΛΟΙΠΑ of the back page
  AGN: {
    label: 'Άγνοια',
    long: 'Σε άγνοια',
    tone: 'bad',
    cat: 'other',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'adik',
    code: 'ΑΓ',
  },
  LIP: {
    label: 'Λιποταξία',
    long: 'Σε λιποταξία',
    tone: 'bad',
    cat: 'other',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'adik',
    code: 'ΛΙΠ',
  },
  ADK: {
    label: 'Αδικαιολ. απουσία',
    long: 'Αδικαιολόγητη απουσία',
    tone: 'bad',
    cat: 'other',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'adik',
    code: 'Α/Α',
  },
  // Secondment (Michael, 18/11): stays in the strength as absent, in the «ΗΚΑΙ» column «Αποσπασμένοι σε άλλη μονάδα» (allh).
  // The reason «Απόσπαση» of «Κίνηση δύναμης» declares this status instead of taking the person out of the strength.
  APS: {
    label: 'Απόσπαση',
    long: 'Σε απόσπαση',
    tone: 'info',
    cat: 'other',
    away: true,
    noDuty: true,
    noOut: true,
    hkai: 'allh',
    code: 'ΑΠΟΣ',
  },
  OUT: { label: 'Εξοδούχος', long: 'Εξοδούχος', tone: 'warn', cat: 'out', away: true, noDuty: true },
  DN: { label: 'ΔΝ', long: 'Εξοδούχος με ΔΝ', tone: 'dn', cat: 'out', away: true, noDuty: true },
  // Prevented (Michael, 24/10): a duty that is not ours (e.g. ΣΤΕΠ). Present, on none of our duties; the out, the
  // removal
  // from the present and the «ΗΚΑΙ» column are set per declaration (Status.noOut, minus, hkCol, rules.ts kolView)
  KOL: { label: 'Κωλυόμενος', long: 'Κωλυόμενος (υπηρεσία εκτός δικών μας)', tone: 'warn', cat: 'kol', noDuty: true },
};
/** The three kinds of the column adik: the back page of the «ΗΚΑΙ» lists them in 6. ΛΟΙΠΑ. */
export const ADIK_TYPES: TypeKey[] = ['AGN', 'LIP', 'ADK'];
/** With the secondment (column allh): what has a line in 6. ΛΟΙΠΑ, an absent code in the calendar, its own group Β in ΔΥΝΑΜΗ and never «φεύγουν για άδεια». */
export const ADIK_APS_TYPES: TypeKey[] = [...ADIK_TYPES, 'APS'];
/** How the screens name them (Σήμερα, Δύναμη, Εξοδούχοι). */
export const ADIK_IN: Record<string, string> = {
  AGN: 'Σε άγνοια',
  LIP: 'Σε λιποταξία',
  ADK: 'Σε αδικαιολόγητη απουσία',
  APS: 'Σε απόσπαση',
};
/** Outs «Όλη η δύναμη», page ΔΥΝΑΜΗ: the group Β a person in Άγνοια / Λιποταξία / Αδικαιολόγητη απουσία goes to (default B5). */
export type AdikGroup = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6';
export const ADIK_GROUPS: AdikGroup[] = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'];
export const ADIK_GROUP_DEFAULT: AdikGroup = 'B5';
/** The secondment has its own group B6 «ΑΠΟΣΠΑΣΜΕΝΟΙ». */
export const adikGroupDefault = (type: string): AdikGroup => (type === 'APS' ? 'B6' : ADIK_GROUP_DEFAULT);
/** The group of a kind of the column adik; a wrong or missing choice gives B5. @decision Michael 18/11 */
export const adikGroupOf = (st: { outsAdik?: Partial<Record<string, AdikGroup>> }, type: string): AdikGroup => {
  const g = st.outsAdik?.[type];
  return g && ADIK_GROUPS.includes(g) ? g : adikGroupDefault(type);
};
/** The word in the back-page sentence («ΣΕ ΑΓΝΟΙΑ», "ΕΠΕΣΤΡΕΨΕ … ΑΠΟ ΑΓΝΟΙΑ»). */
export const ADIK_WORD: Record<string, string> = {
  AGN: 'ΑΓΝΟΙΑ',
  LIP: 'ΛΙΠΟΤΑΞΙΑ',
  ADK: 'ΑΔΙΚΑΙΟΛΟΓΗΤΗ ΑΠΟΥΣΙΑ',
  APS: 'ΑΠΟΣΠΑΣΗ',
};
/** All status keys, in table order. */
export const TYPE_KEYS = Object.keys(TYPES) as TypeKey[];
/** The effects of a kind as one screen line («Απών · Καμία υπηρεσία · …»). */
export const effects = (t: TypeDef, lists?: Parameters<typeof stepColOf>[0]) =>
  [
    t.away && 'Απών',
    t.noDuty ? 'Καμία υπηρεσία' : t.noArmed && 'Όχι σε ένοπλη θέση',
    !t.noDuty && t.light && 'Όχι μαγειρεία, σκοπιά μόνο αν δεν υπάρχει άλλος',
    t.noOut && 'Δεν βγαίνει έξοδο',
    t.kolAuto &&
      'Κωλυόμενος' +
        (stepColOf(lists) ? ' (ΗΚΑΙ: ' + kolColName(stepColOf(lists)!, lists) + ')' : ' (δεν μετρά σε στήλη της ΗΚΑΙ)'),
    t.cat === 'kol' && 'Έξοδος και ΗΚΑΙ όπως τα ορίζεις στη δήλωση',
  ]
    .filter(Boolean)
    .join(' · ');
/** Tooltip of a kind: its long name and its effects. */
export const typeTip = (t: TypeDef) => t.long + (effects(t) ? ': ' + effects(t) : '');
/** Categories shown in the «Ιατρικά / ποινές» records. */
export const RECORD_CATS: Cat[] = ['med', 'other', 'pun'];
/** Penalty kinds, as written in the penalty Excel and the «ΗΚΑΙ». */
export const PUN_KINDS = ['Περιορισμός', 'Κράτηση', 'Φυλάκιση', 'Στέρηση εξόδου'];
/** Leave kinds. The honorary leave is a type of its own (HON). */
export const LEAVE_KINDS = ['Κανονική', 'Ειδική', 'ΑΜΔ', 'ΥΕΘΑ'];

/** A status of a person over a date range (from–to, both days count; `open` = no end). */
export interface Status {
  id: string;
  pid: number;
  type: TypeKey;
  from: ISODate;
  to: ISODate;
  kind?: string; // kind of penalty / leave / ΕΑ-ΕΥ
  note?: string;
  pending?: boolean; // old: a penalty requested in the «ΗΚΑΙ» (Κ-19); penalties now apply at once (noPending)
  by?: string; // penalty: who punished
  reason?: string; // penalty: «διότι …»
  on?: ISODate; // penalty: date of the punishment (otherwise the start)
  byLvl?: string; // penalty: level of command of who punished (statuses/punLevels.ts); only for the warning
  // penalty: the end follows ΠΔ 48/2022 άρθρα 25–26 (statuses/punServe.ts: hospital days and a heavier penalty push it);
  // missing = the days as written, as before
  fit?: true;
  open?: boolean; // no end: «έως» is empty in the Excel; `to` follows today (X4)
  fromTime?: string; // leave: departure time on the first day (HH:MM), shared/hours.ts
  toTime?: string; // leave: return time on the last day (HH:MM)
  // leave overlap (Michael, 28/11): which one the grids show; higher = first, missing = 0 (core/duty/statuses.ts
  // statusesOn, command setLeaveTop)
  top?: number;
  // soldier's leave with an early departure: the official first day; `from`/`fromTime` are then the early departure
  // (core/statuses/hours.ts preOf)
  leaveFrom?: ISODate;
  req?: string; // leave approved from a «ΗΚΑΙ» request (PersonRequest.id)
  // leave: destination (Κόρινθος, Αθήνα…), optional; written in the «ΗΚΑΙ» only if the kind has the setting (ranks.ts
  // leaveText)
  dest?: string;
  // leave: days that use none of his days (holidays at its two ends, travel days; ΚΥΑ 2016, άρθρο 44 παρ. 3; leaves/freeDays.ts)
  free?: number;
  // Αναρρωτική after an injury or illness on duty: all its days count as service (ΚΥΑ 2016, άρθρο 31 παρ. 4)
  onDuty?: true;
  /** APS only: «Υπάρχει απόφαση για 15 μέρες ακόμα» (ν. 5265/2026, άρθρο 258): the limit of his αποσπάσεις is higher. */
  more?: true;
  minus?: boolean; // prevented: removed from the present and put in the «ΗΚΑΙ», in column hkCol
  // prevented: prevented-column of the «ΗΚΑΙ» (KOL_COLS), default yp «Υπηρεσία» for old declarations; '-' (KOL_NO_COL)
  // = none (Michael, 29/10)
  hkCol?: string;
  noOut?: boolean; // prevented: does not go out (otherwise he goes out as usual)
  // NEVER saved: the virtual exit of an automatic exit holder, only in the read-only copy of `withAutoOuts` (core/outs/autoOut.ts)
  auto?: true;
  // out ban: days of the penalty; `to` moves for every day with a duty or night training (shared/punish.ts)
  days?: number;
}
/**
 * Penalties apply at once, without approval (Michael, 17/10): those left as «requested» by an older version apply too.
 * Runs when the database opens and after every action (commands.ts apply). Returns the same object when nothing is
 * pending.
 */
export function noPending<S extends { statuses: Status[] }>(s: S): S {
  if (!s.statuses.some((x) => x.pending)) return s;
  return {
    ...s,
    statuses: s.statuses.map((x) => {
      if (!x.pending) return x;
      const y = { ...x };
      delete y.pending;
      return y;
    }),
  };
}
/**
 * Does the status apply on day d? An open one applies on every later day too: its `to` reaches only today, but duties
 * and outs are made for tomorrow and after (Χορβάτ, open ΣΤΕΠ, 13/10).
 */
export const coversDay = (s: { from: ISODate; to: ISODate; open?: boolean }, d: ISODate) =>
  s.from <= d && (!!s.open || d <= s.to);

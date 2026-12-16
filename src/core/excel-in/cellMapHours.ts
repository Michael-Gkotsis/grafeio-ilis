// The hours of the shifts of a seat, written in the way a unit's own form writes them (PC.2, mockup C5).
//
// Purpose: the ready forms (`HOURS_FORMS`: «13-15 / 19-21», «13:00-15:00 / …», …), an own form (`{αρχή}` `{τέλος}` + the
//   text between two shifts), `formatShifts` (the text for a list of shifts), `parseShift` (a shift of a post «14:00-16:00»),
//   `detectHoursForm` and `orderedForms` (the form that looks like the old text of the cell comes first).
// Does NOT: know which seat or which day (cellMapSeatWords.ts does) or change a file.
// Owner layer: core/excel-in (pure).
// Why: the unit's form wrote «13-15 / 19-21» in a cell; the app now writes the shifts of the seat, so the paper follows the
//   service when its shifts change, and keeps the look the unit had. Nothing is stored but the form (`hf`, `hs`, `hn` of the
//   text cell): the hours are made again at every export.
// Covering test: test/pc2-hours.test.ts.

/** One shift: the start and the end, «HH:MM» each. */
export interface Shift {
  a: string;
  b: string;
}

/** The ready forms of the hours, in the order the screen offers them. */
export const HOURS_FORMS = [
  { id: 'h1', label: 'ώρες χωρίς λεπτά' },
  { id: 'h2', label: 'ώρες με λεπτά' },
  { id: 'h3', label: 'ώρες με κενά και κόμμα' },
  { id: 'h4', label: 'ώρες χωρίς άνω-κάτω τελεία' },
  { id: 'h5', label: 'με τον αριθμό της βάρδιας' },
  { id: 'h6', label: 'με γράμμα βάρδιας' },
] as const;
/** The id of a ready form. */
export type HoursFormId = (typeof HOURS_FORMS)[number]['id'];
/** The form used when a text cell has none. */
export const DEFAULT_HOURS: HoursFormId = 'h1';
/** The default own form and the default text between two shifts. */
export const OWN_HOURS = '{αρχή}-{τέλος}';
export const OWN_SEP = ' / ';
const LETTERS = ['Α΄', 'Β΄', 'Γ΄', 'Δ΄', 'Ε΄', 'ΣΤ΄', 'Ζ΄', 'Η΄'];

const pad = (n: string): string => n.padStart(2, '0');

/** A shift text of a post («14:00-16:00», «6:00 - 8:00») as a `Shift`, or null when it has no two times. */
export function parseShift(text: string): Shift | null {
  const m = /(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(text);
  return m ? { a: pad(m[1]) + ':' + m[2], b: pad(m[3]) + ':' + m[4] } : null;
}

/** True for an own form: a text that has `{αρχή}` or `{τέλος}`. */
export const isOwnHours = (hf: string | undefined): hf is string => !!hf && /\{(αρχή|τέλος)\}/.test(hf);

const short = (t: string): string => (t.endsWith(':00') ? t.slice(0, 2) : t);
const nums = (t: string): string => t.replace(':', '');

/** The text of one shift in the ready form `id`; `n` counts from 0. */
function one(id: HoursFormId, s: Shift, n: number): string {
  switch (id) {
    case 'h1':
      return short(s.a) + '-' + short(s.b);
    case 'h3':
      return s.a + ' - ' + s.b;
    case 'h4':
      return nums(s.a) + '-' + nums(s.b);
    case 'h5':
      return n + 1 + 'η βάρδια ' + s.a + '-' + s.b;
    case 'h6':
      return (LETTERS[n] ?? n + 1 + '΄') + ' ' + s.a + ' - ' + s.b;
    default:
      return s.a + '-' + s.b;
  }
}

/**
 * The shifts as the form writes them.
 * @param hf a ready id (`h1`…`h6`), an own form (`{αρχή}-{τέλος}`), or missing = `DEFAULT_HOURS`
 * @param sep the text between two shifts of an own form (default « / »); the ready forms have their own
 * @returns '' for no shift
 */
export function formatShifts(shifts: Shift[], hf?: string, sep?: string): string {
  if (isOwnHours(hf))
    return shifts.map((s) => hf.replaceAll('{αρχή}', s.a).replaceAll('{τέλος}', s.b)).join(sep ?? OWN_SEP);
  const id = HOURS_FORMS.find((f) => f.id === hf)?.id ?? DEFAULT_HOURS;
  return shifts.map((s, n) => one(id, s, n)).join(id === 'h3' ? ', ' : ' / ');
}

/**
 * Which ready form the old text of a cell looks like («13-15 / 19-21» = `h1`), or null when it looks like none (or has no
 * time at all).
 */
export function detectHoursForm(text: string): HoursFormId | null {
  const t = text.trim();
  if (/βάρδια/i.test(t)) return 'h5';
  if (/^(Α|Β|Γ|Δ|Ε|ΣΤ|Ζ|Η)[΄'´]\s*\d/i.test(t)) return 'h6';
  if (/^\d{1,2}-\d{1,2}(\s*\/\s*\d{1,2}-\d{1,2})*$/.test(t)) return 'h1';
  if (/^\d{4}-\d{4}/.test(t)) return 'h4';
  if (/\d{1,2}:\d{2}\s+-\s+\d{1,2}:\d{2}/.test(t)) return 'h3';
  return /\d{1,2}:\d{2}-\d{1,2}:\d{2}/.test(t) ? 'h2' : null;
}

/** The ready forms with the one that looks like the old text of the cell first (the others keep their order). */
export function orderedForms(oldText: string): { id: HoursFormId; label: string; same: boolean }[] {
  const found = detectHoursForm(oldText);
  const all = HOURS_FORMS.map((f) => ({ ...f, same: f.id === found }));
  return [...all.filter((f) => f.same), ...all.filter((f) => !f.same)];
}

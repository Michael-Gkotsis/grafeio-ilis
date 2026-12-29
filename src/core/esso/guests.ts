// The guest ΕΣΣΟ of a unit that «Λειτουργεί και ως Κέντρο» (PD.2a, Michael 15/12, mockup A26).
//
// Purpose: read `settings.centreToo` / `settings.guests` (`readGuests`, `guestsOn`), tell the guest soldiers
//   (`hostedOf`, `guestOf`, `guestIds`), name a series (`guestWord`) and the duty rule `guestBlock`.
// Does NOT: change a soldier's record (a guest is a man whose `Person.essos` is the series of a guest entry), move any
//   people between views (PD.2b), write the ΗΚΑΛ (PD.2c) or end the ΕΣΣΟ (PD.2d).
// Owner layer: core/esso (pure: no fs, no Electron, no React).
// Why: the duty rules, the settings card and the import must agree on who is a guest; with the switch off every function
//   returns at once, so a unit that never uses it pays nothing (zero regression).
// Covering tests: test/pd2a-guests.test.ts, test/pd2a-fill.test.ts, test/pd2d-end.test.ts, test/hybrid-organic.test.ts.
import type { ISODate } from '../lib/dates';
import type { ImportRow } from '../model/importRow';
import type { Person } from '../model/person';
import { personKey } from '../people/personKey';
import type { Settings } from '../model/settings';
import type { GuestEsso } from '../model/documents';
import type { AppState } from '../model/state';
import { isUnit } from '../model/mode';
import { ESSO_SERIES, parseEsso, essoPersonTxt } from './esso';

/** At most two series are hosted at the same time (Michael Q8). */
export const MAX_GUESTS = 2;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const idList = (raw: unknown): number[] =>
  Array.isArray(raw) ? [...new Set(raw.filter((n): n is number => Number.isInteger(n)))] : [];

/**
 * Reads the stored list of guest series. Never throws: anything that is not a series, with no valid first day, or a
 * third entry, is dropped; a repeated series is kept once; `to` before `from` is dropped.
 */
export function readGuests(raw: unknown): GuestEsso[] {
  if (!Array.isArray(raw)) return [];
  const out: GuestEsso[] = [];
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue;
    const { s, y, from, to, stay, own } = x as Record<string, unknown>;
    if (!ESSO_SERIES.includes(s as GuestEsso['s']) || typeof y !== 'number' || !Number.isInteger(y)) continue;
    if (typeof from !== 'string' || !DAY.test(from)) continue;
    if (out.some((g) => g.s === s && g.y === y)) continue;
    const end = typeof to === 'string' && DAY.test(to) && to >= from ? to : undefined;
    const organic = idList(own);
    out.push({
      s: s as GuestEsso['s'],
      y,
      from,
      ...(end ? { to: end } : {}),
      ...(Array.isArray(stay) ? { stay: idList(stay) } : {}),
      ...(organic.length ? { own: organic } : {}),
    });
    if (out.length >= MAX_GUESTS) break;
  }
  return out;
}

/**
 * The guest series that count now: only in unit mode, with the switch on and at least one series; null = off (the
 * callers return at once).
 */
export function guestsOn(st: Pick<Settings, 'mode' | 'centreToo' | 'guests'> | null | undefined): GuestEsso[] | null {
  if (!st?.centreToo || !isUnit(st) || !st.guests) return null;
  const g = readGuests(st.guests);
  return g.length ? g : null;
}

/** The text of a series as the app shows it: «ΕΣΣΟ 2026 Δ΄». */
export const guestWord = (g: Pick<GuestEsso, 's' | 'y'>): string => 'ΕΣΣΟ ' + essoPersonTxt(g);

// the parse of one `Person.essos` text, kept while the text is the same (the duty rules ask it for every man and seat)
const parsed = new Map<string, string>();
const keyOf = (txt: string): string => {
  let k = parsed.get(txt);
  if (k === undefined) {
    const e = parseEsso(txt);
    k = e ? e.y + e.s : '';
    if (parsed.size > 500) parsed.clear();
    parsed.set(txt, k);
  }
  return k;
};

/**
 * The guest entry of a soldier whose ΕΣΣΟ is a guest series, in strength or not, else null (also when the guests are off).
 * A man in the `stay` list (PD.2d «Τέλος ΕΣΣΟ») or in the `own` list (organic from the start) of his series is organic: null.
 */
export function hostedOf(
  st: Pick<Settings, 'mode' | 'centreToo' | 'guests'> | null | undefined,
  p: Pick<Person, 'id' | 'essos'>,
): GuestEsso | null {
  const g = guestsOn(st);
  if (!g || !p.essos) return null;
  const k = keyOf(p.essos);
  const found = k ? g.find((x) => x.y + x.s === k) : undefined;
  return found && !found.stay?.includes(p.id) && !found.own?.includes(p.id) ? found : null;
}

/** `hostedOf` for a soldier in strength; null for a man who is out of it. */
export const guestOf = (
  st: Pick<Settings, 'mode' | 'centreToo' | 'guests'> | null | undefined,
  p: Pick<Person, 'id' | 'active' | 'essos'> | null | undefined,
): GuestEsso | null => (p?.active ? hostedOf(st, p) : null);

/** The ids of the guest soldiers (empty when the guests are off). */
export function guestIds(s: Pick<AppState, 'settings' | 'people'>): Set<number> {
  if (!guestsOn(s.settings)) return new Set();
  return new Set(s.people.filter((p) => guestOf(s.settings, p)).map((p) => p.id));
}

/**
 * The reason a guest soldier cannot take a service that is not shared with the ΕΣΣΟ; null for an organic soldier, for
 * a shared service, or when the guests are off.
 */
export function guestBlock(
  st: Pick<Settings, 'mode' | 'centreToo' | 'guests'>,
  p: Pick<Person, 'id' | 'active' | 'essos'> | undefined,
  shared: boolean,
): string | null {
  if (shared) return null;
  const g = guestOf(st, p);
  return g ? 'Στρατιώτης της ' + guestWord(g) + ': η υπηρεσία δεν μοιράζεται με την ΕΣΣΟ' : null;
}

/** What `guestRows` made: the rows to import and how many rows it left alone. */
export interface GuestRows {
  rows: ImportRow[];
  /** Rows of men who are already in the app (they are NOT touched: an organic soldier never becomes a guest). */
  known: number;
  /** Rows of the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» (never used here: nobody is put out of the strength). */
  outRows: number;
}

/**
 * The rows of «Φέρε κι άλλους…» (PD.2a): only men who are not in the app yet go in, each with the guest series in his
 * ΕΣΣΟ and his arrival day = the first day of the series (not later than `today`), so the ΗΚΑΙ names him in «ΕΓΓΡΑΦΕΣ».
 * A man already in the app (same ΑΣΜ, else same name and father) is left as he is, and the rows of ΕΚΤΟΣ ΔΥΝΑΜΗΣ are
 * dropped, so the import can never change or take out an organic soldier. Run with `deactivateMissing` off.
 * @see test/pd2a-import.test.ts
 */
export function guestRows(
  s: Pick<AppState, 'people'>,
  rows: ImportRow[],
  g: Pick<GuestEsso, 's' | 'y' | 'from'>,
  today: ISODate,
): GuestRows {
  const asm = new Set(s.people.filter((p) => p.asm).map((p) => p.asm));
  const names = new Set(s.people.map((p) => personKey(p)));
  const out: ImportRow[] = [];
  let known = 0;
  let outRows = 0;
  for (const r of rows) {
    if (r.outRow) outRows++;
    else if ((r.asm && asm.has(r.asm)) || names.has(personKey(r))) known++;
    else out.push({ ...r, active: true, essos: essoPersonTxt(g), inOn: g.from < today ? g.from : today });
  }
  return { rows: out, known, outRows };
}

// The proposal of the app for an old cell of a unit's form («Παλιά κείμενα στο έντυπο»).
//
// Purpose: `oldProposal` gives the map cell the app suggests for one old cell: a date → a text with `{date}`; an hour
//   after «ΕΞΟΔ» / «ΕΠΙΣΤΡ» → `{out}` / `{back}` / `{backDn}`; a cadre name in the row of a cadre service → the seat `cd:<id>`;
//   a number of 5+ digits in a row with a seat → that seat (`wpn` or `phone`); a name below a list cell → the next
//   person of that list; «ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ: …» of an ΗΚΑΙ → the back page item `ly` / `dy`. Anything else → «Άδειο κελί»
//   (a text cell with no text).
// Does NOT: find old cells (cellMapOld.ts), read a file, or write anything. It never guesses: when the app is not sure the
//   proposal is the empty cell, which the user can still change.
// Owner layer: core/excel-in (pure).
// Why: a proposal the user accepts with one click must be right or harmless: an empty cell loses only an old text.
// Covering test: test/cell-map-old.test.ts.
import { listKey } from './cellMapLists';
import { multiOf } from './cellMapMulti';
import { upperKey } from '../lib/text';
import { cadrePart, cdKey } from './cellMapSources';
import { columnKey, type SeatPart, type MapSlot } from './cellMapTypes';
import { comboFieldsOf } from './cellMapCombo';
import {
  ISO_DATE,
  NUM_DATE,
  HOUR,
  oldKey,
  oldPeople,
  oldTokens,
  type OldIndex,
  type OldPerson,
} from './cellMapOldIndex';
import { refRC, rcRef } from './cellMapShift';
import { weekdayText } from './cellMapOther';

/** The kind of thing an old cell holds (the same as `OldWhy` in cellMapOld.ts). */
type Why = 'name' | 'date' | 'hour' | 'number' | 'word' | 'num' | 'other' | 'day';

/** What a proposal may look at. */
export interface PropCtx {
  index: OldIndex;
  /** Row → the map cells in it; row → every text in it, left to right. */
  facts: { slots: Map<number, MapSlot[]>; texts: Map<number, [number, string][]> };
  /** The map cell, or an earlier proposal, at a cell of this sheet. */
  slotAt(ref: string): MapSlot | undefined;
  /** The next free number `i` of a list column (the map cells and the proposals so far). */
  nextI(state: string, part: string): number;
  /** An ΗΚΑΙ map. */
  hkai: boolean;
}

/** «Άδειο κελί»: a text cell with no text. */
const blank = (at: { ref: string; sheet?: string }): MapSlot => ({ ...at, t: 'text', text: '' });

/** The cells of the row to the left of column `c`, nearest first: the label of the cell. */
const labelOf = (ctx: PropCtx, r: number, c: number): string =>
  [...(ctx.facts.texts.get(r) || [])]
    .filter(([col, text]) => col < c && /\p{L}/u.test(text) && !oldPeople(text, ctx.index).length)
    .map(([, text]) => text)
    .reverse()
    .join(' ');

const KEY_OUT = /ΕΞΟΔ/;
const KEY_BACK = /ΕΠΙΣΤΡ/;
const DN = /(^|[^Α-Ω])Δ ?Ν([^Α-Ω]|$)|ΔΙΑΝΥΚΤ/;

/** A text with its dates and hours replaced by the words of the map; null when an hour has no «ΕΞΟΔ» / «ΕΠΙΣΤΡ» before it. */
function withWords(text: string, label: string): string | null {
  const dn = DN.test(oldKey(text)) || DN.test(oldKey(label));
  const dated = text.replace(NUM_DATE, (all, d: string, m: string) =>
    Number(d) <= 31 && Number(m) <= 12 ? '{date}' : all,
  );
  const parts = dated.split(new RegExp('(' + HOUR.source + ')'));
  // parts: text, hour, text, hour… ; the keyword for an hour is the last one in the text before it (or in the label)
  let last = oldKey(label);
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      out += parts[i];
      last = oldKey(parts[i]) || last;
      continue;
    }
    const before = oldKey(parts[i - 1]);
    const word = KEY_BACK.test(before)
      ? 'back'
      : KEY_OUT.test(before)
        ? 'out'
        : KEY_BACK.test(last)
          ? 'back'
          : KEY_OUT.test(last)
            ? 'out'
            : '';
    if (!word) return null;
    out += word === 'out' ? '{out}' : dn ? '{backDn}' : '{back}';
  }
  return out;
}

/** Usual words of a form for a cadre service that its settings may call by another name: label word → fits a service. */
const USUAL: { word: string; fits: (svc: OldIndex['svcs'][number]) => boolean }[] = [
  {
    word: 'ΑΞΚΟΣ',
    fits: (svc) => ['ΑΥΔΜ', 'ΑΥ'].includes(svc.short) || svc.name.includes('ΑΞΙΩΜΑΤΙΚΟΣ ΥΠΗΡΕΣΙΑΣ'),
  },
  {
    word: 'ΑΞΙΩΜΑΤΙΚΟΣ',
    fits: (svc) => ['ΑΥΔΜ', 'ΑΥ'].includes(svc.short) || svc.name.includes('ΑΞΙΩΜΑΤΙΚΟΣ ΥΠΗΡΕΣΙΑΣ'),
  },
  { word: 'ΕΠΟΠΤΗΣ', fits: (svc) => svc.short === 'ΕΕΑΣ' || svc.name.includes('ΕΠΟΠΤΗΣ') },
];

/** The service the cadre member had most often; null when none, or two have the same count. */
function usualOf(person: OldPerson, among: OldIndex['svcs'], index: OldIndex): string | null {
  const counts = [...(index.usual.get(person.cadre?.id || '') || [])]
    .filter(([id]) => among.some((svc) => svc.id === id))
    .sort((a, b) => b[1] - a[1]);
  return counts.length && (counts.length === 1 || counts[0][1] > counts[1][1]) ? counts[0][0] : null;
}

/**
 * The cadre service the label says (name, short code, or a usual word, case, accents, colon and dots ignored); when the
 * label does not decide, the service the named member had most often (only when one clearly wins). null when none or
 * more than one fits.
 */
function serviceOf(label: string, index: OldIndex, person: OldPerson): string | null {
  const words = oldTokens(label.replace(/\./g, ''));
  const byName = index.svcs.filter(
    (svc) =>
      words.length &&
      ((svc.tokens.length && svc.tokens.every((w) => words.includes(w))) ||
        (svc.short && words.includes(svc.short)) ||
        (svc.tokens.length && words.every((w) => svc.tokens.includes(w)))),
  );
  const usual = USUAL.filter((u) => words.includes(u.word));
  const fit = byName.length ? byName : usual.length ? index.svcs.filter((svc) => usual.some((u) => u.fits(svc))) : [];
  if (fit.length === 1) return fit[0].id;
  return usualOf(person, fit.length ? fit : index.svcs, index);
}

/** The part of a cadre member the old text is: the same text as a part, else the name with words in front, else the name. */
function cadreSeatPart(text: string, person: OldPerson): SeatPart | null {
  const c = person.cadre;
  if (!c) return null;
  const key = oldKey(text);
  const exact = (['who', 'whoSpec', 'name', 'last', 'first'] as const).find(
    (part) => oldKey(cadrePart(c, part)) === key,
  );
  if (exact) return exact;
  const name = oldKey(cadrePart(c, 'name'));
  const swapped = oldKey(c.first + ' ' + c.last);
  const at = Math.max(key.lastIndexOf(name), key.lastIndexOf(swapped));
  const end = key.endsWith(name) || key.endsWith(swapped);
  if (at < 0 || !end) return null;
  return at === 0 ? 'name' : key.slice(0, at).split(' ').length <= 3 ? 'who' : null;
}

/** The seat key of the only seat the row has; null when it has none or several. */
function rowSeat(ctx: PropCtx, r: number): string | null {
  const keys = new Set((ctx.facts.slots.get(r) || []).flatMap((slot) => (slot.t === 'seat' ? [slot.k] : [])));
  return keys.size === 1 ? [...keys][0] : null;
}

const OFFICER = /(^| )(ΑΞΚΟΣ|ΑΞΙΩΜΑΤΙΚΟΣ)( |$)/;
const LY = /^(ΛΟΧΙΑΣ|ΛΧΙΑΣ|Λ\/?Υ)(\s+ΥΠΗΡΕΣΙΑΣ)?\s*:/;
const DY = /^(ΔΕΚΑΝΕΑΣ|Δ\/?Υ)(\s+ΥΠΗΡΕΣΙΑΣ)?\s*:/;

/** The proposal for the old cell `at` that holds `text`. */
export function oldProposal(at: { ref: string; sheet?: string }, text: string, why: Why, ctx: PropCtx): MapSlot {
  const { r, c } = refRC(at.ref);
  const empty = blank(at);
  if (ctx.hkai && (why === 'name' || why === 'word')) {
    const head = upperKey(text).replace(/\./g, '');
    const item = LY.test(head) ? 'ly' : DY.test(head) ? 'dy' : null;
    if (item) return { ...at, t: 'back', item, i: 0 };
  }
  if (why === 'day') return { ...at, t: 'text', text: weekdayText(text) };
  // the officer of another unit in the box next to «ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ:» of an ΗΚΑΙ / ΗΚΑΛ: «Αξιωματικοί υπηρεσίας» (P-212 a)
  if (why === 'other')
    return ctx.hkai && OFFICER.test(oldKey(labelOf(ctx, r, c))) ? { ...at, t: 'back', item: 'off', i: 0 } : empty;
  if (why === 'date' || why === 'hour') {
    if (ISO_DATE.test(text)) return { ...at, t: 'text', text: '{date}' };
    const done = withWords(text, labelOf(ctx, r, c));
    return done && done !== text ? { ...at, t: 'text', text: done } : empty;
  }
  const above = ctx.slotAt(rcRef(r - 1, c));
  if (above?.t === 'list' && (why === 'name' || why === 'number'))
    return {
      ...at,
      t: 'list',
      state: above.state,
      ...multiOf(above),
      // a column of own fields has no plain part: the proposal takes the fields too
      ...(above.part === 'own' ? comboFieldsOf(above) : {}),
      i: ctx.nextI(listKey(above), columnKey(above)),
      part: above.part,
    };
  if (why === 'name') {
    const signer = signerWord(ctx, r, c);
    if (signer) return { ...at, t: 'text', text: signer };
    const person = oldPeople(text, ctx.index).find((p) => p.cadre);
    const svc = person ? serviceOf(labelOf(ctx, r, c), ctx.index, person) : null;
    const part = person ? cadreSeatPart(text, person) : null;
    return svc && part ? { ...at, t: 'seat', k: cdKey(svc), part } : empty;
  }
  if (why === 'number') {
    const k = rowSeat(ctx, r);
    return k ? { ...at, t: 'seat', k, part: /^69\d{8}$/.test(text) ? 'phone' : 'wpn' } : empty;
  }
  return empty;
}

const MONIMOS = /(^| )ΜΟΝΙΜ(ΟΣ|Α|ΗΣ|ΟΙ)( |$)/;
/** The words of a signature title (the article and the dashes are dropped by `oldKey`). */
const TITLES = new Set(['ΔΙΟΙΚΗΤΗΣ', 'ΕΠΙΛΑΡΧΟΣ', 'ΛΟΧΙΑΣ', 'ΥΠΟΔΙΟΙΚΗΤΗΣ', 'ΔΙΕΥΘΥΝΤΗΣ', 'ΤΑΓΜΑΤΑΡΧΗΣ', 'Ο']);

/**
 * True when a text is the title of a signature: «Ο ΔΙΟΙΚΗΤΗΣ», «Ο ΛΟΧΙΑΣ ΙΛΗΣ» (a title word first, at most 4 words), «- Ο -»,
 * or a title of the settings.
 */
const isTitle = (text: string, index: OldIndex): boolean => {
  const key = oldKey(text);
  const bare = key.replace(/^(Ο|Η) /, '');
  return (
    TITLES.has(bare) ||
    (bare.split(' ').length <= 4 && TITLES.has(bare.split(' ')[0])) ||
    index.sigTitles.has(key) ||
    index.sigTitles.has(bare)
  );
};

/** The title of a signature the cell is directly below or next to; undefined when it is not in a signature place. */
function titleNear(ctx: PropCtx, r: number, c: number): string | undefined {
  const at = (row: number, col: number) => (ctx.facts.texts.get(row) || []).find(([x]) => x === col)?.[1];
  const left = [...(ctx.facts.texts.get(r) || [])].filter(([col]) => col < c).pop()?.[1];
  const above = at(r - 1, c) ?? at(r - 2, c);
  return [left, above].find((text) => text != null && isTitle(text, ctx.index));
}

const COMMANDER = /^(Ο |Η )?(ΔΙΟΙΚΗΤΗΣ|ΕΠΙΛΑΡΧΟΣ|ΤΑΓΜΑΤΑΡΧΗΣ)( |$)/;
const SERGEANT = /^(Ο |Η )?ΛΟΧΙΑΣ( |$)/;

/**
 * The word of the map for the signer a cell is under: `{commander}` under «Ο ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ», `{sergeant}` under «Ο ΛΟΧΙΑΣ ΙΛΗΣ»,
 * but only when the settings have that signer (an empty signer would empty the cell). null for any other place.
 */
function signerWord(ctx: PropCtx, r: number, c: number): string | null {
  const title = titleNear(ctx, r, c);
  const key = title ? oldKey(title) : '';
  if (COMMANDER.test(key)) return ctx.index.signers.commander ? '{commander}' : null;
  return SERGEANT.test(key) && ctx.index.signers.sergeant ? '{sergeant}' : null;
}

/** True when `text` is (or holds) a name typed in the signature settings: it stays on every paper. */
export function signerName(text: string, index: Pick<OldIndex, 'sigNames'>): boolean {
  const key = oldKey(text);
  return [...index.sigNames].some((name) => key.includes(name) || (key.length >= 5 && name.includes(key)));
}

/**
 * True when the answer for an old name is «Μένει όπως είναι», not «Άδειο κελί»: the row also says «ΜΟΝΙΜΟΣ» / «ΜΟΝΙΜΑ», the
 * name is one typed in the signature settings. These names do not change from day to day. A name below or next to a
 * signature title that is NOT a signer of the settings is an old text (P-213).
 * @param post `post` = the name is of a soldier with a «Πόστο», checked last (a cadre seat or a list is better)
 */
export function oldKeeps(at: { ref: string }, text: string, ctx: PropCtx, post = false): boolean {
  const { r, c } = refRC(at.ref);
  const row = (ctx.facts.texts.get(r) || []).filter(([col]) => col !== c).map(([, x]) => oldKey(x));
  if (row.some((x) => MONIMOS.test(x))) return true;
  if (signerName(text, ctx.index)) return true;
  // a name under a signature title stays only when it is a signer of the settings (above); an old signer is an old text (P-213)
  return post && oldPeople(text, ctx.index).some((p) => p.post && !p.cadre);
}

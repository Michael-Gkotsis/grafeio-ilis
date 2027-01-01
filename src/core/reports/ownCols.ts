// The own fields of the cards (L3.8) as columns of «Έντυπα».
//
// Purpose: `OWN_KEY` (the key prefix `of:`), `ownDefs` (the columns a state offers for a kind), `ownCell` (the value of one
//   column for one person: CAPITALS, a date dd/mm/yyyy, «ΝΑΙ» / «ΟΧΙ»).
// Does NOT: change the static `FIELDS` (a form without such a column is byte-identical) or choose rows.
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: `FIELDS` is a static table; the fields of a unit are data. `fieldOf` answers any `of:` key with a plain definition, so
//   a form that names a field later hidden or gone still has a column, and it writes '' (the value is read from the state).
// Covering test: test/levels-own-fields.test.ts.
import { upper, upperKey } from '../lib/text';
import type { RepKind } from '../model/reportTypes';
import type { AppState } from '../model/state';
import type { OwnField } from '../model/ownField';
import { type OwnType, fieldsFor, ownNum, ownPaper, typeOf } from '../people/ownFields';

/** The key prefix of an own-field column: `of:<id>`. */
export const OWN_KEY = 'of:';
/** True for the key of an own-field column. */
export const isOwnKey = (k: string): boolean => k.startsWith(OWN_KEY);

/** The shape of a column definition (the same as `FieldDef` of fields.ts, which imports this file). */
export interface OwnColDef {
  k: string;
  label: string;
  head: string;
  w: number;
  al: 'left' | 'center';
}

const WIDTH: Record<OwnType, [number, 'left' | 'center']> = {
  text: [20, 'left'],
  long: [30, 'left'],
  num: [8, 'center'],
  date: [11, 'center'],
  time: [7, 'center'],
  phone: [14, 'left'],
  yes: [6, 'center'],
  one: [14, 'left'],
  many: [20, 'left'],
};

/**
 * The columns of the kinds that have people. `blank` gets both, as the other fields of the people do. A duty or weapon-move
 * row can hold a cadre member: a field for both kinds of person gives his value, one for soldiers only gives ''.
 */
const WHO_OF: Partial<Record<RepKind, ('p' | 'c')[]>> = {
  people: ['p'],
  cadre: ['c'],
  status: ['p'],
  duty: ['p'],
  weapon: ['p'],
  wmove: ['p'],
  blank: ['p', 'c'],
};

/** The own-field columns a state offers for a kind (not hidden, in order); none for a kind with no people. */
export function ownDefs(s: Pick<AppState, 'ownFields'>, kind: RepKind): OwnColDef[] {
  const who = WHO_OF[kind];
  if (!who || !s.ownFields?.length) return [];
  const seen = new Set<string>();
  return who.flatMap((w) =>
    fieldsFor(s, w).flatMap((f) => {
      if (seen.has(f.id)) return [];
      seen.add(f.id);
      const [w1, al] = WIDTH[typeOf(f)];
      return [{ k: OWN_KEY + f.id, label: f.name, head: upper(f.name), w: w1, al }];
    }),
  );
}

/** The own column whose name equals a header of the user's file (`upperKey`), as its `of:<id>` key; null = none. Static guesses win: call it last. */
export function ownGuess(defs: readonly OwnColDef[], head: unknown): string | null {
  const t = upperKey(String(head ?? '').trim());
  return t ? (defs.find((d) => upperKey(d.label) === t)?.k ?? null) : null;
}

/** What `fieldOf` answers for an `of:` key of a kind with people (the state is not known there), else undefined. */
export const genericOwn = (kind: RepKind, k: string): OwnColDef | undefined =>
  isOwnKey(k) && WHO_OF[kind] ? { k, label: 'Δικό μου πεδίο', head: '', w: 14, al: 'left' } : undefined;

/** The paper value of column `key` for the soldier `p:<pid>` or the cadre member `c:<cid>`; '' for a field that is hidden, gone or not for him. */
export function ownCell(s: Pick<AppState, 'ownFields'>, who: string, key: string): string {
  const f = shownTo(s, who, key);
  return f ? ownPaper(f, who) : '';
}

/** `ownCell` as the cell of a paper: the value of an «Αριθμός» field is a number; nothing = null. */
export function ownCellValue(s: Pick<AppState, 'ownFields'>, who: string, key: string): string | number | null {
  const f = shownTo(s, who, key);
  if (!f) return null;
  if (typeOf(f) === 'num') return ownNum(f, who);
  return ownPaper(f, who) || null;
}

/** The field of the column `key` when it shows for this person. */
export function shownTo(s: Pick<AppState, 'ownFields'>, who: string, key: string): OwnField | undefined {
  const id = key.slice(OWN_KEY.length);
  const f = (s.ownFields || []).find((x) => x.id === id);
  return f && !f.hidden && (f.who === 'pc' || f.who === who[0]) ? f : undefined;
}

// A fixed name of the map that is a man out of the strength, and the forms that name a man (PR 2.15; P-256).
//
// Purpose: `goneTexts` finds the text cells of a saved map that are the name of a man out of the strength or deleted (a soldier
//   with `active` false, a deleted soldier or a cadre member who left) and are not the name of somebody who is still in;
//   `goneWarnings` is the warning of the export for each («Το κελί C30 γράφει ΘΑΝΟΣ ΜΙΧΑΗΛ, που είναι εκτός δύναμης»);
//   `goneWarned` finds it again (the toast offers «Άνοιξε τον χάρτη…»); `formsNaming` names the maps whose text cells write the
//   given people (the window «Εκτός δύναμης…» lists them before the save).
// Does NOT: read a file or the cells the map does not write (cellMapOld.ts asks about those), or change a map.
// Owner layer: core/excel-in (pure).
// Why: the unit's duty form had the two permanent office men as typed names. One left the strength and every paper after that
//   named him, with no warning (P-256). The map knows the text it writes, so it can say so.
// Covering test: test/pr215-old-texts.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { AppState } from '../model/state';
import type { CellMap } from './cellMapTypes';
import { oldKey, oldPeople, permsOf, type OldPerson } from './cellMapOldIndex';

/** A text cell of a map that names a man out of the strength. */
export interface GoneText {
  ref: string;
  /** The sheet when it is not the sheet of the map. */
  sheet?: string;
  /** The text the cell writes. */
  text: string;
  /** «ΘΑΝΟΣ ΜΙΧΑΗΛ»: last and first name in capitals. */
  name: string;
  /** The day he left, when the record has it. */
  since?: ISODate;
}

type NameIndex = { names: Map<string, OldPerson>; max: number };

/** The names of `people` in both orders; a key already taken keeps its first owner. */
function namesOf(people: { last: string; first: string; out?: { on?: string } }[]): NameIndex {
  const names = new Map<string, OldPerson>();
  for (const p of people) {
    if (!p.last || !p.first) continue;
    const entry = { label: upper(p.last + ' ' + p.first), ...(p.out ? { out: p.out } : {}) };
    for (const key of [oldKey(p.last + ' ' + p.first), oldKey(p.first + ' ' + p.last)])
      if (!names.has(key)) names.set(key, entry);
  }
  return { names, max: Math.min(6, Math.max(2, ...[...names.keys()].map((key) => key.split(' ').length))) };
}

/** The men out of the strength or deleted, minus any name a man who is still in also has. */
function leftIndex(s: Pick<AppState, 'people' | 'gone' | 'cadreList'>): NameIndex {
  const present = namesOf([...s.people.filter((p) => p.active), ...(s.cadreList || []).filter((c) => c.active)]);
  const left = namesOf([
    ...s.people.filter((p) => !p.active).map((p) => ({ last: p.last, first: p.first, out: { on: p.outOn } })),
    ...(s.gone || []).map((p) => ({ last: p.last, first: p.first, out: {} })),
    ...(s.cadreList || [])
      .filter((c) => !c.active)
      .map((c) => ({ last: c.last, first: c.first, out: { on: c.outOn } })),
  ]);
  for (const key of present.names.keys()) left.names.delete(key);
  return left;
}

/** The text cells of `map` that write a man who is out of the strength (the first one found in each cell). */
export function goneTexts(s: Pick<AppState, 'people' | 'gone' | 'cadreList'>, map: Pick<CellMap, 'slots'>): GoneText[] {
  const left = leftIndex(s);
  if (!left.names.size) return [];
  return map.slots.flatMap((slot) => {
    if (slot.t !== 'text' || !slot.text) return [];
    const hit = oldPeople(slot.text, left)[0];
    const since = hit?.out?.on as ISODate | undefined;
    return hit
      ? [
          {
            ref: slot.ref,
            ...(slot.sheet ? { sheet: slot.sheet } : {}),
            text: slot.text,
            name: hit.label || '',
            ...(since ? { since } : {}),
          },
        ]
      : [];
  });
}

/** The start of the warning: the export result offers «Άνοιξε τον χάρτη…» when it finds it. */
const GONE_WARNING = /^Το κελί \S+( «[^»]*»)? γράφει .+, που είναι εκτός δύναμης/;

/** True when a warning of an export is one of `goneWarnings`. */
export const goneWarned = (warning: string): boolean => GONE_WARNING.test(warning);

/**
 * One warning for each text cell that names a man out of the strength. It ends with the advice «Κάν' το «Μόνιμη θέση…»» only
 * when that button shows for the cell: the text is the name of the permanent person of a post (`settings.fixed`, `permsOf`).
 */
export function goneWarnings(
  s: Pick<AppState, 'people' | 'gone' | 'cadreList' | 'settings'>,
  map: Pick<CellMap, 'slots' | 'sheet'>,
): string[] {
  const perms = permsOf(s);
  return goneTexts(s, map).map(
    (g) =>
      'Το κελί ' +
      g.ref +
      (g.sheet && g.sheet !== map.sheet ? ' («' + g.sheet + '»)' : '') +
      ' γράφει ' +
      g.name +
      ', που είναι εκτός δύναμης' +
      (g.since ? ' από ' + dm(g.since) : '') +
      (perms.has(oldKey(g.text)) ? ". Κάν' το «Μόνιμη θέση…»" : ''),
  );
}

/**
 * The names of the maps whose text cells write one of `who` (still in the strength or not): the list the window «Εκτός
 * δύναμης…» shows before the save.
 */
export function formsNaming(maps: Pick<CellMap, 'name' | 'slots'>[], who: { last: string; first: string }[]): string[] {
  const names = namesOf(who);
  return maps
    .filter((map) =>
      map.slots.some((slot) => slot.t === 'text' && !!slot.text && oldPeople(slot.text, names).length > 0),
    )
    .map((map) => map.name);
}

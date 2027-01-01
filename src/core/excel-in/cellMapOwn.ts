// Own fields of the card in the cells of the map (stage 3c): the value, the name and the warning for a field that is gone.
//
// Purpose: `ownPartValue` (what an `of:` part writes of one person), `ownPartName` (the name of the part for the screen),
//   `goneFieldWarnings` / `goneFieldWarned` (the export's warning for a cell of a field that is hidden or not there).
// Does NOT: join the parts (cellMapCombo.ts) or read the fields from the settings (core/people/ownFields.ts).
// Owner layer: core/excel-in (pure).
// Why: a hidden field writes nothing, and an empty cell on a paper must never be silent. A man of an office below (pool)
//   has no values in this office, so his cells are empty without a warning.
// Covering test: test/of-s3c-map.test.ts.
import type { OwnField } from '../model/ownField';
import type { AppState } from '../model/state';
import { ownPaper } from '../people/ownValues';
import { isOwnPart, type CellMap, type ComboPart, type OwnPart } from './cellMapTypes';

const idOf = (part: OwnPart): string => part.slice(3);

/** The `of:` part of a field. */
export const ownPart = (f: Pick<OwnField, 'id'>): OwnPart => `of:${f.id}`;

/**
 * What an own part writes of one person: the words of a paper (`ownPaper`), '' when not set.
 * @param fields the fields shown for this kind of person (`fieldsFor`); another field gives ''
 * @param key `p:<pid>` or `c:<cid>`
 */
export function ownPartValue(part: OwnPart, fields: readonly OwnField[], key: string): string {
  const field = fields.find((f) => f.id === idOf(part));
  return field ? ownPaper(field, key) : '';
}

/** The name of the field of a part, also when it is hidden. */
export const ownPartName = (part: OwnPart, all: readonly OwnField[] = []): string =>
  all.find((f) => f.id === idOf(part))?.name || 'Πεδίο που δεν υπάρχει';

const GONE = 'δεν υπάρχει πια: ';

/** One warning for each own field of the map that is hidden or gone, with the number of its cells. */
export function goneFieldWarnings(s: Pick<AppState, 'ownFields'>, map: CellMap): string[] {
  const used = map.slots.flatMap((slot) => {
    if ((slot.t !== 'seat' && slot.t !== 'list') || !slot.parts) return [];
    const alone = slot.parts.length === 1;
    return [...new Set(slot.parts.filter(isOwnPart))].map((part: ComboPart & OwnPart) => ({ part, alone }));
  });
  return [...new Set(used.map((x) => x.part))].flatMap((part) => {
    const field = (s.ownFields || []).find((f) => f.id === idOf(part));
    if (field && !field.hidden) return [];
    const cells = used.filter((x) => x.part === part);
    const n = cells.length;
    const count = n === 1 ? '1 κελί' : n + ' κελιά';
    const what = cells.every((x) => x.alone)
      ? count + (n === 1 ? ' βγήκε κενό' : ' βγήκαν κενά')
      : 'λείπει από ' + count;
    const who = field ? 'Το πεδίο «' + field.name + '» ' : 'Ένα δικό σου πεδίο του χάρτη ';
    return [who + GONE + what + '.'];
  });
}

/** True when a warning of an export is one of `goneFieldWarnings`. */
export const goneFieldWarned = (warning: string): boolean =>
  (warning.startsWith('Το πεδίο «') || warning.startsWith('Ένα δικό σου πεδίο του χάρτη ')) && warning.includes(GONE);

// The composer «Συνδυασμός» of the panel «Τι γράφει από το άτομο» (PC.2): the pure part.
//
// Purpose: `Combo` (the parts in order, the form, the initial), the actions on it (`addPart`, `dropPart`, `movePart`,
//   `withFmt`), the ready forms with a sample (`fmtChoices`), the cell it makes (`comboSlot`), the combination a cell has
//   (`comboOfSlot`) and the sample line for the day (`sampleLine`).
// Does NOT: hold React state (ui/ComboField.tsx does) or know where the cell goes.
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: the screen and the tests must change a combination the same way; the value is core `comboText`, so the sample
//   is the text the export writes.
// Covering test: test/pc2-screen.test.ts.
import { comboFmts, fillFmt } from '../../../../core/reports/combo';
import type { AppState } from '../../../../core/model/state';
import type { Person } from '../../../../core/model/person';
import type { Cadre } from '../../../../core/model/cadreRecord';
import type { OwnField } from '../../../../core/model/ownField';
import type { ISODate } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import { seatMap } from '../../../../core/duty/indexes';
import { withPlaces } from '../../../../core/excel-in/cellMapBeds';
import {
  MAX_COMBO,
  cadreGet,
  comboPartOf,
  comboText,
  partName,
  personGet,
} from '../../../../core/excel-in/cellMapCombo';
import { ownPart } from '../../../../core/excel-in/cellMapOwn';
import { COMBO_PARTS, type ComboFields, type ComboPart, type MapSlot } from '../../../../core/excel-in/cellMap';

/** A combination as the panel keeps it. `fmt` missing = the first ready form. */
export interface Combo {
  parts: ComboPart[];
  fmt?: string;
  init: boolean;
  /** PG.2: bold letters in the cell. */
  bold?: boolean;
}

/** The parts a new combination starts with (the mockup: rank, specialty, last name, first name). */
export const START_COMBO: Combo = { parts: ['rank', 'spec', 'last', 'first'], init: false };

/**
 * The parts that can still be added (each may be used once): the fixed ones, then the own fields.
 * @param own the own fields shown for the kind of person of the cell (`fieldsFor`)
 */
export const freeParts = (combo: Combo, own: readonly OwnField[] = []): ComboPart[] =>
  [...COMBO_PARTS, ...own.map(ownPart)].filter((part) => !combo.parts.includes(part));

/** The combination with a part added at the end. */
export function addPart(combo: Combo, part: ComboPart): Combo {
  if (combo.parts.includes(part) || combo.parts.length >= MAX_COMBO) return combo;
  return withParts(combo, [...combo.parts, part]);
}

/** The combination without the part at place `i`; the last part stays (a combination is never empty). */
export const dropPart = (combo: Combo, i: number): Combo =>
  combo.parts.length > 1
    ? withParts(
        combo,
        combo.parts.filter((_p, at) => at !== i),
      )
    : combo;

/** The combination with the part at place `i` moved up (`by` -1) or down (+1). */
export function movePart(combo: Combo, i: number, by: -1 | 1): Combo {
  const j = i + by;
  if (j < 0 || j >= combo.parts.length) return combo;
  const parts = [...combo.parts];
  [parts[i], parts[j]] = [parts[j], parts[i]];
  return { ...combo, parts };
}

/** Another list of parts: a ready form follows the new count (`{1} ({2})`…); an own form stays as it is. */
function withParts(combo: Combo, parts: ComboPart[]): Combo {
  const ready = combo.fmt == null ? -1 : comboFmts(combo.parts.length).indexOf(combo.fmt);
  const fmt = ready >= 0 ? comboFmts(parts.length)[ready] : combo.fmt;
  return { ...combo, parts, ...(fmt == null ? {} : { fmt }) };
}

/** The same combination with the form `fmt` (`undefined` = the first ready form). */
export const withFmt = (combo: Combo, fmt: string | undefined): Combo => {
  const { fmt: _old, ...rest } = combo;
  return fmt == null ? rest : { ...rest, fmt };
};

/** True when the form is not one of the ready forms of this many parts: an own form. */
export const isOwnFmt = (combo: Combo): boolean =>
  combo.fmt != null && !comboFmts(combo.parts.length).includes(combo.fmt);

/** The ready forms with the text they make for the example parts `sample` (the form of «Μορφή»). */
export const fmtChoices = (combo: Combo, sample: Partial<Record<ComboPart, string>>) =>
  comboFmts(combo.parts.length).map((fmt) => ({
    fmt,
    text: fillFmt(
      fmt,
      combo.parts.map((part) => sample[part] ?? ''),
    ),
  }));

/** The name of each part, in the order of the combination: «1 · Βαθμός». `all` = every own field. */
export const partRows = (combo: Combo, all?: readonly OwnField[]): { part: ComboPart; text: string }[] =>
  combo.parts.map((part, i) => ({ part, text: i + 1 + ' · ' + partName(part, all) }));

/** The fields a cell gets from the combination. */
export const fieldsOf = (combo: Combo): ComboFields => ({
  parts: combo.parts,
  ...(combo.fmt ? { fmt: combo.fmt } : {}),
  ...(combo.init ? { init: true as const } : {}),
  ...(combo.bold ? { bold: true as const } : {}),
});

/** A cell of the map for the combination: `cell` is a seat or a list cell with a part; it gets the fields and the kept part. */
export function comboSlot(cell: MapSlot, combo: Combo | null): MapSlot {
  if (!combo || (cell.t !== 'seat' && cell.t !== 'list')) return cell;
  return { ...cell, part: comboPartOf(combo.parts, cell.t === 'seat'), ...fieldsOf(combo) } as MapSlot;
}

/** The combination a seat or list cell has, or null for a plain cell. */
export const comboOfSlot = (slot?: MapSlot): Combo | null =>
  slot && (slot.t === 'seat' || slot.t === 'list') && slot.parts?.length
    ? {
        parts: slot.parts,
        init: slot.init === true,
        ...(slot.fmt ? { fmt: slot.fmt } : {}),
        ...(slot.bold ? { bold: true } : {}),
      }
    : null;

/** The person the sample uses: the person of seat `k` on `date`, else the first soldier of the state. */
export function samplePerson(s: AppState, date: ISODate, k?: string): Person | undefined {
  const id = k ? s.guards[date]?.[k] : undefined;
  return (id != null ? seatMap(s).get(id) : undefined) ?? s.people[0];
}

/**
 * What each part writes of a soldier or a cadre member (only a cadre record has a ΗΚΑΙ row, `hk`).
 * @param s for the two places of the κάτοψη; without it they are empty
 */
function getOf(who: Person | Cadre, own: readonly OwnField[], s?: AppState): (part: ComboPart) => string {
  const cadre = 'hk' in who;
  const plain = cadre ? cadreGet(who, own) : personGet(who, own);
  return s ? withPlaces(s, cadre ? `c:${who.id}` : `p:${who.id}`, plain) : plain;
}

/**
 * The text the combination writes for the person (capitals, as the writer makes them); '' for nobody.
 * @param own the own fields shown for the kind of that person (`fieldsFor`)
 */
export const sampleText = (combo: Combo, who?: Person | Cadre, own: readonly OwnField[] = [], s?: AppState): string =>
  who ? upper(comboText({ ...fieldsOf(combo), parts: combo.parts }, getOf(who, own, s))) : '';

/** The example values of the parts of a person, for the ready forms of «Μορφή». */
export function sampleParts(
  who?: Person | Cadre,
  own: readonly OwnField[] = [],
  s?: AppState,
): Partial<Record<ComboPart, string>> {
  if (!who) return {};
  const get = getOf(who, own, s);
  return Object.fromEntries([...COMBO_PARTS, ...own.map(ownPart)].map((part) => [part, get(part)]));
}

// Combination cells of the template map: several parts of a person joined in ONE cell (PC.2, mockup C4).
//
// Purpose: `comboText` (the text of a combination for one person: the parts in order, the ready or own form of
//   `fillFmt`, the first name as an initial), `comboSlotText` (the text of a seat, cadre or list cell that has
//   `parts`), the reading of the optional fields (`asComboFields`), the stored form of a map (`storedMap`: `part: 'combo'`),
//   and the proposals a combination gives to the other cells of its column (`comboProps`).
// Does NOT: read a map from the settings (cellMapRead.ts calls `asComboFields`), draw anything, or know the forms of
//   Έντυπα: it only calls `fillFmt` / `comboFmts` of core/reports/combo.ts, so empty brackets go away the same way.
// Owner layer: core/excel-in (pure).
// Why: the export, the trial («Έλεγχος») and the sample on the picture must give the same text, so they all call
//   `comboText`. A version before PC.2 reads a seat cell by `part` alone and would write only that part: the stored
//   cell has `part: 'combo'`, which its reader does not know, so it refuses the whole map (the same way as with step 5).
//   The cell in memory keeps a real `part` (`comboPartOf`), so the checks that look at it (a cell with a name) still work.
// Covering test: test/pc2-combo.test.ts.
import { belowIndex } from '../org/pool';
import { comboFmts, fillFmt } from '../reports/combo';
import type { OwnField } from '../model/ownField';
import { listKey } from './cellMapLists';
import { ownPartName, ownPartValue } from './cellMapOwn';
import { refRC } from './cellMapShift';
import { personPart, cadrePart } from './cellMapSources';
import type { Cadre } from '../model/cadreRecord';
import type { Person } from '../model/person';
import { isPlacePart } from './cellMapBeds';
import {
  isComboPart,
  isNamePart,
  isOwnPart,
  isSeatPart,
  type CellMap,
  type ComboFields,
  type ComboPart,
  type FixedPart,
  type ListPart,
  type MapSlot,
  type SeatPart,
} from './cellMapTypes';

/** The Greek name of each fixed part of a combination, for the screen. */
export const COMBO_LABEL: Record<FixedPart, string> = {
  rank: 'Βαθμός',
  spec: 'Ο/Σ',
  last: 'Επώνυμο',
  first: 'Όνομα',
  father: 'Πατρώνυμο',
  asm: 'ΑΣΜ',
  phone: 'Τηλέφωνο',
  wpn: 'Αριθμός όπλου',
  room: 'Θάλαμος',
  si: 'Σ.Ι.',
  bed: 'Κρεβάτι',
  locker: 'Φοριαμός',
};
/** The most parts one combination may join. */
export const MAX_COMBO = 8;
/** The longest own form, in characters. */
export const MAX_FMT = 120;
/** The part a stored combination cell has, so that an older version refuses the map. */
export const COMBO_STORED = 'combo';

/**
 * The part a combination cell keeps in memory: the first part with a name in it, else the first part the kind of cell can
 * hold (a seat cannot hold a room), else the rank. It only decides how the checks see the cell.
 */
export function comboPartOf(parts: ComboPart[], seat: boolean): SeatPart | ListPart {
  const fixed = parts.filter((part): part is FixedPart => !isOwnPart(part));
  // own fields only: `own`, which no check takes for a rank or a name (stage 3c)
  if (!fixed.length) return 'own';
  return fixed.find(isNamePart) ?? (seat ? fixed.find(isSeatPart) : fixed[0]) ?? 'rank';
}

/** The name of a part for the screen; an own field by its name (`all` = every own field, also the hidden ones). */
export const partName = (part: ComboPart, all: readonly OwnField[] = []): string =>
  isOwnPart(part) ? ownPartName(part, all) : COMBO_LABEL[part];

/**
 * What a part writes of a person; '' when he has no such data. The two places of the κάτοψη come from `withPlaces`.
 * @param own the own fields shown for soldiers (`fieldsFor(s, 'p')`); a man of an office below writes none (a paper does not
 *   change because his values came up for the duty rules)
 */
export function personGet(person: Person, own: readonly OwnField[] = []): (part: ComboPart) => string {
  const shown = belowIndex(person.id) === null ? own : [];
  return (part) => {
    if (isOwnPart(part)) return ownPartValue(part, shown, 'p:' + person.id);
    if (isPlacePart(part)) return '';
    return part === 'room' ? (person.room != null ? String(person.room) : '') : personPart(person, part);
  };
}

/**
 * What a part writes of a cadre member (no room); the data a cadre record does not have is ''.
 * @param own the own fields shown for cadre (`fieldsFor(s, 'c')`)
 */
export function cadreGet(member: Cadre, own: readonly OwnField[] = []): (part: ComboPart) => string {
  return (part) => {
    if (isOwnPart(part)) return ownPartValue(part, own, 'c:' + member.id);
    return part === 'room' ? '' : cadrePart(member, part);
  };
}

/**
 * The text of a combination for one person. A missing part leaves no empty brackets or double separators (`fillFmt`).
 * `init` shortens the first name to its first letter and a dot («ΑΝΤΩΝΙΟΣ» → «Α.»).
 * @param spec the cell's `parts`, `fmt` (missing = the first ready form of that many parts) and `init`
 * @param get what each part writes of the person (`personGet`, `cadreGet`)
 */
export function comboText(spec: ComboFields & { parts: ComboPart[] }, get: (part: ComboPart) => string): string {
  const vals = spec.parts.map((part) => {
    const v = get(part).trim();
    return part === 'first' && spec.init && v ? v.slice(0, 1) + '.' : v;
  });
  return fillFmt(spec.fmt ?? comboFmts(spec.parts.length)[0], vals);
}

/** The text a cell with `parts` writes for the person (null = the cell goes out empty), or undefined for a plain cell. */
export function comboSlotText(slot: ComboFields, get: (part: ComboPart) => string): string | null | undefined {
  if (!slot.parts?.length) return undefined;
  return comboText({ ...slot, parts: slot.parts }, get) || null;
}

/** The sample line of the screen for a person: the same text the export writes (in capitals, as the writer makes them). */
export const comboSample = (
  spec: ComboFields & { parts: ComboPart[] },
  person: Person,
  own?: readonly OwnField[],
): string => comboText(spec, personGet(person, own));

/**
 * The combination fields of a stored cell.
 * @returns undefined when the cell has no `parts` (a plain cell); null when they cannot be read (the map is not used);
 *   else the checked fields
 */
export function asComboFields(x: Record<string, unknown>): ComboFields | null | undefined {
  if (x.parts == null) return undefined;
  const parts = x.parts;
  if (!Array.isArray(parts) || !parts.length || parts.length > MAX_COMBO || !parts.every(isComboPart)) return null;
  if (x.fmt != null && (typeof x.fmt !== 'string' || x.fmt.length > MAX_FMT)) return null;
  return {
    parts: parts as ComboPart[],
    ...(typeof x.fmt === 'string' && x.fmt ? { fmt: x.fmt } : {}),
    ...(x.init === true ? { init: true as const } : {}),
    ...(x.bold === true ? { bold: true as const } : {}),
  };
}

/** The cell of the map as it is stored: a combination cell has `part: 'combo'`, so an older version does not use the map. */
function storedSlot(slot: MapSlot): MapSlot {
  return (slot.t === 'seat' || slot.t === 'list') && slot.parts?.length
    ? ({ ...slot, part: COMBO_STORED } as unknown as MapSlot)
    : slot;
}

/** The map as it is saved in the settings (`storedSlot` for every cell); a map with no combination is the same object. */
export function storedMap(map: CellMap): CellMap {
  return map.slots.some((slot) => (slot.t === 'seat' || slot.t === 'list') && slot.parts?.length)
    ? { ...map, slots: map.slots.map(storedSlot) }
    : map;
}

/** The fields a cell takes over from a combination (nothing for a plain cell). */
export const comboFieldsOf = (slot: ComboFields): ComboFields =>
  slot.parts?.length
    ? {
        parts: slot.parts,
        ...(slot.fmt ? { fmt: slot.fmt } : {}),
        ...(slot.init ? { init: true as const } : {}),
        ...(slot.bold ? { bold: true as const } : {}),
      }
    : {};

/**
 * The proposals after a combination was put on `add` (mockup C4: «Η ίδια μορφή μπορεί να μπει σε όλη τη στήλη»): every open
 * proposal of the same column and sheet that holds a name of the same kind (a seat of any service, or a person of the same
 * list) takes the same parts, form and look. Answered cells and the other columns do not change.
 * @param props the open proposals
 * @param add the cells the user just put
 */
export function comboProps(props: MapSlot[], add: MapSlot[]): MapSlot[] {
  const source = [...add].reverse().find((slot) => (slot.t === 'seat' || slot.t === 'list') && slot.parts?.length);
  // a cell of own fields only is its own column: the name proposals keep their names
  if (!source || (source.t !== 'seat' && source.t !== 'list') || source.part === 'own') return props;
  const col = refRC(source.ref).c;
  const fields = comboFieldsOf(source);
  return props.map((prop) => {
    const same =
      prop.t === source.t &&
      (prop.t === 'seat' || prop.t === 'list') &&
      prop.sheet === source.sheet &&
      refRC(prop.ref).c === col &&
      isNamePart(prop.part) &&
      !prop.parts?.length &&
      (prop.t === 'seat' || (source.t === 'list' && listKey(prop) === listKey(source)));
    return same ? ({ ...prop, ...fields, part: source.part } as MapSlot) : prop;
  });
}

/** How many proposals `comboProps` would give a combination put in the cell `ref` (for the line under the composer). */
export function comboPropCount(props: MapSlot[], add: MapSlot[]): number {
  const after = comboProps(props, add);
  return after.filter((slot, i) => slot !== props[i]).length;
}

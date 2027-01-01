// Template map («Χάρτης προτύπου»): for a form of another unit the app keeps WHAT goes into EVERY cell.
//
// Purpose: the value of every map cell for a day (`mapValues`, `mapText`), which person of a list a cell takes
//   (`listRank`, `listCells`), the lists with more people than rows (`listsOver`) and the seats that have a person but
//   no cell (`seatsWithoutCell`). It re-exports the shapes (cellMapTypes.ts: `CellMap`, `MapSlot`, `RowOp`…) and the
//   reading from the settings (cellMapRead.ts: `cellMapsOf`, `cellMapFor`, `asRowOps`…), so this is the one path the
//   rest of the app imports.
// Does NOT: read or write a file (main/shared/forms/cellFill.ts does), find tables or read the words of a form, make a
//   map (the screens do), or give the value of a back page cell of the ΗΚΑΙ (main/shared/forms/cellBack.ts does).
// Owner layer: core/excel-in (pure).
// Why: the old paths read the words of the form again on every export and guessed where each value goes; a wrong guess
//   damaged the unit's form. The map is made once; the export writes only its cells, so the layout of the form (across,
//   down, two tables, the unit's own words) does not matter. A count cell uses the rules of hkRules.ts (the same numbers
//   as `hkaiCounts`); a seat cell holds the person of one service seat of the day (`guards[date][k]`); a text cell holds a
//   text of the form that changes with the day (the title with the date); a list cell holds the i-th person of a name
//   list (cellMapLists.ts: a state, the outs or the stayers of the day, a room). Row changes (a new duty, a new state
//   list, a duty of the form the unit does not have) are done on the output copy before the cells are written, so the
//   cells of the map are the places AFTER the changes and the unit's file never changes. An ΗΚΑΙ map also keeps the
//   headings the user answered on the screen (`heads`, cellMapHk.ts); they are for the screen only.
// Covering test: test/cell-map.test.ts, test/cell-map-hk.test.ts (headings, totals with own columns),
//   test/cell-map-lists.test.ts (name lists).
import type { WhoRef } from '../model/roomPlan';
import type { OwnField } from '../model/ownField';
import type { AppState } from '../model/state';
import { fieldsFor } from '../people/ownFields';
import { upper } from '../lib/text';
import type { ISODate } from '../lib/dates';
import { hkOn } from '../model/settingsAccess';
import { hkColsOf } from '../people/hkRows';
import { hkaiClassify } from '../duty/hkaiCount';
import { seatMap } from '../duty/indexes';
import { fillWords, type WordState } from '../forms/textWords';
import { buildLexicon } from './lexicon';
import { isBedSource, isPlacePart, placePart, withPlaces, bedLabel, type PlacePart } from './cellMapBeds';
import { isMorePart, listKey, listLabel, listRows, morePart, type ListRow } from './cellMapLists';
import { cadreGet, comboSlotText, personGet } from './cellMapCombo';
import { seatText } from './cellMapSeatWords';
import { cadreOn, cadrePart, cdOf, personPart } from './cellMapSources';
import { ownPartValue } from './cellMapOwn';
import {
  isNamePart,
  isOwnPart,
  type CellMap,
  type ComboFields,
  type ListPart,
  type MapSlot,
  type MultiFields,
  type SlotValue,
} from './cellMapTypes';
import { HkEngine, liveCol } from './hkRules';

export * from './cellMapTypes';
export * from './cellMapRead';

/**
 * The words a text cell may hold: `{date}` = 16/11/2026, `{dateLong}` = 16 ΝΟΕΜΒΡΙΟΥ 2026, `{weekday}` = Δευτέρα; and the
 * hours of the day (`dayTimes`: the change of that day wins over the weekday row): `{out}` = the start of the exits,
 * `{back}` = the return of the exits, `{backDn}` = the return of the ΔΝ of that day's exits (kept on the next day; all «HH:MM»).
 * P-213: `{unit1}` `{unit2}` `{unit3}` = the three unit lines of the settings, `{unitName}` = the unit name, `{commander}`
 * and `{sergeant}` = the signers (the text of the settings; the writer makes capitals).
 */
export const MAP_WORDS = [
  '{date}',
  '{dateLong}',
  '{weekday}',
  '{out}',
  '{back}',
  '{backDn}',
  '{unit1}',
  '{unit2}',
  '{unit3}',
  '{unitName}',
  '{commander}',
  '{sergeant}',
] as const;
/**
 * The text of a text cell for day `date`: every known word (`TEXT_WORDS`, core/forms/textWords.ts) becomes its value.
 * The writer makes capitals.
 * @param s the state, for the hours of the day (`rules`, `settings`, `dayPlan`); the duty and strength words need the whole state
 */
export function mapText(text: string, date: ISODate, s: WordState): string {
  return fillWords(text, date, s);
}

/**
 * Which person of a state list a list cell takes: the place of its number `i` among the numbers the state has in the
 * map, with no holes. When a cell of a list leaves the map or its row is deleted (i: 0, 2), the next cell takes the
 * 2nd person, not the 3rd, so no person is lost in the middle.
 * @returns the person index (from 0) for a list slot of `slots`
 */
export function listRank(slots: MapSlot[]): (slot: { state: string; i: number } & MultiFields) => number {
  const numbers = slots.reduce((byState, slot) => {
    if (slot.t === 'list') byState.set(listKey(slot), (byState.get(listKey(slot)) || new Set<number>()).add(slot.i));
    return byState;
  }, new Map<string, Set<number>>());
  const order = new Map([...numbers].map(([state, set]) => [state, [...set].sort((a, b) => a - b)] as const));
  return (slot) => Math.max(0, (order.get(listKey(slot)) || []).indexOf(slot.i));
}

/** What a list cell writes for the person `row`, who is number `n` (from 0) of his list. An empty text gives null. */
const listValue = (
  s: AppState,
  row: ListRow,
  slot: { part: ListPart } & ComboFields & MultiFields,
  n: number,
  own: readonly OwnField[],
): string | number | null => {
  // the places of the κάτοψη: a row of a list of beds has its own number, and nobody = empty
  const placeOf = (part: PlacePart): string => {
    if (part === 'bed' && row.bed !== undefined) return row.bed;
    return row.bed !== undefined && !row.who ? '' : placePart(s, row.who ?? `p:${row.p.id}`, part);
  };
  // a στέλεχος on a bed is a person of the list only in shape: his own fields are the ones of the cadre card
  const cadreOwn = row.who?.startsWith('c:') ? fieldsFor(s, 'c') : null;
  const plain = personGet(row.p, own);
  const combo = comboSlotText(slot, (part) => {
    if (isPlacePart(part)) return placeOf(part);
    return cadreOwn && isOwnPart(part) ? ownPartValue(part, cadreOwn, row.who!) : plain(part);
  });
  if (combo !== undefined) return combo && slot.tag && row.code ? combo + ' (' + row.code + ')' : combo;
  const { part } = slot;
  // a level with nobody writes only what is its own: the number, the place in the list and its state
  if (row.bed !== undefined && !row.who && part !== 'bed' && part !== 'note' && part !== 'aa') return null;
  const value = isPlacePart(part) ? placeOf(part) : isMorePart(part) ? morePart(row, part, n) : personPart(row.p, part);
  if (value === '') return null;
  // PC.3: the code of his state after the name («ΣΤΡ ΑΛΦΑ (ΝΟΣ)»)
  return slot.tag && row.code && isNamePart(part) ? value + ' (' + row.code + ')' : value;
};

const isValueSlot = (slot: MapSlot): slot is Exclude<MapSlot, { t: 'back' }> => slot.t !== 'back';

/**
 * The value of every cell of the map for day `date`, in the order of the slots. The cells of the back page of the ΗΚΑΙ
 * are left out: main gives their values (main/shared/forms/cellBack.ts).
 * A seat with no person gives null (the cell is emptied). Text is given as the app holds it; the writer makes capitals.
 */
export function mapValues(s: AppState, date: ISODate, map: CellMap): SlotValue[] {
  let engine: HkEngine | null = null;
  // the classification of the whole unit is made once, and only when the map has a count cell
  const counts = (): HkEngine => {
    engine ||= new HkEngine(
      hkaiClassify(s, date),
      buildLexicon({ lists: s.settings.lists }),
      hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {},
      map.slots.flatMap((slot) => (slot.t === 'count' ? [slot.row] : [])),
    );
    return engine;
  };
  const personById = seatMap(s);
  const seats = s.guards[date] || {};
  // the people of a list are found once per list, in the order of `listRows`
  const lists = new Map<string, ListRow[]>();
  const inList = (state: string): ListRow[] => {
    if (!lists.has(state)) lists.set(state, listRows(s, date, state));
    return lists.get(state)!;
  };
  const rank = listRank(map.slots);
  const phase = map.phase || s.settings.phase;
  const ownCols = hkColsOf(s.settings.lists);
  // «Δικά μου πεδία» of the cards: a hidden or gone field writes nothing (`goneFieldWarnings` says it)
  const soldierOwn = fieldsFor(s, 'p');
  const cadreOwn = fieldsFor(s, 'c');
  return map.slots.filter(isValueSlot).map((slot) => {
    const at = { sheet: slot.sheet || map.sheet, ref: slot.ref };
    if (slot.t === 'count') {
      // a total of a whole group also counts the own columns the unit added after the map was saved
      const n = counts().count(slot.row, liveCol(slot.col, ownCols));
      return { ...at, value: n || (slot.zero ? 0 : null) };
    }
    if (slot.t === 'text') return { ...at, value: mapText(seatText(slot, s.settings, phase), date, s) };
    if (slot.t === 'list') {
      const n = rank(slot);
      const row = inList(listKey(slot))[n];
      const value = row ? listValue(s, row, slot, n, soldierOwn) : null;
      return { ...at, value, ...boldOf(slot, value) };
    }
    const cd = cdOf(slot.k);
    if (cd != null) {
      // a cadre duty of the day (`cd:<serviceId>`): nobody on it = the old text of the form must not stay
      const member = cadreOn(s, date, cd);
      const who: WhoRef | null = member ? `c:${member.id}` : null;
      const text =
        member &&
        (comboSlotText(slot, withPlaces(s, who!, cadreGet(member, cadreOwn))) ??
          (isPlacePart(slot.part) ? placePart(s, who!, slot.part) : cadrePart(member, slot.part)));
      return { ...at, value: text || null, ...boldOf(slot, text) };
    }
    const person = seats[slot.k] != null ? personById.get(seats[slot.k] as number) : undefined;
    const text =
      person &&
      (comboSlotText(slot, withPlaces(s, `p:${person.id}`, personGet(person, soldierOwn))) ??
        (isPlacePart(slot.part) ? placePart(s, `p:${person.id}`, slot.part) : personPart(person, slot.part)));
    return { ...at, value: text || null, ...boldOf(slot, text) };
  });
}

/** `{ bold: true }` for a combination cell with bold letters that has a value (PG.2); nothing else. */
const boldOf = (slot: { bold?: true }, text: unknown): { bold?: true } => (slot.bold && text ? { bold: true } : {});

/**
 * The rows each list has in the map: the different numbers `i` of its cells with a name. A list with no name column at
 * all counts the numbers of all its cells.
 */
export function listCells(slots: MapSlot[]): Map<string, Set<number>> {
  const rowsOf = (named: boolean) =>
    slots.reduce(
      (rows, slot) =>
        slot.t === 'list' && (!named || isNamePart(slot.part))
          ? rows.set(listKey(slot), (rows.get(listKey(slot)) || new Set<number>()).add(slot.i))
          : rows,
      new Map<string, Set<number>>(),
    );
  const named = rowsOf(true);
  return new Map([...rowsOf(false)].map(([state, rows]) => [state, named.get(state) || rows]));
}

/**
 * The lists that have more people on day `date` than rows in the map. The export reports them: a person the form has
 * no row for is not hidden: `left` says who it is. A cell with no name in it (rank, room, α/α…) does not count as a row.
 */
export function listsOver(
  s: AppState,
  date: ISODate,
  map: CellMap,
): { state: string; label: string; people: number; cells: number; left: string[] }[] {
  return [...listCells(map.slots)]
    .map(([state, rows]) => {
      const all = listRows(s, date, state);
      return {
        state,
        label: isBedSource(state) ? bedLabel(state, s) : listLabel(state),
        people: all.length,
        cells: rows.size,
        // the names the form has no row for (P-128): last name and first initial, in capitals
        left: all
          .slice(rows.size)
          .map(({ p, bed }) =>
            p.last ? upper(p.last + (p.first ? ' ' + p.first.slice(0, 1) + '.' : '')) : (bed ?? ''),
          ),
      };
    })
    .filter((list) => list.people > list.cells);
}

/**
 * The seats (of `keys`, the seats of the phase) that have a person on day `date` but no cell for the name in the map.
 * The export reports them; it does not hide a person the form has no place for. A cell for the rank alone does not count.
 */
export function seatsWithoutCell(s: AppState, date: ISODate, map: CellMap, keys: string[]): string[] {
  const named = new Set([
    ...(map.skip || []),
    ...map.slots.flatMap((slot) => (slot.t === 'seat' && isNamePart(slot.part) ? [slot.k] : [])),
  ]);
  const personById = seatMap(s);
  const seats = s.guards[date] || {};
  return keys.filter((k) => seats[k] != null && personById.has(seats[k] as number) && !named.has(k));
}

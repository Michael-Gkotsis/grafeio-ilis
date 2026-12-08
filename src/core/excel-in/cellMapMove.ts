// «Το αρχείο άλλαξε» (template map, step 4a; Michael 4/12): the map of a form on the changed file of the unit.
//
// Purpose: the unit changed its form in Excel, so the file has another sha1 and no map. The app keeps a copy of the
//   file as it was when the map was saved (main/shared/forms/cellMapKeep.ts); here the copy is compared with the new file.
//   `priorMaps` = the finished maps of the same form (same file name, or a saved copy of it) for another content of the file, latest first.
//   `sameForm` = the fixed texts, the formulas and the merges are the same in the same cells (only what the app writes
//     changed, for example yesterday's names): the map applies as it is.
//   `moveMap` = the map for the new file (never `done`: the user sees it and saves it) and what happened to every
//     cell: same place, other place, not found.
//   `movePlan` (where every cell of the old form is on the new one, and the changes of the map written again) is in
//     cellMapPlan.ts and is exported again from here.
// Does NOT: write a file or save a map: the result is a draft for the screen «Χάρτης…».
// Owner layer: core/excel-in (pure).
// Why: what is not found with certainty is not carried; the screen asks again. An ΗΚΑΙ heading is carried only when the
//   new cell has the same text; a cell is never carried onto a formula or into a merge.
//   Ported from main (#596, src/shared/cellMapMove.ts).
// Covering test: test/cell-map-move.test.ts.
import type { Phase } from '../model/duty';
import { upperKey } from '../lib/text';
import { cellMapsOf, type CellMap, type MapHead, type MapSlot } from './cellMap';
import { LETTER, normText, type MoveSheet } from './cellMapAlign';
import { isLabel } from './cellMapHk';
import { hkDraftOf, hkSlots } from './cellMapHkDraft';
import { dataCells, plainSlots, type MapCells, type MovePlan } from './cellMapPlan';
import { rcRef } from './cellMapShift';
import { liveGrow } from './cellMapSide';

export type { MoveSheet } from './cellMapAlign';

export { movePlan, type MovePlan } from './cellMapPlan';

const sameName = (a: string, b: string): boolean => upperKey(a) === upperKey(b);

/**
 * The finished maps of the same form for another content of the file, latest first. The same form = the same file name,
 * or a file the app made from it with «Αποθήκευση αντιγράφου ως…» (`CellMap.copies`, P-180): then any name does.
 * @param name the file name of the form without its extension (compared with no case and no accents)
 * @param hash sha1 of the file as it is now: its own map is not a prior map
 * @param phase the services form (each phase has its own map); not used for the ΗΚΑΙ
 */
export function priorMaps(
  settings: { cellMaps?: unknown } | undefined,
  kind: CellMap['kind'],
  name: string,
  hash: string,
  phase?: Phase,
): CellMap[] {
  return cellMapsOf(settings)
    .filter(
      (m) =>
        m.done &&
        m.kind === kind &&
        m.hash !== hash &&
        (sameName(m.name, name) || !!m.copies?.includes(hash)) &&
        (kind !== 'services' || m.phase === phase),
    )
    .reverse();
}

/**
 * The map with the file `hash` noted as a copy of its own file (`CellMap.copies`). The file of the map itself is not noted.
 * @param hash sha1 (hex) of the file «Αποθήκευση αντιγράφου ως…» wrote
 */
export function withCopy(map: CellMap, hash: string): CellMap {
  if (hash === map.hash || map.copies?.includes(hash)) return map;
  return { ...map, copies: [...(map.copies || []), hash] };
}

/**
 * The same form: every text with a letter (outside the cells of the map), every formula and every merge is in the same
 * cell. Then the map of the earlier file applies to the new file as it is.
 */
export function sameForm(old: MoveSheet, now: MoveSheet, m: MapCells): boolean {
  const skip = new Set(dataCells(old, m).map((cell) => rcRef(cell.r, cell.c)));
  const key = (sheet: MoveSheet): string => {
    const fx = new Set(sheet.fx);
    const labels = Object.entries(sheet.texts)
      .filter(([ref, text]) => !skip.has(ref) && !fx.has(ref) && LETTER.test(text))
      .map(([ref, text]) => ref + '=' + normText(text))
      .sort();
    return JSON.stringify([labels, [...sheet.fx].sort(), [...(sheet.kids || [])].sort()]);
  };
  return key(old) === key(now);
}

/** The map for the new file and what happened to every cell of the old map. */
export interface MoveRes {
  /** Always `done: false`. */
  map: CellMap;
  /** Cells in the same place. */
  same: number;
  /** Cells found in another place (the new place). */
  moved: string[];
  /** Cells not found (the old place). */
  lost: { ref: string; slot: MapSlot }[];
  /** ΗΚΑΙ: the texts of the headings not found. */
  heads: string[];
}

const ruleOf = (slot: MapSlot): string => JSON.stringify({ ...slot, ref: '', sheet: '' });
const sameRule = (a: MapSlot, b: MapSlot): boolean =>
  a.t === 'count' && b.t === 'count'
    ? JSON.stringify([a.row, a.col]) === JSON.stringify([b.row, b.col])
    : ruleOf(a) === ruleOf(b);

/** The cells and headings of a moved map, before the count of what happened. */
interface Carried {
  slots: MapSlot[];
  heads: MapHead[];
  headsLost: string[];
}

/** ΗΚΑΙ: a heading goes only onto the same text; the count cells come again from the headings that were found. */
function carryHk(
  m: CellMap,
  plan: MovePlan,
  old: MoveSheet,
  now: MoveSheet,
  go: (ref: string) => string | null,
): Carried {
  // `old` here is the old sheet AFTER the changes of the map: the headings count those places
  const draft = hkDraftOf(m, old);
  const tried = draft.heads.map((head) => {
    const to = plan.at(head.ref);
    const was = normText(old.texts[head.ref]);
    return to && was && normText(now.texts[to]) === was
      ? { head: { ...head, ref: to } }
      : { lost: old.texts[head.ref] || head.ref };
  });
  const heads = tried.flatMap((x) => (x.head ? [x.head] : []));
  const own = draft.own.flatMap((slot): MapSlot[] => {
    const to = go(slot.ref);
    // a count cell said one by one is not carried onto a label
    return to && !(slot.t === 'count' && isLabel(now.texts[to])) ? [{ ...slot, ref: to }] : [];
  });
  const off = draft.off.flatMap((ref) => plan.at(ref) || []);
  return {
    slots: hkSlots({ heads, own, off, skip: draft.skip, zero: draft.zero }, now),
    heads,
    headsLost: tried.flatMap((x) => (x.lost ? [x.lost] : [])),
  };
}

/**
 * The map on the new file.
 * @param old the old sheet as it is in the kept copy (before the row changes)
 * @param now the new sheet AFTER the row changes of the plan (`plan.ops`)
 * @param hash sha1 of the new file
 * @param oldNow the old sheet AFTER the changes of the map (an ΗΚΑΙ with new rows or columns: its headings count those
 *   places); without it = `old`
 * @param gone other sheets of the file that changed or are missing (step 5): the cells of the map there are not
 *   carried, the user says them again
 */
export function moveMap(
  m: CellMap,
  plan: MovePlan,
  old: MoveSheet,
  now: MoveSheet,
  hash: string,
  oldNow: MoveSheet = old,
  gone: ReadonlySet<string> = new Set(),
): MoveRes {
  // a cell with a formula or inside a merge is never written
  const closed = new Set([...now.fx, ...(now.kids || [])]);
  const go = (ref: string): string | null => {
    const to = plan.at(ref);
    return to && !closed.has(to) ? to : null;
  };
  const other = m.slots.filter((slot) => slot.sheet && !gone.has(slot.sheet));
  const sideLost = m.slots.filter((slot) => slot.sheet && gone.has(slot.sheet));
  const carried: Carried =
    m.kind === 'hkai'
      ? carryHk(m, plan, oldNow, now, go)
      : {
          slots: plainSlots(m).flatMap((slot): MapSlot[] => {
            const to = go(slot.ref);
            return to ? [{ ...slot, ref: to }] : [];
          }),
          heads: m.heads || [],
          headsLost: [],
        };
  const byRef = new Map(carried.slots.map((slot): [string, MapSlot] => [slot.ref, slot]));
  const fate = plainSlots(m).map((slot) => {
    const to = plan.at(slot.ref);
    const landed = to ? byRef.get(to) : undefined;
    return { slot, to: to && landed && sameRule(slot, landed) ? to : null };
  });
  const slots = [...carried.slots, ...other];
  const grow = liveGrow(m.grow, slots);
  const map: CellMap = {
    id: m.id,
    kind: m.kind,
    ...(m.phase ? { phase: m.phase } : {}),
    name: m.name,
    sheet: m.sheet,
    hash,
    done: false,
    slots,
    ...(m.skip?.length ? { skip: m.skip } : {}),
    ...(plan.ops.length ? { ops: plan.ops } : {}),
    ...(carried.heads.length ? { heads: carried.heads } : {}),
    ...(grow.length ? { grow } : {}),
  };
  return {
    map,
    same: fate.filter((x) => x.to === x.slot.ref).length + other.length,
    moved: fate.flatMap((x) => (x.to && x.to !== x.slot.ref ? [x.to] : [])),
    lost: [
      ...fate.flatMap((x) => (x.to ? [] : [{ ref: x.slot.ref, slot: x.slot }])),
      ...sideLost.map((slot) => ({ ref: slot.ref + ' («' + slot.sheet + '»)', slot })),
    ],
    heads: carried.headsLost,
  };
}

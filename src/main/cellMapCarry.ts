// «Το αρχείο άλλαξε» (template map, step 4a), main side: the map of the earlier form of a file, on the file as it is now.
//
// Purpose: when the unit's file has no finished map but an earlier content of it had one (same file name, and the app
//   has its kept copy, shared/forms/cellMapKeep.ts):
//   `mapSource` tells the export which file and map to fill: the new file with the map it had when it is the same form,
//     else the kept copy with its map (and a warning), until the user saves the map of the new file;
//   `carryMap` gives the screen «Χάρτης…» the earlier map moved onto the new file and what was found where;
//   `withMoved` puts that into the model of the screen.
// Does NOT: save a map or write a file: the moved map is a draft the user sees and saves. The comparison itself is pure
//   (core/excel-in/cellMapMove.ts).
// Owner layer: main (architecture).
// Why: a unit changes its form in Excel every few weeks; the export must not stop then, and the user must not build
//   the map again. Michael 4/12. Ported from main (#596, src/main/cellMapModel.ts).
// Covering test: test/cell-map-move.test.ts, test/cell-map-moved-screen.test.ts.
import type { AppState } from '../core/model/state';
import type { Phase } from '../core/model/duty';
import { cellMapFor, type CellMap, type MapSlot } from '../core/excel-in/cellMap';
import { mapServices, rcRef, slotLabel, type MapModel, type MapMoved } from '../core/excel-in/cellMapEdit';
import { colText, rowText } from '../core/excel-in/cellMapHkDraft';
import { moveMap, movePlan, priorMaps, sameForm, type MovePlan } from '../core/excel-in/cellMapMove';
import type { SheetModel } from '../core/excel-in/sheetModel';
import { sheetText, visibleSheets } from './cellMapSheet';
import { RowOpError, rowOpsBuffer } from './shared/forms/cellEdit';
import { tplHash } from './shared/forms/cellFill';
import { keepCopy, keptCopy } from './shared/forms/cellMapKeep';

/** A finished map of an earlier content of the file, with the kept copy of that file. */
export interface Prior {
  map: CellMap;
  copy: Buffer;
}

/** What the screen gets when the file changed. */
export interface Carried {
  /** The map for the new file: the same map when the form is the same, else the moved one (never `done`). */
  saved: CellMap | null;
  moved?: MapMoved;
  /** The earlier form as it went out (after its row changes), for the picture «Όπως ήταν». */
  old?: Buffer;
  oldSheet?: string;
}

/**
 * The latest finished map of the same form (same file name, another content) whose copy the app has.
 * @param dir the folder «Πρότυπα εντύπων»; without it nothing is carried
 */
export async function priorKept(
  dir: string | undefined,
  s: AppState,
  at: { kind: CellMap['kind']; name: string; hash: string; phase?: Phase },
): Promise<Prior | null> {
  if (!dir) return null;
  // ordered: the latest map first; the first one with a copy wins
  for (const map of priorMaps(s.settings, at.kind, at.name, at.hash, at.phase)) {
    const copy = await keptCopy(dir, map.hash);
    if (copy) return { map, copy };
  }
  return null;
}

/** What the app wrote into a cell of the map, for the list «δεν βρέθηκαν». */
function whatOf(s: AppState, m: CellMap): (slot: MapSlot) => string {
  const svcs = m.kind === 'services' ? mapServices(s, m.phase || s.settings.phase || 'sven') : [];
  return (slot) =>
    slot.t === 'count'
      ? rowText(slot.row, s.settings) + ' × ' + colText(slot.col, s.settings)
      : slotLabel(slot, svcs, m.slots);
}

/**
 * The sheet of the new file for the map: the one the user asked for, else the sheet with the name of the map, else
 * (the sheet was renamed) the only sheet, or the one that is the same form. The export and the screen pick the same way.
 */
function sheetFor(
  sheets: SheetModel[],
  oldSheet: SheetModel | undefined,
  m: CellMap,
  want?: string,
): SheetModel | undefined {
  const named = sheets.find((sheet) => sheet.name === (want || m.sheet));
  if (named || want) return named;
  if (sheets.length === 1) return sheets[0];
  return oldSheet && sheets.find((sheet) => sameForm(sheetText(oldSheet), sheetText(sheet), m));
}

/** `data` with the row changes done; `data` itself when the file does not accept them. */
async function withOps(data: Buffer, sheet: string, m: CellMap): Promise<Buffer> {
  try {
    return await rowOpsBuffer(data, sheet, m.ops || []);
  } catch (e) {
    if (!(e instanceof RowOpError)) throw e;
    return data;
  }
}

/**
 * The plan and the new sheet after the row changes of the plan. When the new file does not accept the row changes (for
 * example the row has a formula now), only the cells are carried: the user does the row changes again.
 */
async function planOn(
  src: Buffer,
  oldSheet: SheetModel,
  sheet: SheetModel,
  m: CellMap,
): Promise<{ plan: MovePlan; after: SheetModel }> {
  const plan = movePlan(sheetText(oldSheet), sheetText(sheet), m);
  if (!plan.ops.length) return { plan, after: sheet };
  try {
    const changed = await visibleSheets(await rowOpsBuffer(src, sheet.name, plan.ops));
    return { plan, after: changed.find((x) => x.name === sheet.name) || sheet };
  } catch (e) {
    if (!(e instanceof RowOpError)) throw e;
    return { plan: movePlan(sheetText(oldSheet), sheetText(sheet), m, 0), after: sheet };
  }
}

/**
 * The earlier map on the new file, for the screen.
 * @param src the bytes of the file as it is now
 * @param sheets its visible sheets
 * @param hash sha1 of `src`
 * @param want the sheet the user said the map goes to («Μετάφερε τον χάρτη σε αυτό το φύλλο»)
 */
export async function carryMap(
  prior: Prior,
  src: Buffer,
  sheets: SheetModel[],
  s: AppState,
  hash: string,
  want?: string,
): Promise<Carried> {
  const m = prior.map;
  const what = whatOf(s, m);
  const mine = m.slots.filter((slot) => !slot.sheet);
  const was = mine.map((slot) => slot.ref);
  const oldSheet = (await visibleSheets(prior.copy)).find((sheet) => sheet.name === m.sheet);
  const sheet = sheetFor(sheets, oldSheet, m, want);
  const old = await withOps(prior.copy, m.sheet, m);
  if (!oldSheet || !sheet) {
    const lost = mine.map((slot) => ({ ref: slot.ref, what: what(slot) }));
    const opsLost = (m.ops || []).length;
    const moved: MapMoved = { same: 0, moved: [], lost, heads: [], opsLost, rows: [], cols: [], was, gone: m.sheet };
    return { saved: null, moved, old, oldSheet: m.sheet };
  }
  if (sameForm(sheetText(oldSheet), sheetText(sheet), m)) return { saved: { ...m, hash, sheet: sheet.name } };
  const { plan, after } = await planOn(src, oldSheet, sheet, m);
  const res = moveMap(m, plan, sheetText(oldSheet), sheetText(after), hash);
  const moved: MapMoved = {
    same: res.same,
    moved: res.moved,
    lost: res.lost.map((x) => ({ ref: x.ref, what: what(x.slot) })),
    heads: res.heads,
    opsLost: plan.opsLost,
    rows: plan.rows,
    cols: plan.cols.map((c) => rcRef(1, c).replace(/\d+$/, '')),
    was,
  };
  return { saved: { ...res.map, sheet: sheet.name }, moved, old, oldSheet: m.sheet };
}

/**
 * What the screen says about the move: only on the sheet of the map (on another sheet of the file it means nothing);
 * when the sheet of the map was not found (`gone`), on every sheet, until the user says where the map goes.
 * @param own the new file already has a draft of the user: then he has seen the new places (`seen`)
 */
export function withMoved(
  model: MapModel,
  carried: Carried | null,
  own: boolean,
): { model: MapModel; old?: Buffer; oldSheet?: string } {
  const moved = carried?.moved;
  if (!moved || (moved.gone ? own : model.sheet !== model.saved?.sheet)) return { model };
  return {
    model: { ...model, moved: own ? { ...moved, seen: true } : moved },
    ...(carried.old ? { old: carried.old, oldSheet: carried.oldSheet } : {}),
  };
}

/**
 * With which file and which map the export fills the form of the unit:
 * `{}` = as always (the file has a finished map, or no earlier content of it has one);
 * `{ map }` = the same form saved again: the new file with the map it had;
 * `{ copy, warn }` = the form changed: the kept copy with its map, and the export says so.
 */
export interface MapSource {
  map?: CellMap;
  copy?: Buffer;
  warn?: string;
}

// the sheet of the new file that is the same form as the earlier one ('' = none), by maps and file: the export of a
// ΠΣΚ and the automatic refresh ask again and again for the same file
const sameSeen = new Map<string, string>();

async function sameSheet(prior: Prior, buf: Buffer, hash: string): Promise<string> {
  const m = prior.map;
  const key = [m.id, m.hash, m.slots.length, (m.ops || []).length, hash].join(':');
  const seen = sameSeen.get(key);
  if (seen !== undefined) return seen;
  const oldSheet = (await visibleSheets(prior.copy)).find((sheet) => sheet.name === m.sheet);
  const sheet = oldSheet && sheetFor(await visibleSheets(buf), oldSheet, m);
  const same = oldSheet && sheet && sameForm(sheetText(oldSheet), sheetText(sheet), m) ? sheet.name : '';
  if (sameSeen.size > 50) sameSeen.clear();
  sameSeen.set(key, same);
  return same;
}

/**
 * @param dir the folder «Πρότυπα εντύπων»
 * @param name the file name of the form without its extension
 * @param buf the unit's file as it is now
 * @param phase the services form; not used for the ΗΚΑΙ
 */
export async function mapSource(
  dir: string,
  name: string,
  buf: Buffer,
  s: AppState,
  kind: CellMap['kind'],
  phase?: Phase,
): Promise<MapSource> {
  const hash = tplHash(buf);
  const own = cellMapFor(s.settings, kind, hash, phase);
  if (own?.done) {
    // a finished map from an older version has no copy yet: the first export keeps it
    try {
      await keepCopy(dir, hash, buf);
    } catch {
      /* without a copy the map fills as always */
    }
    return {};
  }
  const prior = await priorKept(dir, s, { kind, name, hash, phase });
  if (!prior) return {};
  const same = own ? '' : await sameSheet(prior, buf, hash);
  if (same) return { map: { ...prior.map, hash, sheet: same } };
  const warn =
    'Το αρχείο «' +
    name +
    '» άλλαξε. Η εφαρμογή έβγαλε το έντυπο όπως ήταν πριν από την αλλαγή. Για να δεις τι άλλαξε, πάτα «Χάρτης…» στις Ρυθμίσεις › Αρχεία Excel.';
  return { copy: prior.copy, warn };
}

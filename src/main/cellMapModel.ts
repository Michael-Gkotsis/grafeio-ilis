// The main side of the screen «Χάρτης…» of a form of another unit (services, and the ΗΚΑΙ).
//
// Purpose: `mapModelOf` reads the unit's file and gives the screen the texts of the cells (after the row changes of the
//   map, shared/forms/cellEdit.ts), the proposals of the old list detection and the saved map; `draftMap` checks a draft as the settings reader will check it; `mapTry` fills a copy
//   in memory for a real day with the code of the export (`fillWithMap`). `hkModelOf` is the model for an ΗΚΑΙ form (step 3,
//   core/excel-in/cellMapHk.ts): the texts, the cells inside merges and the headings the app reads, after the new rows
//   and columns of the map («Πρόσθεσε στο έντυπο», step 4b, shared/forms/cellGrow.ts). `mapCopy` = the unit's form with
//   the changes of the map, for «Αποθήκευση αντιγράφου ως…».
//   «Το αρχείο άλλαξε» (step 4a): when the file has no finished map but an earlier content of it had one, the model has
//   as `saved` that map moved onto the new file and in `moved` what was found where (cellMapCarry.ts).
// Does NOT: write the unit's file (it only reads it), save a map (the command `setCellMap` does) or draw the picture of
//   the sheet (features/forms/cellMapIpc.ts asks the print layout for it).
// Owner layer: main (architecture).
// Why: ported from main (#585, src/main/cellMapModel.ts). The trial uses the export code, so what the screen shows is
//   what the export writes.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-rows.test.ts (row changes), test/cell-map-hk.test.ts (ΗΚΑΙ),
//   test/cell-map-move.test.ts («Το αρχείο άλλαξε»), test/cell-map-grow.test.ts (new rows and columns, the copy).
import type { AppState } from '../core/model/state';
import type { Phase } from '../core/model/duty';
import { stateOn } from '../core/duty/posts';
import { buildLexicon } from '../core/excel-in/lexicon';
import { asRowOps, cellMapFor, cellMapsOf, type CellMap, type RowOp } from '../core/excel-in/cellMap';
import {
  copiedRows,
  phasePosts,
  refRC,
  type MapModel,
  type MapSaveReq,
  type MapTryReq,
} from '../core/excel-in/cellMapEdit';
import { crossCells, proposeHeads } from '../core/excel-in/cellMapHk';
import { proposeSvc } from '../core/excel-in/cellMapPropose';
import { detectSvc, matchSvc, svcTargets, type SvcSheet } from '../core/excel-in/listSvc';
import type { SheetModel } from '../core/excel-in/sheetModel';
import type { StoredCellMap } from '../core/model/cellMapStore';
import { carryMap, priorKept, withMoved } from './cellMapCarry';
import { cellTexts, mergeSpans, sheetText, visibleSheets } from './cellMapSheet';
import { xlsxBuffer } from './tplAdapt';
import { pickProfile, profileSheet } from './tplLists';
import { rowOpsBuffer, rowOpsRun } from './shared/forms/cellEdit';
import { fillWithMap, tplHash, type MapFilled } from './shared/forms/cellFill';

const baseName = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.xls[xm]?$/i, '');

/** What the two model readers give: the model, the bytes for the picture, and the earlier form when the file changed. */
export interface ModelRead {
  model: MapModel;
  buf: Buffer;
  old?: Buffer;
  oldSheet?: string;
}

/** What `readSheets` needs to pick the sheet of the map. */
interface PickCtx {
  s: AppState;
  saved: CellMap | null;
  /** The old «Αντιστοίχιση…» of this file (when there is one): its answers become proposals. */
  profile: ReturnType<typeof pickProfile>[number] | null;
  lex: ReturnType<typeof buildLexicon>;
}

/**
 * The visible sheets of `data` and the sheet of the map: `name` when the file has it, then the sheet of the saved map,
 * then of the saved list mapping, then the first sheet with a service list, then the first visible sheet.
 * @throws when the file has no visible sheet
 */
async function readSheets(data: Buffer, ctx: PickCtx, name?: string) {
  const sheets = await visibleSheets(data);
  if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  const { saved, profile, lex } = ctx;
  const hit = profile ? profileSheet(sheets, profile, 'services', ctx.s) : null;
  const pick =
    (name && sheets.find((sheet) => sheet.name === name)) ||
    (saved && sheets.find((sheet) => sheet.name === saved.sheet)) ||
    hit?.sheet ||
    sheets.find((sheet) => detectSvc(sheet, { lex })) ||
    sheets[0];
  return { sheets, hit, pick };
}

/**
 * The model of the screen for `file`. The texts, the proposals and the returned bytes are of the form AFTER the row
 * changes; the hash stays the one of the unit's file.
 * @param phase the services form the map is for (each phase has other seats)
 * @param want the sheet the user picked; without it see `readSheets`
 * @param ops the row changes of the draft (the screen sends them after each change); without them the ones of the
 *   saved map of the sheet
 * @param keepDir the folder «Πρότυπα εντύπων»: with it, a file with no finished map gets the map of its earlier
 *   content, moved onto it («Το αρχείο άλλαξε», cellMapCarry.ts). Only at the first open: with `ops` the screen
 *   already has its draft.
 * @param moveTo the user asked «Μετάφερε τον χάρτη σε αυτό το φύλλο» (the sheet of the map is gone): the map goes to
 *   `want`; else the app finds the sheet of the map itself
 * @returns the model and the bytes of the form with the row changes done (an .xls is converted first), and for the
 *   picture «Όπως ήταν» the earlier form (`old`, `oldSheet`). The trial needs the unit's file, not these bytes: it
 *   does the row changes itself.
 * @throws when the file has no visible sheet, or a row change has a wrong shape or cannot be done
 */
export async function mapModelOf(
  file: string,
  s: AppState,
  phase: Phase,
  want?: string,
  ops?: RowOp[],
  keepDir?: string,
  moveTo?: boolean,
): Promise<ModelRead> {
  const src = await xlsxBuffer(file);
  const hash = tplHash(src);
  const own = cellMapFor(s.settings, 'services', hash, phase);
  const at = { kind: 'services' as const, name: baseName(file), hash, phase };
  const prior = !ops && !own?.done ? await priorKept(keepDir, s, at) : null;
  const carried = prior
    ? await carryMap(prior, src, await visibleSheets(src), s, hash, moveTo ? want : undefined)
    : null;
  const saved = own || carried?.saved || null;
  const lex = buildLexicon({ lists: s.settings.lists });
  const ctx: PickCtx = { s, saved, profile: pickProfile(s, 'services')[0] ?? null, lex };
  const first = await readSheets(src, ctx, want);
  const asked = ops ? asRowOps(ops) : first.pick.name === saved?.sheet ? saved.ops || [] : [];
  if (!asked) throw new Error('Οι αλλαγές γραμμών του χάρτη έχουν λάθος μορφή');
  const buf = await rowOpsBuffer(src, first.pick.name, asked);
  const { sheets, hit, pick } = asked.length ? await readSheets(buf, ctx, first.pick.name) : first;
  const onHit = !!hit && hit.sheet === pick;
  const det: SvcSheet | null = onHit ? (hit.det as SvcSheet) : detectSvc(pick, { lex });
  const targets = svcTargets(s, phasePosts(s, phase), phase);
  // a copied row (a new duty, a new list) still has the word of the block it was copied from: nothing is proposed there
  const copies = copiedRows(asked);
  const found = det ? proposeSvc(pick, det, matchSvc(det, targets, onHit ? ctx.profile?.lst : null), targets) : [];
  const model: MapModel = {
    ok: true,
    file,
    name: baseName(file),
    hash,
    sheets: sheets.map((sheet) => sheet.name),
    sheet: pick.name,
    phase,
    ...cellTexts(pick),
    props: found.filter((slot) => !copies.has(refRC(slot.ref).r)),
    saved,
    ...(asked.length ? { ops: asked } : {}),
  };
  return { ...withMoved(model, carried, !!own), buf };
}

/** What the ΗΚΑΙ screen needs of one sheet, and how many count cells the proposed headings give on it. */
function hkSheetOf(sheet: SheetModel, s: AppState) {
  const cells = sheetText(sheet);
  const heads = proposeHeads(cells, s.settings);
  return { ...cells, heads, name: sheet.name, cellCount: crossCells(heads, cells).length, spans: mergeSpans(sheet) };
}

/** The sheet of the ΗΚΑΙ map: `want`, then the sheet of the saved map, then the one with the most count cells. */
function hkPick(sheets: SheetModel[], s: AppState, saved: CellMap | null, want?: string) {
  const asked =
    (want && sheets.find((sheet) => sheet.name === want)) ||
    (saved && sheets.find((sheet) => sheet.name === saved.sheet));
  if (asked) return hkSheetOf(asked, s);
  return sheets
    .map((sheet) => hkSheetOf(sheet, s))
    .reduce((best, next) => (next.cellCount > best.cellCount ? next : best));
}

/**
 * The model of the screen for an ΗΚΑΙ form of another unit. The sheet is `want` when the file has it, then the sheet
 * of the saved map, then the visible sheet where the headings the app reads give the most count cells (the first one
 * on a tie). The texts, the headings and the returned bytes are of the form AFTER the new rows and columns.
 * @param keepDir see `mapModelOf`
 * @param moveTo see `mapModelOf`
 * @param ops the new rows and columns of the draft («Πρόσθεσε στο έντυπο»); without them the ones of the saved map
 * @returns the model (kind 'hkai'; `phase` has no effect, `props` is empty) and the bytes of the form with the changes
 *   done (an .xls is converted first), and for the picture «Όπως ήταν» the earlier form
 * @throws when the file has no visible sheet, or a change has a wrong shape or cannot be done
 */
export async function hkModelOf(
  file: string,
  s: AppState,
  want?: string,
  keepDir?: string,
  moveTo?: boolean,
  ops?: RowOp[],
): Promise<ModelRead> {
  const src = await xlsxBuffer(file);
  const hash = tplHash(src);
  const own = cellMapFor(s.settings, 'hkai', hash);
  const sheets = await visibleSheets(src);
  if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  const prior = ops || own?.done ? null : await priorKept(keepDir, s, { kind: 'hkai', name: baseName(file), hash });
  const carried = prior ? await carryMap(prior, src, sheets, s, hash, moveTo ? want : undefined) : null;
  const saved = own || carried?.saved || null;
  const first = hkPick(sheets, s, saved, want);
  const asked = ops ? asRowOps(ops) : first.name === saved?.sheet ? saved.ops || [] : [];
  if (!asked) throw new Error('Οι αλλαγές του εντύπου έχουν λάθος μορφή');
  const run = await rowOpsRun(src, first.name, asked);
  const grown = asked.length ? (await visibleSheets(run.buf)).find((sheet) => sheet.name === first.name) : undefined;
  if (asked.length && !grown) throw new Error('Το αρχείο δεν έχει φύλλο «' + first.name + '»');
  const read = grown ? hkSheetOf(grown, s) : first;
  const model: MapModel = {
    ok: true,
    kind: 'hkai',
    file,
    name: baseName(file),
    hash,
    sheets: sheets.map((sheet) => sheet.name),
    sheet: read.name,
    phase: s.settings.phase || 'sven',
    texts: read.texts,
    fx: read.fx,
    kids: read.kids,
    heads: read.heads,
    props: [],
    saved,
    spans: read.spans,
    ...(asked.length ? { ops: asked } : {}),
    ...(run.notes.length ? { opNotes: run.notes } : {}),
  };
  return { ...withMoved(model, carried, !!own), buf: run.buf };
}

/**
 * «Αποθήκευση αντιγράφου ως…»: the unit's form with the row and column changes of the draft, without the numbers and
 * names of a day.
 * @throws RowOpError when a change cannot be done; Error when the changes cannot be read
 */
export async function mapCopy(file: string, sheet: string, ops: unknown): Promise<Buffer> {
  const asked = asRowOps(ops);
  if (!asked) throw new Error('Οι αλλαγές του εντύπου έχουν λάθος μορφή');
  return rowOpsBuffer(await xlsxBuffer(file), sheet, asked);
}

/**
 * The map a draft of the screen makes, checked as the settings reader will check it.
 * @param hash sha1 of the file the draft is for
 * @throws when a cell of the draft has a wrong shape (the settings reader would drop the whole map)
 */
export function draftMap(
  req: MapTryReq | MapSaveReq,
  hash: string,
  o: { id: string; name: string; done: boolean },
): CellMap {
  const at = { id: o.id, name: o.name, sheet: req.sheet, hash, done: o.done, slots: req.slots, skip: req.skip };
  // an ΗΚΑΙ map has no phase; it keeps the headings the user answered and its new rows and columns
  const stored: StoredCellMap =
    req.kind === 'hkai'
      ? { ...at, kind: 'hkai', heads: req.heads, ops: req.ops }
      : { ...at, kind: 'services', phase: req.phase, ops: req.ops };
  const map = cellMapsOf({ cellMaps: [stored] })[0];
  if (!map || map.slots.length !== (req.slots || []).length)
    throw new Error('Ο χάρτης του προτύπου έχει κελί με λάθος μορφή');
  return map;
}

/** The trial: the form filled for the day of `req` with the draft, in memory. Nothing is saved. */
export async function mapTry(buf: Buffer, s: AppState, req: MapTryReq): Promise<MapFilled> {
  const map = draftMap(req, tplHash(buf), { id: 'δοκιμή', name: '', done: true });
  return fillWithMap(buf, map.kind === 'hkai' ? s : stateOn(s, req.phase, req.date), req.date, map);
}

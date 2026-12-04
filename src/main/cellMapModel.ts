// The main side of the screen «Χάρτης…» of a services form of another unit.
//
// Purpose: `mapModelOf` reads the unit's file and gives the screen the texts of the cells (after the row changes of the
//   map, shared/forms/cellEdit.ts), the proposals of the old list detection and the saved map; `draftMap` checks a draft as the settings reader will check it; `mapTry` fills a copy
//   in memory for a real day with the code of the export (`fillWithMap`).
// Does NOT: write the unit's file (it only reads it), save a map (the command `setCellMap` does) or draw the picture of
//   the sheet (features/forms/cellMapIpc.ts asks the print layout for it).
// Owner layer: main (architecture).
// Why: ported from main (#585, src/main/cellMapModel.ts). The trial uses the export code, so what the screen shows is
//   what the export writes.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-rows.test.ts (row changes).
import type { AppState } from '../core/model/state';
import type { Phase } from '../core/model/duty';
import { stateOn } from '../core/duty/posts';
import { buildLexicon } from '../core/excel-in/lexicon';
import { asRowOps, cellMapFor, cellMapsOf, type CellMap, type RowOp } from '../core/excel-in/cellMap';
import {
  copiedRows,
  phasePosts,
  rcRef,
  refRC,
  type MapModel,
  type MapSaveReq,
  type MapTryReq,
} from '../core/excel-in/cellMapEdit';
import { proposeSvc } from '../core/excel-in/cellMapPropose';
import { detectSvc, matchSvc, svcTargets, type SvcSheet } from '../core/excel-in/listSvc';
import { valueText, type SheetModel } from '../core/excel-in/sheetModel';
import type { StoredCellMap } from '../core/model/cellMapStore';
import { modelOfBuffer } from './bookModel';
import { xlsxBuffer } from './tplAdapt';
import { pickProfile, profileSheet } from './tplLists';
import { rowOpsBuffer } from './shared/forms/cellEdit';
import { fillWithMap, tplHash, type MapFilled } from './shared/forms/cellFill';

const baseName = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.xls[xm]?$/i, '');

/** The texts of the cells (cut to 120 characters) and the cells with a formula, by A1 reference. */
function cellTexts(sheet: SheetModel): { texts: Record<string, string>; fx: string[] } {
  const texts = Object.fromEntries(
    sheet.rows.flatMap((row, r) =>
      (row || []).flatMap((value, c): [string, string][] => {
        const text = valueText(value).trim();
        return text ? [[rcRef(r + 1, c + 1), text.slice(0, 120)]] : [];
      }),
    ),
  );
  const fx = [...sheet.fx].map((key) => {
    const [r, c] = key.split(':').map(Number);
    return rcRef(r + 1, c + 1);
  });
  return { texts, fx };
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
  const sheets = (await modelOfBuffer(data)).filter((sheet) => sheet.state === 'visible');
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
 * @returns the model and the bytes of the form with the row changes done (an .xls is converted first). The trial
 *   needs the unit's file, not these bytes: it does the row changes itself.
 * @throws when the file has no visible sheet, or a row change has a wrong shape or cannot be done
 */
export async function mapModelOf(
  file: string,
  s: AppState,
  phase: Phase,
  want?: string,
  ops?: RowOp[],
): Promise<{ model: MapModel; buf: Buffer }> {
  const src = await xlsxBuffer(file);
  const hash = tplHash(src);
  const saved = cellMapFor(s.settings, 'services', hash, phase);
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
  return { model, buf };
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
  const stored: StoredCellMap = {
    id: o.id,
    kind: 'services',
    phase: req.phase,
    name: o.name,
    sheet: req.sheet,
    hash,
    done: o.done,
    slots: req.slots,
    skip: req.skip,
    ops: req.ops,
  };
  const map = cellMapsOf({ cellMaps: [stored] })[0];
  if (!map || map.slots.length !== (req.slots || []).length)
    throw new Error('Ο χάρτης του προτύπου έχει κελί με λάθος μορφή');
  return map;
}

/** The trial: the form filled for the day of `req` with the draft, in memory. Nothing is saved. */
export async function mapTry(buf: Buffer, s: AppState, req: MapTryReq): Promise<MapFilled> {
  const map = draftMap(req, tplHash(buf), { id: 'δοκιμή', name: '', done: true });
  return fillWithMap(buf, stateOn(s, req.phase, req.date), req.date, map);
}

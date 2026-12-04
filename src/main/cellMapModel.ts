// The main side of the screen «Χάρτης…» of a services form of another unit.
//
// Purpose: `mapModelOf` reads the unit's file and gives the screen the texts of the cells, the proposals of the old list
//   detection and the saved map; `draftMap` checks a draft as the settings reader will check it; `mapTry` fills a copy
//   in memory for a real day with the code of the export (`fillWithMap`).
// Does NOT: write the unit's file (it only reads it), save a map (the command `setCellMap` does) or draw the picture of
//   the sheet (features/forms/cellMapIpc.ts asks the print layout for it).
// Owner layer: main (architecture).
// Why: ported from main (#585, src/main/cellMapModel.ts). The trial uses the export code, so what the screen shows is
//   what the export writes.
// Covering test: test/cell-map-screen.test.ts.
import type { AppState } from '../core/model/state';
import type { Phase } from '../core/model/duty';
import { stateOn } from '../core/duty/posts';
import { buildLexicon } from '../core/excel-in/lexicon';
import { cellMapFor, cellMapsOf, type CellMap } from '../core/excel-in/cellMap';
import { phasePosts, rcRef, type MapModel, type MapSaveReq, type MapTryReq } from '../core/excel-in/cellMapEdit';
import { proposeSvc } from '../core/excel-in/cellMapPropose';
import { detectSvc, matchSvc, svcTargets, type SvcSheet } from '../core/excel-in/listSvc';
import { valueText, type SheetModel } from '../core/excel-in/sheetModel';
import type { StoredCellMap } from '../core/model/cellMapStore';
import { modelOfBuffer } from './bookModel';
import { xlsxBuffer } from './tplAdapt';
import { pickProfile, profileSheet } from './tplLists';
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

/**
 * The model of the screen for `file`.
 * @param phase the services form the map is for (each phase has other seats)
 * @param want the sheet the user picked; without it: the sheet of the saved map, then of the saved list mapping, then
 *   the first sheet with a service list, then the first visible sheet
 * @returns the model and the bytes of the file (an .xls is converted first)
 * @throws when the file has no visible sheet
 */
export async function mapModelOf(
  file: string,
  s: AppState,
  phase: Phase,
  want?: string,
): Promise<{ model: MapModel; buf: Buffer }> {
  const buf = await xlsxBuffer(file);
  const hash = tplHash(buf);
  const sheets = (await modelOfBuffer(buf)).filter((sheet) => sheet.state === 'visible');
  if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  const lex = buildLexicon({ lists: s.settings.lists });
  const saved = cellMapFor(s.settings, 'services', hash, phase);
  // the old «Αντιστοίχιση…» of this file (when there is one): its answers become proposals
  const profile = pickProfile(s, 'services')[0] ?? null;
  const hit = profile ? profileSheet(sheets, profile, 'services', s) : null;
  const pick =
    (want && sheets.find((sheet) => sheet.name === want)) ||
    (saved && sheets.find((sheet) => sheet.name === saved.sheet)) ||
    hit?.sheet ||
    sheets.find((sheet) => detectSvc(sheet, { lex })) ||
    sheets[0];
  const onHit = !!hit && hit.sheet === pick;
  const det: SvcSheet | null = onHit ? (hit.det as SvcSheet) : detectSvc(pick, { lex });
  const targets = svcTargets(s, phasePosts(s, phase), phase);
  const props = det ? proposeSvc(pick, det, matchSvc(det, targets, onHit ? profile?.lst : null), targets) : [];
  const model: MapModel = {
    ok: true,
    file,
    name: baseName(file),
    hash,
    sheets: sheets.map((sheet) => sheet.name),
    sheet: pick.name,
    phase,
    ...cellTexts(pick),
    props,
    saved,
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

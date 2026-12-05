// The IPC handlers of the screen «Χάρτης…» of a form of another unit (services, and the ΗΚΑΙ).
//
// Purpose: `registerCellMapIpc` registers `mapModel` (the file with the proposals and the picture of the sheet), `mapTry`
//   (the form filled for a real day with the draft, in memory) and `mapSave` (the command `setCellMap`).
// Does NOT: read or fill a file (src/main/cellMapModel.ts does), decide what a cell holds (core/excel-in/cellMapEdit.ts)
//   or change the unit's file: it is only read.
// Owner layer: main (architecture), `features/forms`. Imports app/*, `ipc/handle`, `features/exports`,
//   `features/commands`, and `features/print/formPreview` by its file (the index of print imports this feature).
// Why: ported from main (#585, `map:*` in main.ts). An old .xls is refused: the map is tied to the bytes of the file
//   and a converted copy does not keep the same bytes. The form `hkai` (step 3, main #592) uses the same three channels:
//   its map has kind 'hkai', no phase and no row changes.
// Covering test: test/cell-map-screen.test.ts, test/cell-map-hk.test.ts (ΗΚΑΙ), test/ipc-contract.test.ts (channels).
import crypto from 'crypto';
import path from 'path';
import type { FormKind } from '../../../shared/sources';
import type { Fail } from '../../../shared/ipc/results';
import type { MapModelOpts, MapScreen, MapTried } from '../../../shared/ipc/cellMap';
import type { Phase } from '../../../core/model/duty';
import type { MapSaveReq, MapTryReq } from '../../../core/excel-in/cellMapEdit';
import { cellMapFor } from '../../../core/excel-in/cellMap';
import { phaseList, phaseName } from '../../../core/model/settingsAccess';
import { today } from '../../../core/lib/dates';
import { srcMeta } from '../../app/bindings';
import { store } from '../../app/state';
import { handle } from '../../ipc/handle';
import { draftMap, hkModelOf, mapModelOf, mapTry } from '../../cellMapModel';
import { off } from '../../offload';
import { tplHash } from '../../shared/forms/cellFill';
import { xlsxBuffer } from '../../tplAdapt';
import { fail, reply, runCmd } from '../commands';
import { formBinding } from '../exports';
import { previewOf } from '../print/formPreview';

/** The file a map is made for: a services form or the ΗΚΑΙ, with the unit's own .xlsx file. Throws otherwise. */
function mapFile(f: FormKind, file?: string): string {
  if (f !== 'froura' && f !== 'frouraSpen' && f !== 'hkai')
    throw new Error('Ο χάρτης προτύπου αφορά τα έντυπα υπηρεσιών και την ΗΚΑΙ / ΗΚΑΛ');
  const own = formBinding(f).file;
  if (file && file !== own && !srcMeta.allowed(file)) throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Template…»');
  const x = file || own;
  if (!x) throw new Error('Το έντυπο δεν έχει δικό σου template: διάλεξε πρώτα «Template…»');
  if (/\.xls$/i.test(x))
    throw new Error(
      'Το ' +
        path.basename(x) +
        ' είναι παλιό .xls. Άνοιξέ το στο Excel, αποθήκευσέ το ως .xlsx και διάλεξέ το ξανά με το «Template…».',
    );
  return x;
}

/** The services forms this template gives: ΣΒΕΝ or ΣΠΕΝ and the user's forms on the same base. */
function mapPhases(f: FormKind): { id: Phase; name: string }[] {
  const settings = store.state.settings;
  const base = f === 'frouraSpen' ? 'spen' : 'sven';
  return phaseList(settings)
    .filter((x) => x.base === base)
    .map((x) => ({ id: x.id, name: phaseName(settings, x.id) }));
}

/** The phase of the map: the one asked for, else the active one, else the first of the form. Throws when there is none. */
function mapPhase(f: FormKind, want?: string): Phase {
  const list = mapPhases(f);
  const active = store.state.settings.phase || 'sven';
  const phase = list.find((x) => x.id === want) || list.find((x) => x.id === active) || list[0];
  if (!phase) throw new Error('Δεν υπάρχει έντυπο υπηρεσιών για αυτό το template');
  return phase.id;
}

/** The draft from the renderer cleaned to its shape (it comes over IPC: nothing is trusted; `draftMap` checks the cells). */
const asMapReq = (f: FormKind, r: MapTryReq | MapSaveReq) => {
  const at = {
    sheet: String(r?.sheet || ''),
    slots: Array.isArray(r?.slots) ? r.slots : [],
    skip: Array.isArray(r?.skip) ? r.skip.filter((k) => typeof k === 'string') : [],
  };
  // the ΗΚΑΙ has no phase and no row changes; it keeps the headings the user answered
  if (f === 'hkai') {
    const heads = Array.isArray(r?.heads) ? r.heads : [];
    return { ...at, kind: 'hkai' as const, phase: store.state.settings.phase || 'sven', heads };
  }
  return { ...at, kind: 'services' as const, phase: mapPhase(f, r?.phase), ops: Array.isArray(r?.ops) ? r.ops : [] };
};

/** The picture of one sheet as it prints, with the cell of every `td` in `data-a`. */
const sheetPic = (file: string, data: Buffer, sheet: string) =>
  previewOf({ name: path.basename(file), data }, undefined, sheet);

/** The save: the checked draft becomes the map of this file (it keeps the id of the map it replaces). */
async function saveMap(f: FormKind, req: MapSaveReq) {
  const file = mapFile(f, req?.file);
  const r = asMapReq(f, req);
  const done = req?.done === true;
  const hash = tplHash(await xlsxBuffer(file));
  const old = cellMapFor(store.state.settings, r.kind, hash, r.kind === 'services' ? r.phase : undefined);
  const name = path.basename(file).replace(/\.xls[xm]?$/i, '');
  const map = draftMap({ ...r, done }, hash, { id: old?.id || crypto.randomUUID(), name, done });
  const text = '«' + map.name + '» · ' + map.slots.length + ' κελιά' + (map.done ? '' : ' (δεν είναι έτοιμο)');
  const c = runCmd({ t: 'setCellMap', map, text });
  return c.ok ? reply(c.text, false) : c;
}

/** Registers `mapModel`, `mapTry` and `mapSave`. */
export function registerCellMapIpc() {
  // on the Excel thread (offload), as `listModel`: a big file does not freeze the window
  handle('mapModel', async (_e, f: FormKind, o?: MapModelOpts) => {
    try {
      const file = mapFile(f, o?.file);
      const st = store.state;
      if (f === 'hkai') {
        const hk = await off('hkModel', [file, o?.sheet], () => hkModelOf(file, st, o?.sheet), st);
        const hkScreen: MapScreen = { ...hk.model, phases: [], pv: await sheetPic(file, hk.buf, hk.model.sheet) };
        return hkScreen;
      }
      const phase = mapPhase(f, o?.phase);
      // the row changes of the draft (`mapModelOf` checks them); none sent = the ones of the saved map
      const ops = Array.isArray(o?.ops) ? o.ops : undefined;
      const local = () => mapModelOf(file, st, phase, o?.sheet, ops);
      const m = await off('mapModel', [file, phase, o?.sheet, ops], local, st);
      const screen: MapScreen = { ...m.model, phases: mapPhases(f), pv: await sheetPic(file, m.buf, m.model.sheet) };
      return screen;
    } catch (e) {
      return fail(e);
    }
  });
  handle('mapTry', async (_e, f: FormKind, req: MapTryReq): Promise<MapTried | Fail> => {
    try {
      const file = mapFile(f, req?.file);
      const st = store.state;
      const date = typeof req?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.date) ? req.date : today();
      const r: MapTryReq = { ...asMapReq(f, req), date };
      const out = await off('mapTry', [file, r], async () => mapTry(await xlsxBuffer(file), st, r), st);
      const pv = await sheetPic(file, out.data, r.sheet);
      return { ok: true, written: out.written, refused: out.refused, warnings: out.warnings, pv };
    } catch (e) {
      return fail(e);
    }
  });
  handle('mapSave', async (_e, f: FormKind, req: MapSaveReq) => {
    try {
      return await saveMap(f, req);
    } catch (e) {
      return fail(e);
    }
  });
}

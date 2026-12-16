// The IPC handlers of the screen «Χάρτης…» of a form of another unit (services, the ΗΚΑΙ, and the Εξοδούχοι file).
//
// Purpose: `registerCellMapIpc` registers `mapModel` (the file with the proposals and the picture of the sheet; when the
//   file changed, the earlier map carried onto it and the picture «Όπως ήταν»), `mapTry` (the form filled for a real day
//   with the draft, in memory), `mapSave` (the command `setCellMap`; a finished map keeps a copy of the file and
//   drops the maps of the earlier forms of the same file) and `mapCopy` («Αποθήκευση αντιγράφου ως…», step 4b: the
//   unit's form with the changes of the draft in a NEW file the user picks; the unit's own file is refused).
// Does NOT: read or fill a file (src/main/cellMapModel.ts does), decide what a cell holds (core/excel-in/cellMapEdit.ts)
//   or change the unit's file: it is only read.
// Owner layer: main (architecture), `features/forms`. Imports app/*, `ipc/handle`, `features/exports`,
//   `features/commands`, and `features/print/formPreview` by its file (the index of print imports this feature).
// Why: ported from main (#585, `map:*` in main.ts). An old .xls is refused: the map is tied to the bytes of the file
//   and a converted copy does not keep the same bytes. The form `hkai` (step 3, main #592) uses the same channels:
//   its map has kind 'hkai' and no phase; its changes are only new rows and columns (step 4b, main #599). Step 5 (main
//   #601–#603): the form `outs` (kind 'outs', no phase), `mapModel` with `side` (another sheet of the file as it is),
//   `mapTry` with `view` (the sheet the trial picture shows) and `grow` (lists that take new rows).
// Covering test: test/cell-map-screen.test.ts, test/cell-map-hk.test.ts (ΗΚΑΙ), test/cell-map-grow.test.ts (the copy),
//   test/ipc-contract.test.ts (channels).
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { app, dialog } from 'electron';
import type { FormKind } from '../../../shared/sources';
import type { Fail } from '../../../shared/ipc/results';
import type { MapCopyOpts, MapModelOpts, MapScreen, MapTried } from '../../../shared/ipc/cellMap';
import type { Phase } from '../../../core/model/duty';
import type { AppState } from '../../../core/model/state';
import type { MapModel, MapSaveReq, MapTryReq } from '../../../core/excel-in/cellMapEdit';
import { cellMapFor, cellMapsOf, type CellMap } from '../../../core/excel-in/cellMap';
import { copiesFor, noteTo, type CopyNotes } from '../../../core/excel-in/cellMapKnown';
import { priorMaps, withCopy } from '../../../core/excel-in/cellMapMove';
import { seenOf } from '../../../core/excel-in/cellMapSeen';
import { phaseList, phaseName } from '../../../core/model/settingsAccess';
import { genSets, svcFileOf } from '../../../core/forms/svcSource';
import { mapServices } from '../../../core/excel-in/cellMapEdit';
import { otherSets, sameNameProps, setMarks, sharePlan } from '../../../core/excel-in/cellMapShare';
import { today } from '../../../core/lib/dates';
import { srcMeta } from '../../app/bindings';
import { TPL_DIR } from '../../app/paths';
import { store, win } from '../../app/state';
import { handle } from '../../ipc/handle';
import { draftMap, hkModelOf, mapCopy, mapModelOf, mapTry, sideModelOf } from '../../cellMapModel';
import { off } from '../../offload';
import { tplHash } from '../../shared/forms/cellFill';
import { keepCopy } from '../../shared/forms/cellMapKeep';
import { xlsxBuffer } from '../../tplAdapt';
import { fail, reply, runCmd } from '../commands';
import { formBinding, mapName } from '../exports';
import { previewOf } from '../print/formPreview';

/** Copies made before the map of their source was saved: source sha1 → copy sha1 (this session). */
const copyNotes: CopyNotes = new Map();

/** The file the set `want` (else the one in force) comes out from; undefined when the form has no such set. */
function setFileOf(f: FormKind, want?: string): string | undefined {
  try {
    return svcFileOf(store.state.settings, mapPhase(f, want)).file;
  } catch {
    return undefined;
  }
}

/** The file a map is made for: a services form, the ΗΚΑΙ or Εξοδούχοι, with the unit's own .xlsx file. Throws otherwise. */
function mapFile(f: FormKind, file?: string, want?: string): string {
  if (f !== 'froura' && f !== 'frouraSpen' && f !== 'hkai' && f !== 'outs')
    throw new Error('Ο χάρτης προτύπου αφορά τα έντυπα υπηρεσιών, την ΗΚΑΙ / ΗΚΑΛ και τους Εξοδούχους');
  const own = formBinding(f).file;
  if (file && file !== own && !srcMeta.allowed(file))
    throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Το Excel της μονάδας…»');
  // PC.5a: a set that comes out from the general file opens that file (the same file for every such set)
  const set = f === 'froura' || f === 'frouraSpen' ? setFileOf(f, want) : undefined;
  const x = file || set || own;
  if (!x) throw new Error('Το έντυπο δεν έχει Excel της μονάδας: διάλεξε πρώτα «Το Excel της μονάδας…»');
  if (/\.xls$/i.test(x))
    throw new Error(
      'Το ' +
        path.basename(x) +
        ' είναι παλιό .xls. Άνοιξέ το στο Excel, αποθήκευσέ το ως .xlsx και διάλεξέ το ξανά με το «Το Excel της μονάδας…».',
    );
  return x;
}

/** True for the general services file of the unit (PC.5b): its map screen offers the sets of BOTH services forms. */
const isGeneral = (file?: string): boolean => !!file && file === store.state.settings.svcGeneral?.file;

/**
 * The services forms this template gives: ΣΒΕΝ or ΣΠΕΝ and the user's forms on the same base; for the general file of the
 * unit (`general`) every set that comes out from it, of both forms.
 */
export function mapPhases(f: FormKind, general = false): { id: Phase; name: string }[] {
  const settings = store.state.settings;
  if (general) return genSets(settings);
  const base = f === 'frouraSpen' ? 'spen' : 'sven';
  return phaseList(settings)
    .filter((x) => x.base === base)
    .map((x) => ({ id: x.id, name: phaseName(settings, x.id) }));
}

/** The phase of the map: the one asked for, else the active one, else the first of the form. Throws when there is none. */
function mapPhase(f: FormKind, want?: string, file?: string): Phase {
  const list = mapPhases(f, isGeneral(file));
  const active = store.state.settings.phase || 'sven';
  const phase = list.find((x) => x.id === want) || list.find((x) => x.id === active) || list[0];
  if (!phase) throw new Error('Δεν υπάρχει έντυπο υπηρεσιών για αυτό το αρχείο');
  return phase.id;
}

/** The draft from the renderer cleaned to its shape (it comes over IPC: nothing is trusted; `draftMap` checks the cells). */
const asMapReq = (f: FormKind, r: MapTryReq | MapSaveReq, file?: string) => {
  const at = {
    sheet: String(r?.sheet || ''),
    slots: Array.isArray(r?.slots) ? r.slots : [],
    skip: Array.isArray(r?.skip) ? r.skip.filter((k) => typeof k === 'string') : [],
    skipSeen: Array.isArray(r?.skipSeen) ? r.skipSeen.filter((k) => typeof k === 'string') : [],
    keep: Array.isArray(r?.keep) ? r.keep.filter((k) => typeof k === 'string') : [],
    dnBoth: r?.dnBoth === true,
  };
  const ops = Array.isArray(r?.ops) ? r.ops : [];
  // the name lists that take new rows (step 5)
  const grow = Array.isArray(r?.grow) ? r.grow : [];
  const active = store.state.settings.phase || 'sven';
  // Εξοδούχοι have no phase
  if (f === 'outs') return { ...at, kind: 'outs' as const, phase: active, ops, grow };
  // the ΗΚΑΙ has no phase; it keeps the headings the user answered and its new rows and columns (`ops`)
  if (f === 'hkai') {
    const heads = Array.isArray(r?.heads) ? r.heads : [];
    return { ...at, kind: 'hkai' as const, phase: active, heads, ops, grow };
  }
  return { ...at, kind: 'services' as const, phase: mapPhase(f, r?.phase, file), ops, grow };
};

/** The map kind of a form: `hkai`, `outs`, else `services`. */
export const kindOf = (f: FormKind): CellMap['kind'] => (f === 'hkai' ? 'hkai' : f === 'outs' ? 'outs' : 'services');

/** The picture of one sheet as it prints, with the cell of every `td` in `data-a`. */
const sheetPic = (file: string, data: Buffer, sheet: string) =>
  previewOf({ name: path.basename(file), data }, undefined, sheet);

/** «Το αρχείο άλλαξε»: the picture of the form as it went out before the change (the copy the app keeps). */
const picWas = async (file: string, m: { old?: Buffer; oldSheet?: string }): Promise<{ pvWas?: MapScreen['pv'] }> =>
  m.old && m.oldSheet ? { pvWas: await sheetPic(file, m.old, m.oldSheet) } : {};

/**
 * A finished map: the app keeps the file as it is now (cellMapKeep.ts) and the maps of the earlier forms of the same
 * file leave in the same command.
 * @returns the ids of those maps
 */
async function keepAndDrop(data: Buffer, map: CellMap): Promise<string[]> {
  try {
    await keepCopy(TPL_DIR, map.hash, data);
  } catch {
    // without a copy the map fills as always
  }
  const phase = map.kind === 'services' ? map.phase : undefined;
  return priorMaps(store.state.settings, map.kind, map.name, map.hash, phase).map((m) => m.id);
}

/** The save: the checked draft becomes the map of this file (it keeps the id of the map it replaces). One undo. */
async function saveMap(f: FormKind, req: MapSaveReq) {
  const file = mapFile(f, req?.file, req?.phase);
  const r = asMapReq(f, req, file);
  const done = req?.done === true;
  const data = await xlsxBuffer(file);
  const hash = tplHash(data);
  const old = cellMapFor(store.state.settings, r.kind, hash, r.kind === 'services' ? r.phase : undefined);
  const map = draftMap({ ...r, done }, hash, {
    id: old?.id || crypto.randomUUID(),
    name: mapName(file),
    done,
    // copies made before this map was saved are known now (R3-1)
    copies: copiesFor(copyNotes, hash, old?.copies),
    // the unit and the signers of today: the export warns when they change after this save (P-213)
    seen: seenOf(store.state.settings),
  });
  const drop = map.done ? await keepAndDrop(data, map) : [];
  const text = '«' + map.name + '» · ' + map.slots.length + ' κελιά' + (map.done ? '' : ' (δεν είναι έτοιμο)');
  // PC.5b: the general file has one layout for every set: the shared part goes into the maps of the other sets, one undo
  const also =
    r.kind === 'services' && isGeneral(file)
      ? sharePlan(store.state.settings, map, () => crypto.randomUUID()).also
      : [];
  const c = runCmd({
    t: 'setCellMap',
    map,
    ...(drop.length ? { drop } : {}),
    ...(also.length ? { also } : {}),
    text: text + (also.length ? ' · και τα άλλα σετ (' + also.length + ')' : ''),
  });
  return c.ok ? reply(c.text, false) : c;
}

/**
 * The saved maps of the unit's file get the hash of the copy (`CellMap.copies`, P-180), so the copy finds its map under
 * any name. A file with no saved map notes nothing. One undo for each map (a services file has one map per phase).
 */
async function noteCopy(source: Buffer, copy: string): Promise<void> {
  const hash = tplHash(source);
  // a map saved LATER takes the copy from here (R3-1)
  noteTo(copyNotes, hash, copy);
  for (const map of cellMapsOf(store.state.settings).filter((m) => m.hash === hash)) {
    const next = withCopy(map, copy);
    if (next !== map) runCmd({ t: 'setCellMap', map: next, text: '«' + map.name + '» · αντίγραφο' });
  }
}

/**
 * «Αποθήκευση αντιγράφου ως…»: the unit's form with the row and column changes of the draft, in a new file the user
 * picks. The unit's own file is refused: it never changes.
 * @returns null when the user cancelled
 */
async function copyMap(f: FormKind, o?: MapCopyOpts) {
  const file = mapFile(f, o?.file);
  const data = await mapCopy(file, String(o?.sheet || ''), o?.ops);
  const base = path.basename(file).replace(/\.[^.]+$/, '');
  const pick = await dialog.showSaveDialog(win!, {
    title: 'Αποθήκευση αντιγράφου με τις αλλαγές',
    // Έγγραφα, never the folder of the unit's own file: a careless Enter must not put the copy next to it (P-182 a)
    defaultPath: path.join(app.getPath('documents'), base + ' (με αλλαγές).xlsx'),
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  });
  if (pick.canceled || !pick.filePath) return null;
  if (path.resolve(pick.filePath) === path.resolve(file))
    return fail('Διάλεξε άλλο όνομα: το αρχικό αρχείο δεν αλλάζει ποτέ');
  await fs.promises.writeFile(pick.filePath, data);
  srcMeta.allow([pick.filePath]);
  await noteCopy(await xlsxBuffer(file), tplHash(data));
  return { ok: true as const, file: pick.filePath };
}

/** ANOTHER sheet of the same file for the screen, as it is in the unit's file (step 5). */
async function sideScreen(f: FormKind, file: string, o: MapModelOpts): Promise<MapScreen> {
  const st = store.state;
  const kind = kindOf(f);
  const phase = kind === 'services' ? mapPhase(f, o.phase, file) : st.settings.phase || 'sven';
  const sheet = String(o.sheet || '');
  const local = () => sideModelOf(file, st, phase, sheet, kind);
  const m = await off('sideModel', [file, phase, sheet, kind], local, st);
  return { ...m.model, phases: [], pv: await sheetPic(file, m.buf, m.model.sheet) };
}

/** The services of a set, for the marks and the same-name proposals of the general file. */
const svcsOf = (st: AppState) => (phase: Phase) => mapServices(st, phase);

/**
 * The model of a set of the general file with one more kind of proposal (PC.5b): the cell of the seat with the same service
 * name and number in the map of another set of the file, for the seats that have no cell yet.
 */
function withSets(st: AppState, model: MapModel, phase: Phase): MapModel {
  const others = otherSets(st.settings, model.hash, phase, svcsOf(st));
  const saved = model.saved && model.saved.sheet === model.sheet ? model.saved : null;
  const taken = new Set([...(saved?.slots || []), ...model.props].map((slot) => (slot.sheet || '') + '!' + slot.ref));
  const props = sameNameProps(mapServices(st, phase), saved?.slots || [], model.ops || saved?.ops || [], others).filter(
    (slot) => !taken.has((slot.sheet || '') + '!' + slot.ref),
  );
  return props.length ? { ...model, props: [...model.props, ...props] } : model;
}

/** The model of the screen with the picture of the sheet (and of the earlier form when the file changed). */
async function screenOf(f: FormKind, o?: MapModelOpts): Promise<MapScreen> {
  const file = mapFile(f, o?.file, o?.phase);
  const st = store.state;
  if (o?.side === true) return sideScreen(f, file, o);
  // «Μετάφερε τον χάρτη σε αυτό το φύλλο»: only then the earlier map is carried onto the sheet asked for
  const to = o?.moveTo === true;
  // the changes of the draft (the model readers check them); none sent = the ones of the saved map
  const ops = Array.isArray(o?.ops) ? o.ops : undefined;
  if (f === 'hkai') {
    const hkLocal = () => hkModelOf(file, st, o?.sheet, TPL_DIR, to, ops);
    const hk = await off('hkModel', [file, o?.sheet, TPL_DIR, to, ops], hkLocal, st);
    const pv = await sheetPic(file, hk.buf, hk.model.sheet);
    return { ...hk.model, phases: [], pv, ...(await picWas(file, hk)) };
  }
  const kind = f === 'outs' ? ('outs' as const) : ('services' as const);
  const phase = kind === 'outs' ? st.settings.phase || 'sven' : mapPhase(f, o?.phase, file);
  const local = () => mapModelOf(file, st, phase, o?.sheet, ops, TPL_DIR, to, kind);
  const m = await off('mapModel', [file, phase, o?.sheet, ops, TPL_DIR, to, kind], local, st);
  const pv = await sheetPic(file, m.buf, m.model.sheet);
  const general = kind === 'services' && isGeneral(file);
  const shown = general ? withSets(st, m.model, phase) : m.model;
  const phases = kind === 'outs' ? [] : mapPhases(f, general);
  return {
    ...shown,
    phases,
    pv,
    ...(general ? { setMarks: setMarks(st.settings, m.model.hash, svcsOf(st)) } : {}),
    ...(await picWas(file, m)),
  };
}

/** Registers `mapModel`, `mapTry`, `mapSave` and `mapCopy`. */
export function registerCellMapIpc() {
  // on the Excel thread (offload), as `listModel`: a big file does not freeze the window
  handle('mapModel', async (_e, f: FormKind, o?: MapModelOpts) => {
    try {
      return await screenOf(f, o);
    } catch (e) {
      return fail(e);
    }
  });
  handle('mapTry', async (_e, f: FormKind, req: MapTryReq): Promise<MapTried | Fail> => {
    try {
      const file = mapFile(f, req?.file, req?.phase);
      const st = store.state;
      const date = typeof req?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.date) ? req.date : today();
      const r: MapTryReq = { ...asMapReq(f, req, file), date };
      const out = await off('mapTry', [file, r], async () => mapTry(await xlsxBuffer(file), st, r), st);
      // `view`: the trial picture of another sheet of the file
      const pv = await sheetPic(file, out.data, typeof req?.view === 'string' && req.view ? req.view : r.sheet);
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
  handle('mapCopy', async (_e, f: FormKind, o?: MapCopyOpts) => {
    try {
      return await copyMap(f, o);
    } catch (e) {
      return fail(e);
    }
  });
}

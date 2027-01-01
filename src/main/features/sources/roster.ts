// The personnel import: preview of a roster file, the file dialog, and the work after the import.
//
// Purpose: `rosterPreview` (parses a file into a preview with a token kept in `pending`), `pickRoster` (the dialog),
//   and `afterRoster` (makes the file the personnel source and reads the linked posts / out-of-strength sheets).
// Does NOT: apply the import (the `applyRoster` handler runs the command), write a file or read the statuses.
// Owner layer: main (architecture), `features/sources`. Imports app/*, `features/commands`, shared/*.
// Why: moved verbatim from main.ts (Phase 4.3b). The new-ΕΣΣΟ start (features/esso) calls the same three.
// Covering test: test/roster*.test.ts; the Electron comparison in the PR description.
import crypto from 'crypto';
import path from 'path';
import { dialog } from 'electron';
import type { CmdResult, ImportPreview } from '../../../shared/api';
import type { ImportRow } from '../../../core/model/importRow';
import { guestRows, guestsOn } from '../../../core/esso/guests';
import { importNames, rosterChanges } from '../../../shared/commands';
import { dropNewOut, rowGaps } from '../../../core/commands/importFilter';
import { fieldsOf } from '../../../core/excel-in/fields';
import { today } from '../../../shared/dates';
import { parseRoster, type RawSheet } from '../../../shared/roster';
import { withRoomExtras } from '../../../shared/roomExtra';
import {
  bestFor,
  refitCols,
  snapFromSheet,
  tableHash,
  type ListKind,
  type SourceBinding,
} from '../../../shared/sources';
import { bindingOf, sameTable, srcMeta, stampNow } from '../../app/bindings';
import { deskOrg } from '../../app/deskGuard';
import { pending, store, win } from '../../app/state';
import { readBook } from '../../sources';
import { fail, runCmd } from '../commands';
import { markSynced } from './binding';
import { notReports, ovOf, sheetOf } from './book';
import { notify } from './status';
import { isUnit } from '../../../core/model/mode';
import { hasDesks, selfDesk } from '../../../core/org/desks';
import { rosterOwn, withOwnSnap } from '../../../core/excel-in/ownColumns';
import { lexOf, readOwnRoster, rosterProfileOf } from '../../../core/excel-in/rosterUnit';
import { previewNotes } from '../../../core/excel-in/rosterUnitModel';
import { ownSnap } from '../../../core/excel-in/rosterUnitWrite';

/** The roster file of ANOTHER unit read with the user's mapping; the same shape as the result of `parseRoster`. */
function ownRosterResult(sheets: RawSheet[], b: SourceBinding): ReturnType<typeof parseRoster> {
  const prof = rosterProfileOf(store.state.settings);
  const sh = sheetOf(sheets, b.sheet);
  if (!prof?.ros || !sh)
    return {
      rows: [],
      warnings: ['Δεν υπάρχει αντιστοίχιση για το Δυναμολόγιο της μονάδας: πάτα «Αντιστοίχιση…».'],
      main: b.sheet,
      essos: '',
      skipped: [],
      declared: null,
      found: 0,
      suspicious: [],
    };
  const rd = readOwnRoster(sh, { settings: store.state.settings, people: store.state.people, ros: prof.ros });
  return {
    rows: rd.rows,
    warnings: [...previewNotes(rd, prof.ros, lexOf(store.state.settings), store.state.settings), ...rd.warnings],
    main: sh.name,
    essos: '',
    skipped: rd.skipped,
    declared: null,
    found: rd.rows.length,
    suspicious: [],
  };
}

/**
 * Personnel import: from the button (auto-detection) or from the Αρχεία Excel (with the user's mapping). Keeps the
 * parsed rows in `pending` under a token (one preview at a time).
 * @param b the user's mapping, or null to auto-detect
 */
export async function rosterPreview(
  file: string,
  b: SourceBinding | null,
): Promise<ImportPreview | { ok: false; error: string }> {
  try {
    const book0 = await readBook(file);
    const book = { ...book0, sheets: notReports(file, book0.sheets) };
    if (b) b = refitCols('people', sheetOf(book.sheets, b.sheet), b);
    const src = store.state.settings.sources || {};
    const r = b?.own
      ? ownRosterResult(book.sheets, b)
      : parseRoster(
          book.sheets,
          { main: ovOf(b || undefined), posts: ovOf(src.posts, file), outside: ovOf(src.outside, file) },
          store.state.settings.lists,
          isUnit(store.state.settings),
        );
    // e-mail, relative's e-mail, blood group from the sheet ΘΑΛΑΜΟΙ
    r.rows = withRoomExtras(r.rows, book.sheets, r.main, store.state.people, srcMeta.get('people')?.psnap);
    // «Δικά μου πεδία»: the columns of the main sheet that carry the name of a field
    const own = rosterOwn(store.state, sheetOf(book.sheets, r.main), b, r.rows, ownDesk());
    r.rows = own.rows;
    if (own.note) r.warnings = [...r.warnings, own.note];
    if (!r.rows.length) return { ok: false, error: r.warnings[0] || 'Δεν βρέθηκαν άτομα στο αρχείο' };
    // which table was read: so that the corrections are written there (Michael, 11/10)
    const det =
      b ||
      (() => {
        const x = bestFor(
          'people',
          book.sheets.filter((sh) => sh.name === r.main),
        );
        return x ? ({ file, sheet: x.sheet, header: x.header, cols: x.cols, write: true } as SourceBinding) : null;
      })();
    const names = importNames(store.state, r.rows, path.basename(file), today());
    // a file with no ΑΣΜ at all is not a roster (P-002: a weapons file was read as one); the window asks a second press
    const notRoster =
      !b?.own && !r.rows.some((x) => x.asm)
        ? 'Δεν μοιάζει με Δυναμολόγιο: το αρχείο δεν έχει στήλη ΑΣΜ, ούτε φύλλο «ΣΥΝΟΛΙΚΟ» με στρατιώτες.'
        : '';
    const token = crypto.randomUUID();
    pending.clear(); // one preview at a time: the cancelled ones do not keep the sheet in memory
    pending.set(token, {
      rows: r.rows,
      file,
      binding: det,
      stamp: { mtime: book.mtime, size: book.size },
      sheet: det ? sheetOf(book.sheets, det.sheet) || null : null,
    });
    return {
      ok: true,
      token,
      file: path.basename(file),
      total: r.rows.length - names.unmatched.length,
      active: r.rows.filter((x) => x.active !== false).length,
      added: names.newNames.length,
      updated: r.rows.length - names.newNames.length - names.unmatched.length,
      missing: names.missingNames.length,
      ...names,
      notRoster,
      outNew: dropNewOut(store.state, r.rows).dropped.length,
      ...rowGaps(r.rows),
      cols: det
        ? fieldsOf('people')
            .filter((f) => det.cols[f.k] != null)
            .map((f) => f.label)
        : [],
      warnings: r.warnings,
      essos: r.essos,
      skipped: r.skipped,
      declared: r.declared,
      found: r.found,
      suspicious: r.suspicious,
      ...(r.fixedNames ? { fixedNames: r.fixedNames } : {}),
      ...rosterChanges(store.state, r.rows, det ? heldFor(det) : undefined),
    };
  } catch (e) {
    return fail(e);
  }
}
/** This desk, when the office has desks: only its own fields are read from a file; null = every field. */
function ownDesk(): string | null {
  const org = deskOrg();
  return org && hasDesks(org) ? selfDesk(org) : null;
}
/** What the linked Δυναμολόγιο held at the last sync, when `b` is that table. */
export const heldFor = (b: SourceBinding) =>
  sameTable(bindingOf('people'), b) ? srcMeta.get('people')?.snap : undefined;
/** The «Δυναμολόγιο» file dialog and the preview of the chosen file; null when cancelled. */
export async function pickRoster(): Promise<ImportPreview | { ok: false; error: string } | null> {
  const res = await dialog.showOpenDialog(win!, {
    title: 'Δυναμολόγιο',
    filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  srcMeta.allow([res.filePaths[0]]);
  const cur = bindingOf('people');
  return rosterPreview(res.filePaths[0], cur && path.resolve(cur.file) === path.resolve(res.filePaths[0]) ? cur : null);
}
/**
 * After the import: the file becomes the personnel source (if there is no other) and what each one writes is
 * remembered.
 */
export function afterRoster(p: {
  file: string;
  binding: SourceBinding | null;
  stamp: { mtime: number; size: number };
  sheet: RawSheet | null;
}) {
  if (!p.binding || !p.sheet) return;
  const cur = bindingOf('people');
  if (cur && path.resolve(cur.file) !== path.resolve(p.file)) return;
  if (
    !cur ||
    cur.sheet !== p.binding.sheet ||
    cur.header !== p.binding.header ||
    JSON.stringify(cur.cols) !== JSON.stringify(p.binding.cols)
  )
    runCmd({
      t: 'setSettings',
      settings: {
        sources: { ...(store.state.settings.sources || {}), people: { ...p.binding, write: cur ? cur.write : true } },
      },
      text: 'πηγή προσωπικού ' + path.basename(p.file) + ' › ' + p.binding.sheet,
    });
  srcMeta.set('people', {
    snap: p.binding.own
      ? ownSnap(p.sheet, p.binding, store.state.people)
      : withOwnSnap(
          snapFromSheet(p.sheet, p.binding, store.state.people),
          store.state,
          p.sheet,
          p.binding,
          heldFor(p.binding),
        ),
    keys: [],
    mtime: p.stamp.mtime,
    size: p.stamp.size,
    hash: tableHash(p.sheet, p.binding),
    at: stampNow(),
    pending: false,
    error: undefined,
    locked: false,
    hold: undefined,
  });
  // posts and out-of-strength of the same file were read together
  const linked = (['posts', 'outside'] as ListKind[]).filter((k) => {
    const x = bindingOf(k);
    return x && path.resolve(x.file) === path.resolve(p.file);
  });
  Promise.all(linked.map((k) => markSynced(k, bindingOf(k)!))).then(notify, (e) => console.error('roster linked', e));
  notify();
}

/**
 * «Φέρε κι άλλους…» (PD.2a): the rows of the preview that `token` kept go in as the men of a guest ΕΣΣΟ of the settings, in
 * ONE `importPeople` command (one undo). Organic men are never changed or put out (`guestRows`), nothing is deactivated, and
 * the file is NOT linked: `sources.json` and the binding of the Δυναμολόγιο stay as they are.
 */
export function applyGuests(
  p: { rows: ImportRow[]; file: string },
  token: string,
  want: { s: string; y: number },
  answer: (r: ReturnType<typeof runCmd>) => CmdResult,
): CmdResult {
  const st = store.state.settings;
  const g = guestsOn(st)?.find((x) => x.s === want.s && x.y === want.y);
  if (!g) return fail('Η ΕΣΣΟ δεν είναι στη λίστα της μονάδας (Ρυθμίσεις › Μονάδα και έντυπα › Λειτουργία).');
  const made = guestRows(store.state, p.rows, g, today());
  if (!made.rows.length) return fail('Δεν υπάρχουν νέοι στρατιώτες στο αρχείο: όσοι υπάρχουν στην εφαρμογή δεν αλλάζουν.');
  pending.delete(token);
  try {
    store.backup('πριν-εισαγωγή');
  } catch (e) {
    return fail('Δεν πάρθηκε αντίγραφο ασφαλείας πριν την εισαγωγή: ' + String(e));
  }
  return answer(runCmd({ t: 'importPeople', rows: made.rows, source: path.basename(p.file), deactivateMissing: false }));
}

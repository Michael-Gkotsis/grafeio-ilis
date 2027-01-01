// The memory of the forms already made (`data/forms.json`) and their automatic refresh.
//
// Purpose: `readOuts` / `writeOuts` / `rememberOut` / `lastDay` keep the list of made forms; `regenForms` rewrites
//   the ones whose data changed, unless the user changed the file by hand or it is open in Excel.
// Does NOT: make the form export itself (service.ts) or decide when the refresh runs (the auto-write in main.ts).
// Owner layer: main (architecture), `features/exports`. Imports app/*, shared/*, core files and `build.ts`.
// Why: the export and the auto-write both read this list; moved verbatim from main.ts (Phase 4.2b). `forms.json` is a
//   frozen data contract (CLAUDE.md rule 3).
// Covering test: test/forms*.test.ts and test/exports*.test.ts; `npm run bench:golden`.
import fs from 'fs';
import path from 'path';
import { writeAll, writeJson } from '../../files';
import { nowHM, pskDays, today, type ISODate } from '../../../shared/dates';
import { preflight } from '../../../shared/preflight';
import type { ExportKind } from '../../../shared/api';
import { PREV_EVERY, stamp } from '../../sources';
import { OUTS_FILE } from '../../app/paths';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { readMeta, writeMeta } from '../../app/meta';
import { noteMade } from '../../../core/forms/madeDays';
import type { OutRec } from '../../app/types';
import { X, produce } from './build';
import { OwnOnlyError } from './forms';
import { seatsOfDays } from '../../../core/forms/paperSeats';
import { holdsBack, staleText } from './staleHold';
import { followRename, kindRenamed, retireRenamed } from './renamedKind';
import { poolsNow } from '../org/poolCache';
import { dutyState } from './dutyState';
import { logPaper } from './paperLog';

// ------------------------------------------------------------------ Excel files already made: they update themselves
// Every form made for today or a later day is written again when something changes in the app (Michael, 11/10).
// If the content did not change it is not touched; if it is open in Excel or the pre-check finds an error, it waits.
// vhash, mtime, size: what the app wrote, to tell whether the user changed it by hand afterwards
/** The remembered made forms (`data/forms.json`); an unreadable or missing file is an empty list. */
export const readOuts = (): OutRec[] => {
  try {
    return JSON.parse(fs.readFileSync(OUTS_FILE, 'utf8'));
  } catch {
    return [];
  }
};
/** Saves the remembered made forms; a failure is logged, never thrown. */
export const writeOuts = (l: OutRec[]) => {
  try {
    writeJson(OUTS_FILE, l);
  } catch (e) {
    console.error('forms.json', e);
  }
};
/** The last day a made form still covers (ISODate; the ΠΣΚ Sunday, or the 31st of a check grid's month). */
export const lastDay = (o: { kind: ExportKind; date: ISODate }) =>
  o.kind === 'frouraPsk' || o.kind === 'outsPsk'
    ? pskDays(o.date)[2]
    : o.kind === 'check'
      ? o.date.slice(0, 7) + '-31'
      : o.date;
/** Remembers a just-made form (replacing the same file), dropping those whose last day has passed. */
export function rememberOut(o: OutRec) {
  const t = today();
  const all = readOuts();
  const prev = all.find((x) => x.file === o.file);
  // the unit changed ΗΚΑΙ ↔ ΗΚΑΛ: the paper of the same day with the old name goes to «_προηγούμενα» (P-216 a)
  const kept = retireRenamed(all, o);
  // the print of this file is not forgotten when the file is made again: the state of the paper needs it (PR 2.8)
  const printed = prev?.printedAt
    ? {
        printedAt: prev.printedAt,
        printedDay: prev.printedDay,
        printedHash: prev.printedHash,
        printedSeats: prev.printedSeats,
      }
    : {};
  writeOuts([...kept.filter((x) => x.file !== o.file && lastDay(x) >= t), { ...printed, madeDay: t, ...o }]);
  logPaper({ kind: o.kind, day: o.date }, t + 'T' + o.at);
  const made = noteMade(readMeta().madeDays, o.kind, o.date as ISODate);
  if (made) writeMeta({ madeDays: made });
}

/**
 * True when `file` is on disk with exactly the content `hash` (the `zipHash` of the bytes the writer just made): the
 * export then does not write it again, so there is no new version and no copy in «_προηγούμενα» (P-068, P-077 d).
 */
export async function sameOnDisk(file: string, hash: string): Promise<boolean> {
  try {
    return (await X.zipHash(await fs.promises.readFile(file))) === hash;
  } catch {
    return false; // missing or not a zip: write it
  }
}

/**
 * Remembers that the print window printed `file`: the paper on the desk is this content. A later write with other
 * content makes the state «Άλλαξε μετά την εκτύπωση» (core/forms/paperState.ts). A file the app does not track is ignored.
 * @returns true when a record changed (the screens need a new status)
 */
export function markPrinted(file: string): boolean {
  const f = path.resolve(file);
  const list = readOuts();
  const rec = list.find((o) => path.resolve(o.file) === f);
  if (!rec) return false;
  rec.printedAt = nowHM();
  rec.printedDay = today();
  rec.printedHash = rec.hash;
  if (rec.kind === 'froura' || rec.kind === 'frouraPsk')
    rec.printedSeats = seatsOfDays(
      store.state.guards,
      rec.kind === 'frouraPsk' ? pskDays(rec.date as ISODate) : [rec.date as ISODate],
    );
  writeOuts(list);
  logPaper(
    { kind: rec.kind, day: rec.date, print: { hash: rec.printedHash, seats: rec.printedSeats } },
    rec.printedDay + 'T' + rec.printedAt,
  );
  return true;
}
/** The history line of an automatic rewrite (not undoable: it is a file, not data). */
function auditRefresh(file: string, day: ISODate): void {
  store.addAudit(
    {
      at: nowHM(),
      day,
      text: 'Ενημερώθηκε μόνο του το ' + path.basename(file) + ' (άλλαξαν δεδομένα)',
      files: [path.basename(file)],
      source: 'auto',
      undoable: false,
    },
    null,
    false,
  );
}
/**
 * Refreshes the made forms in the I/O queue; true when at least one file was rewritten.
 * @param settingsOnly the refresh comes only from a change of the settings: a form of today or an earlier day that
 *   would change is NOT written, it gets `stale` (the user rewrites it with «Ξαναγράψε το»)
 */
export const regenForms = (settingsOnly = false) => serial(() => regenFormsNow(settingsOnly));
async function regenFormsNow(settingsOnly: boolean): Promise<boolean> {
  const t = today();
  const list = readOuts().filter((o) => lastDay(o) >= t);
  let any = false;
  for (const o of list) {
    if (!fs.existsSync(o.file)) {
      o.error = undefined;
      o.pending = false;
      continue;
    } // the user deleted it: we do not make it again
    if (o.manual) continue;
    try {
      // The user corrected it by hand in Excel: we do not overwrite it. It comes out again only with the app's button.
      const st = stamp(o.file);
      if (st && o.vhash && (st.mtime !== o.mtime || st.size !== o.size)) {
        if ((await X.valuesHash(await fs.promises.readFile(o.file))) !== o.vhash) {
          o.manual = true;
          o.pending = false;
          o.error =
            "Το άλλαξες με το χέρι στο Excel, οπότε δεν ξαναγράφεται μόνο του. Αν θες τα νέα στοιχεία της εφαρμογής, βγάλ' το ξανά από την εφαρμογή.";
          continue;
        }
        o.mtime = st.mtime;
        o.size = st.size; // merely opened and saved: same values
      }
      const s = store.state;
      const errs = preflight(o.kind, dutyState(o.kind, s, poolsNow()), o.date).filter((c) => c.level === 'err');
      if (errs.length) {
        o.pending = true;
        o.error = 'Ο προέλεγχος βρήκε λάθος: ' + errs[0].text;
        continue;
      }
      const r = await produce(o.kind, o.date, s, o.sigs, o.headId, o.appTpl);
      const h = await X.zipHash(r.data);
      if (h === o.hash && !kindRenamed(path.basename(o.file), r.name)) {
        o.pending = false;
        o.error = undefined;
        o.stale = undefined;
        continue;
      }
      if (holdsBack(settingsOnly, o.date, t)) {
        o.pending = false;
        o.error = undefined;
        o.stale = staleText(o.date, t);
        continue;
      }
      followRename(o, r.name); // ΗΚΑΙ → ΗΚΑΛ: new name, the old file goes to «_προηγούμενα» (P-216 a)
      // an automatic rewrite keeps a copy in «_προηγούμενα» only every few minutes (P-253 c)
      await writeAll([{ dir: path.dirname(o.file), name: path.basename(o.file), data: r.data }], {
        prevEvery: PREV_EVERY,
      });
      o.hash = h;
      o.madeDay = t;
      o.vhash = await X.valuesHash(r.data);
      Object.assign(o, stamp(o.file) || {});
      o.at = nowHM();
      o.pending = false;
      o.error = undefined;
      o.stale = undefined;
      any = true;
      auditRefresh(o.file, t);
    } catch (e) {
      // a πυροβολαρχία with no own ΗΚΑΠ file has nothing to refresh: skip quietly (PB.2b)
      if (e instanceof OwnOnlyError) {
        o.pending = false;
        continue;
      }
      o.pending = true;
      o.error = e instanceof Error ? e.message : String(e);
    }
  }
  writeOuts(list);
  if (any) store.flush();
  return any;
}

// The form export: pre-check, fill, write, remember, open or print.
//
// Purpose: `exportGuarded` (one export at a time, one-minute limit) around `exportFile`, and the print-preview hook the
//   export uses to print instead of opening Excel.
// Does NOT: fill the forms (build.ts), keep the list of made forms (outs.ts), register IPC (ipc.ts) or own the print
//   window (`features/print`): that feature imports `features/forms`, which imports this one, hence the hook.
// Owner layer: main (architecture), `features/exports`. Imports app/*, shared/*, core files, `features/commands`.
// Why: moved verbatim from main.ts (Phase 4.2b). The print preview cannot be imported (Phase 4.5: print -> forms ->
//   exports -> print would be an import cycle), so main.ts installs it once with `onPrintPreview`.
// Covering test: test/exports*.test.ts, test/preflight*.test.ts; `npm run bench:golden`.
import path from 'path';
import { shell } from 'electron';
import { LockedError } from '../../files';
import { hasErrors, preflight } from '../../../shared/preflight';
import { nowHM, pskDays, today, type ISODate } from '../../../shared/dates';
import { hkLvOn } from '../../../shared/domain';
import { hkaiResultWarnings } from '../../../shared/hkaiText';
import type { ExportKind, ExportOpts, ExportResult } from '../../../shared/api';
import type { AppState } from '../../../shared/domain';
import { TemplateError } from '../../exports';
import { stamp } from '../../sources';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { fail, runCmd } from '../commands';
import { X, produce } from './build';
import { withAdvice } from '../../../core/excel-in/cellMapAdvice';
import { formDirChecked, formOf, mapButton, mapOpenOf, ownOnlyFail, tplStopOf } from './forms';
import { oldOnce } from './oldOnce';
import { readOuts, rememberOut } from './outs';
import { DirWriteError } from './dirProblem';
import { writePaper } from './paperWrite';
import { poolsNow } from '../org/poolCache';
import { dutyState } from './dutyState';

/** What the print preview answers: opened, or the reason it did not. */
type PreviewResult = { ok: true } | { ok: false; error: string };
type PreviewHook = (file: string, warnings?: string[], onClosed?: () => void) => Promise<PreviewResult>;
let preview: PreviewHook = () => {
  throw new Error('onPrintPreview was not installed'); // loud on purpose: a silent skip would drop the printing
};

/**
 * Installs the print preview (`printPreview` of `features/print`) that the exports use to print a just-made file.
 * main.ts installs it once while it loads, before any export can run.
 * @decision Phase 4.2b: a hook instead of an import. Phase 4.5 kept it: `features/print` needs `knownPath` of
 *   `features/forms`, which needs this feature's `readOuts`, so a direct import would close a cycle (the
 *   architecture test refuses it).
 */
export function onPrintPreview(fn: PreviewHook): void {
  preview = fn;
}

/**
 * Opens the print preview of `file` (the hook above).
 * @param warnings the warnings of the export: the window shows them before «Εκτύπωση» (P-128)
 * @param onClosed called once when the window is gone (a temp file can go then, PR 2.26)
 */
export const printPreview: PreviewHook = (file, warnings, onClosed) => preview(file, warnings, onClosed);

// One export at a time, and never an endless wait: if something hangs (slow disk, antivirus), after EXPORT_MAX
// the button unlocks with a message instead of staying on «Δημιουργία…»
const EXPORT_MAX = 60000;
let exporting = false;
/**
 * Exports one form with the single-export guard and the time limit.
 * @param date ISODate, local time
 * @returns the file and warnings, or `{ ok: false, error }`; never throws.
 */
export async function exportGuarded(kind: ExportKind, date: ISODate, opts: ExportOpts): Promise<ExportResult> {
  // ΗΚΑΠ with no Excel of the unit: nothing is checked or written (PB.2b)
  const stopped = ownOnlyFail(kind, store.state);
  if (stopped) return stopped;
  if (exporting) return { ok: false, error: 'Βγαίνει ήδη άλλο έντυπο. Περίμενε να τελειώσει και ξαναπάτα.' };
  exporting = true;
  let timer: NodeJS.Timeout | undefined;
  const slow = new Promise<ExportResult>((res) => {
    timer = setTimeout(
      () =>
        res({
          ok: false,
          error:
            'Η εξαγωγή άργησε πάνω από ένα λεπτό. Δες αν ο φάκελος των Excel είναι σε USB ή δίσκο δικτύου που δεν απαντά (Ρυθμίσεις → Φάκελος για τα Excel) και ξαναπάτα.',
        }),
      EXPORT_MAX,
    );
  });
  const work = exportFile(kind, date, opts);
  try {
    return await Promise.race([work, slow]);
  } finally {
    clearTimeout(timer);
    work.finally(() => {
      exporting = false;
    });
  }
}

/** «Ξαναγράψε το»: the signatures, header and form choice that the made file of this day had stay (what the caller gave wins). */
function againOpts(kind: ExportKind, date: ISODate, o: ExportOpts): ExportOpts {
  const was = readOuts().find((x) => x.kind === kind && x.date === date);
  if (!was) return o;
  return {
    ...o,
    sigs: o.sigs ?? was.sigs,
    headId: o.headId ?? was.headId,
    appTpl: o.appTpl ?? was.appTpl,
  };
}

/** L4.2: a unit's duty paper is checked on the same state it is made from (a company man in a seat is known). */
const checksOf = (kind: ExportKind, s: AppState, date: ISODate) =>
  preflight(kind, dutyState(kind, s, poolsNow()), date);

/** Checks, makes, writes and remembers one form, then opens or prints it; `exportGuarded` is the guarded entry. */
async function exportFile(kind: ExportKind, date: ISODate, given: ExportOpts): Promise<ExportResult> {
  const opts = given.again ? againOpts(kind, date, given) : given;
  try {
    const s = store.state;
    // Pre-check: with ✕ no form comes out, with ⚠ it needs a confirmation that is written to the history
    const checks = checksOf(kind, s, date);
    if (hasErrors(checks))
      return { ok: false, error: 'Ο προέλεγχος βρήκε λάθη που πρέπει να διορθωθούν πρώτα', checks };
    if (checks.length && !opts.ack) {
      // the unit's own file is in use: the window offers «Μία φορά με το έντυπο της εφαρμογής» (PR 2.13)
      const own = opts.appTpl ? undefined : mapButton(kind, s);
      return { ok: false, error: 'Θέλει επιβεβαίωση', checks, needAck: true, ...(own ? { ownForm: own } : {}) };
    }
    const { r, out, where, drop } = await serial(async () => {
      const r = await produce(kind, date, s, opts.sigs, opts.headId, opts.appTpl);
      // a folder not on this PC: the default folder, with a warning (P-224); `opts.dir` = «άλλο φάκελο», this time only (P-173)
      const where: { dir: string; warn?: string } = opts.dir ? { dir: opts.dir } : formDirChecked(formOf(kind, s), date);
      const hash = await X.zipHash(r.data);
      const w = await writePaper(where.dir, r.name, r.data, hash, !!opts.print);
      const out = w.out;
      // a temp file for a print is not a made paper (not remembered); the signatures stay for the automatic refreshes
      if (!w.drop)
        rememberOut({
          form: formOf(kind, s),
          kind,
          date,
          file: out,
          at: nowHM(),
          hash,
          vhash: await X.valuesHash(r.data),
          ...(stamp(out) || {}),
          ...(opts.sigs ? { sigs: opts.sigs } : {}),
          ...(opts.headId ? { headId: opts.headId } : {}),
          ...(opts.appTpl ? { appTpl: true } : {}),
        });
      return { r, out, where: { ...where, warn: w.warn ?? where.warn }, drop: w.drop };
    });
    // ΗΚΑΙ: the «3. Άδειες» that was used stays for the day (else a new default would change the re-export)
    if (kind === 'hkai') runCmd({ t: 'freezeHkaiLv', date, on: hkLvOn(s, date) });
    for (const d of kind === 'frouraPsk' || kind === 'outsPsk' ? pskDays(date) : [date])
      if (!drop) runCmd({ t: 'printed', date: d, at: nowHM(), files: [path.basename(out)], dir: path.dirname(out) });
    for (const c of checks)
      store.addAudit(
        {
          at: nowHM(),
          day: today(),
          text: 'Βγήκε ' + path.basename(out) + ' με προειδοποίηση: ' + c.text,
          files: [],
          source: 'app',
          undoable: false,
        },
        null,
        false,
      );
    if (checks.length) store.flush();
    const own = [...(r.warnings || []), ...(kind === 'hkai' ? hkaiResultWarnings(s, date) : [])];
    // the old-cells warning of the unit's form shows once for each form and day (PR 2.15, P-158)
    const warnings = oldOnce(formOf(kind, s), date, own);
    if (where.warn) warnings.push(where.warn);
    // «Εκτύπωση»: the Excel is written as always and the print preview opens instead of Excel
    if (opts.print) {
      const p = await printPreview(out, warnings, drop);
      if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
    } else if (opts.open) shell.openPath(out);
    const mapOpen = mapOpenOf(kind, store.state, warnings);
    // an ΗΚΑΙ warning on a unit's form ends with what to do next (P-114)
    return { ok: true, file: out, warnings: withAdvice(warnings), ...(mapOpen ? { mapOpen } : {}) };
  } catch (e) {
    if (e instanceof LockedError) return { ok: false, error: e.message, locked: true };
    if (e instanceof DirWriteError) return { ok: false, error: e.message, dirStop: e.dirStop };
    if (e instanceof TemplateError) {
      // with the app's own form there is no unit file to map
      const tplStop = opts.appTpl ? undefined : tplStopOf(kind, store.state, e);
      const checks = [{ level: 'err' as const, text: e.message }];
      return { ok: false, error: e.message, checks, ...(tplStop ? { tplStop } : {}) };
    }
    return fail(e);
  }
}

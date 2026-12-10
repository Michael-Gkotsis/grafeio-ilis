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
import { writeAll, LockedError } from '../../files';
import { hasErrors, preflight } from '../../../shared/preflight';
import { nowHM, pskDays, today, type ISODate } from '../../../shared/dates';
import { hkLvOn, type AppState } from '../../../shared/domain';
import { hkaiResultWarnings } from '../../../shared/hkaiText';
import type { ExportKind, ExportOpts, ExportResult } from '../../../shared/api';
import { TemplateError } from '../../exports';
import { stamp } from '../../sources';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { fail, runCmd } from '../commands';
import { X, produce } from './build';
import { withAdvice } from '../../../core/excel-in/cellMapAdvice';
import { formDirChecked, formOf, mapButton, mapOpenOf, tplStopOf } from './forms';
import { oldOnce } from './oldOnce';
import { readOuts, rememberOut, sameOnDisk } from './outs';

/** What the print preview answers: opened, or the reason it did not. */
type PreviewResult = { ok: true } | { ok: false; error: string };
type PreviewHook = (file: string, warnings?: string[]) => Promise<PreviewResult>;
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
 */
export const printPreview: PreviewHook = (file, warnings) => preview(file, warnings);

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

/**
 * The warnings of an export result: the ones of the fill, the ΗΚΑΙ leaves one, and the old-cells warning only the first time for
 * this form and day (PR 2.15, P-158).
 */
const resultWarnings = (kind: ExportKind, s: AppState, date: ISODate, own: string[]): string[] =>
  oldOnce(formOf(kind, s), date, [...own, ...(kind === 'hkai' ? hkaiResultWarnings(s, date) : [])]);

/** Checks, makes, writes and remembers one form, then opens or prints it; `exportGuarded` is the guarded entry. */
async function exportFile(kind: ExportKind, date: ISODate, given: ExportOpts): Promise<ExportResult> {
  const opts = given.again ? againOpts(kind, date, given) : given;
  try {
    const s = store.state;
    // Pre-check: with ✕ no form comes out, with ⚠ it needs a confirmation that is written to the history
    const checks = preflight(kind, s, date);
    if (hasErrors(checks))
      return { ok: false, error: 'Ο προέλεγχος βρήκε λάθη που πρέπει να διορθωθούν πρώτα', checks };
    if (checks.length && !opts.ack) {
      // the unit's own file is in use: the window offers «Μία φορά με το έντυπο της εφαρμογής» (PR 2.13)
      const own = opts.appTpl ? undefined : mapButton(kind, s);
      return { ok: false, error: 'Θέλει επιβεβαίωση', checks, needAck: true, ...(own ? { ownForm: own } : {}) };
    }
    const { r, out, where } = await serial(async () => {
      const r = await produce(kind, date, s, opts.sigs, opts.headId, opts.appTpl);
      // a folder of a drive that is not on this PC: the default folder of the app, with a warning (P-224)
      const where = formDirChecked(formOf(kind, s), date);
      const hash = await X.zipHash(r.data);
      const target = path.join(where.dir, r.name);
      // the same content as the file on disk: nothing is written, so no new version and no copy (P-068, P-077 d)
      const out = (await sameOnDisk(target, hash))
        ? target
        : (await writeAll([{ dir: where.dir, name: r.name, data: r.data }]))[0];
      // the signatures of this time stay for the automatic refreshes of the same file too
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
      return { r, out, where };
    });
    // ΗΚΑΙ: the «3. Άδειες» that was used stays for the day (else a new default would change the re-export)
    if (kind === 'hkai') runCmd({ t: 'freezeHkaiLv', date, on: hkLvOn(s, date) });
    for (const d of kind === 'frouraPsk' || kind === 'outsPsk' ? pskDays(date) : [date])
      runCmd({ t: 'printed', date: d, at: nowHM(), files: [path.basename(out)] });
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
    const warnings = resultWarnings(kind, s, date, r.warnings || []);
    if (where.warn) warnings.push(where.warn);
    // «Εκτύπωση»: the Excel is written as always and the print preview opens instead of Excel
    if (opts.print) {
      const p = await printPreview(out, warnings);
      if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
    } else if (opts.open) shell.openPath(out);
    const mapOpen = mapOpenOf(kind, store.state, warnings);
    // an ΗΚΑΙ warning on a unit's form ends with what to do next (P-114)
    return { ok: true, file: out, warnings: withAdvice(warnings), ...(mapOpen ? { mapOpen } : {}) };
  } catch (e) {
    if (e instanceof LockedError) return { ok: false, error: e.message, locked: true };
    if (e instanceof TemplateError) {
      // with the app's own form there is no unit file to map
      const tplStop = opts.appTpl ? undefined : tplStopOf(kind, store.state, e);
      const checks = [{ level: 'err' as const, text: e.message }];
      return { ok: false, error: e.message, checks, ...(tplStop ? { tplStop } : {}) };
    }
    return fail(e);
  }
}

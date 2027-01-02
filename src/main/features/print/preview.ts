// The print preview window: the open jobs, the one-at-a-time gate and the window itself.
//
// Purpose: `printJobs` (one entry per open preview window), `printPage` (open the Excel and write the preview page)
//   and `printPreview` (wait for the gate, create the window, register the job, clean up when it closes).
// Does NOT: lay out pages (`main/print.ts`), answer the window's IPC (ipc.ts) or decide which files may be printed
//   (`printFile` in ipc.ts).
// Owner layer: main (architecture), `features/print`. Imports app/*, prefs.ts, the print engine, `features/commands`.
// Why: moved verbatim from main.ts (Phase 4.5). `printJobs` and the gate are single module-level instances, owned
//   here: the exports, the reports and the window's IPC all go through this one file, so previews stay serial.
// Covering test: test/print*.test.ts; `npm run bench:golden` (print geometry); the Electron comparison in the PR.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { app, BrowserWindow } from 'electron';
import { readMeta } from '../../app/meta';
import { win } from '../../app/state';
import type { PrintJob } from '../../app/types';
import { openBook, previewHtml, printKey, readableOnA4, renderOpen } from '../../print';
import { fail } from '../commands';
import { printSetup } from './formPreview';

/** The open print windows, by the id of their webContents; the window's IPC handlers find their job here. */
export const printJobs = new Map<number, PrintJob>();

/**
 * Opens the Excel file and writes the preview page to a temp .html (the window is not created here).
 * @param sheets the sheets asked for; without them, the remembered ones, else all visible sheets
 * @param fix the form has «Σταθερό μέγεθος γραμμάτων» (@decision Michael 4/11): «Όσες χρειάζονται» pages with the
 *   Excel's own letter size, over whatever was saved
 * @param rep the file is a form of «Έντυπα» (see `printSetup`: it no longer changes the first proposal)
 * @param warnings the warnings of the export, shown in the window before «Εκτύπωση» (P-128)
 * @param noPdf the window offers no «PDF…»: the sheets may leave the app only on paper
 */
export async function printPage(
  file: string,
  sheets?: string[],
  fix?: boolean,
  rep?: boolean,
  warnings?: string[],
  fitWarn?: string,
  own?: string,
  noPdf?: boolean,
): Promise<Omit<PrintJob, 'file'>> {
  const book = await openBook(await fs.promises.readFile(file));
  const { key, base, opts, want } = await printSetup(
    book,
    file,
    readMeta().printPrefs?.[own ?? printKey(file)],
    sheets,
    fix,
    rep,
    own,
  );
  const remember = true;
  const doc = await renderOpen(book, { file: path.basename(file), sheets: want, layout: opts });
  const small = !!fitWarn && !(await readableOnA4(book, want, opts));
  const shown = small ? [...(warnings ?? []), fitWarn] : warnings;
  const tmp = path.join(app.getPath('temp'), 'grafeio-print-' + crypto.randomUUID() + '.html');
  await fs.promises.writeFile(
    tmp,
    previewHtml(doc, path.basename(file), {
      opts,
      remember,
      duplex: !!readMeta().printDuplex,
      warnings: shown,
      noPdf,
    }),
  );
  return { tmp, sheets: doc.sheets.map((x) => x.name), book, key, base, opts, ...(noPdf ? { noPdf: true as const } : {}) };
}
/** The options of every window that shows the preview page (also the hidden one of a PDF). */
export const PRINT_WEB = () => ({
  preload: path.join(__dirname, '..', 'preload', 'print.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
});
// One preview at a time («Τύπωσε όλα» in Έντυπα ημέρας): the next one opens when the previous one is closed
let previewGate: Promise<void> = Promise.resolve();
/**
 * Opens the print preview window of an Excel file, after the previous preview has been closed (the gate).
 * @param sheets the sheets to show; without them, the remembered ones, else all visible sheets
 * @param fix see `printPage`
 * @param rep see `printPage`
 * @param warnings see `printPage`
 * @param fitWarn a warning to add when the sheets cannot print on A4 with letters of 7 pt or more
 * @param own the file has its own pages (see `printSetup`)
 * @param noPdf see `printPage`
 * @param onClosed called once when the window is gone, or when it did not open (a temp file can be removed then)
 * @returns `{ ok: true }` once the window is loading, or `{ ok: false, error }`; never throws.
 */
export async function printPreview(
  file: string,
  sheets?: string[],
  fix?: boolean,
  rep?: boolean,
  warnings?: string[],
  onClosed?: () => void,
  fitWarn?: string,
  own?: string,
  noPdf?: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const prev = previewGate;
  let free = () => {};
  previewGate = new Promise<void>((r) => {
    free = r;
  });
  await prev;
  try {
    const p = await printPage(file, sheets, fix, rep, warnings, fitWarn, own, noPdf);
    const pw = new BrowserWindow({
      parent: win || undefined,
      modal: !!win,
      width: 1280,
      height: 880,
      minWidth: 820,
      minHeight: 520,
      show: false,
      title: 'Εκτύπωση · ' + path.basename(file),
      backgroundColor: '#5f6368',
      webPreferences: PRINT_WEB(),
    });
    pw.setMenu(null);
    const id = pw.webContents.id;
    printJobs.set(id, { file, ...p });
    pw.once('ready-to-show', () => {
      if (win && win.isMaximized()) pw.maximize();
      pw.show();
    });
    pw.on('closed', () => {
      const j = printJobs.get(id);
      if (j) fs.rmSync(j.tmp, { force: true });
      printJobs.delete(id);
      free();
      onClosed?.();
    });
    try {
      await pw.loadFile(p.tmp);
    } catch (e) {
      pw.destroy();
      throw e;
    }
    return { ok: true };
  } catch (e) {
    free();
    onClosed?.();
    return fail(e);
  }
}

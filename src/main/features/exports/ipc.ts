// The IPC handlers of the exports: forms, own Excel books, the Ημερήσια Διαταγή Word and the absence calendar.
//
// Purpose: `registerExportsIpc`, `registerHdIpc` and `registerImerIpc` register the export channels of the contract.
// Does NOT: build or write a file itself (build.ts / service.ts do); open the print window (`features/print`'s preview
//   arrives through the `onPrintPreview` hook of service.ts).
// Owner layer: main (architecture), `features/exports`. Imports only app/*, ipc/*, shared/* and its own files.
// Why: part of taking the exports out of main.ts (Phase 4.2b). The handler bodies are unchanged and registered in the
//   original order by main.ts.
// Covering test: test/ipc-contract.test.ts (channels); the registration order and every handler text of the whole
//   boot closure were compared old vs new once (PR description).
import { pictureWarnings } from '../../shared/images';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { app, dialog, shell } from 'electron';
import { LockedError, writeAll } from '../../files';
import { today, type ISODate } from '../../../shared/dates';
import type { ExportKind } from '../../../shared/api';
import { weekOfficer } from '../../../core/model/unit';
import { cleanHd, hdHeadDate, hdTags, HD_SECTIONS, type HdDoc } from '../../../shared/hd';
import { headFor } from '../../../shared/docHead';
import { xlLook } from '../../../shared/xlLook';
import type { ImerReq } from '../../../shared/imer';
import type { Sig } from '../../../shared/sigs';
import { designMade, sigsOf } from '../../exports';
import { checkTemplate, splitWords, templateWords, unknownWarning } from '../../hdDocx';
import { makeHdDocx } from '../../hdDocxHead';
import { headWords } from '../../../core/forms/textWords';
import { handle } from '../../ipc/handle';
import { outputDir } from '../../app/dirs';
import { TPL_DIR, TPL_MAX } from '../../app/paths';
import { serial } from '../../app/serial';
import { store, win } from '../../app/state';
import { fail } from '../commands';
import { excel, made } from './build';
import { exportGuarded, printPreview } from './service';
import { fileNameOf } from '../../../shared/fileNames';
import { writeTempPrint } from '../reports/printOnly';
import { saveBuiltinHdTpl } from './hdTplSave';

/**
 * A month book of the cadre (plan, duties): a NEW file for the month `ym` (this month when `ym` is not YYYY-MM). With
 * `print` the print preview opens instead of Excel.
 */
async function monthExport(
  ym: string,
  print: boolean | undefined,
  build: (ym: string) => Promise<{ name: string; data: Buffer; warnings: string[] }>,
) {
  try {
    const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym)) ? String(ym) : today().slice(0, 7);
    const r = await build(m);
    const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
    const warnings: string[] = [...r.warnings];
    if (print) {
      const p = await printPreview(out, warnings);
      if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
    } else shell.openPath(out);
    return { ok: true as const, file: out, warnings };
  } catch (e) {
    return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
  }
}

/** Registers `exportFile`, `exportLists`, `exportCadre`, `exportRoster` and `exportWeapons`. */
export function registerExportsIpc() {
  handle('exportFile', (_e, kind: ExportKind, date: ISODate, opts) => exportGuarded(kind, date, opts || {}));
  // sigs: signatures for this time only (else Settings')
  handle('exportLists', async (_e, date: ISODate, sigs?: Sig[], headId?: string) => {
    try {
      const r = await made('lists', date, store.state, sigs, undefined, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      shell.openPath(out);
      return { ok: true, file: out, warnings: r.warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
  handle('exportCadre', async (_e, date: ISODate, sigs?: Sig[], headId?: string) => {
    try {
      const r = await made('cadre', date, store.state, sigs, undefined, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      shell.openPath(out);
      return { ok: true, file: out, warnings: r.warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
  // Cadre leave and exemptions: a NEW file (year, and the member's cid from his card)
  handle('exportCadreLeave', async (_e, year: number, cid?: string, sigs?: Sig[], headId?: string) => {
    try {
      const arg = { year: Math.floor(+year) || +today().slice(0, 4), cid };
      const r = await made('cadreLeave', today(), store.state, sigs, arg, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      shell.openPath(out);
      return { ok: true, file: out, warnings: r.warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
  // Cadre leave plan: a NEW file for the month ym; print: the print preview opens instead of Excel
  handle('exportCadrePlan', (_e, ym: string, print?: boolean, filter?: string, sigs?: Sig[], headId?: string) =>
    monthExport(ym, print, (m) =>
      made('cadrePlan', today(), store.state, sigs, { ym: m, filter: typeof filter === 'string' ? filter : 'all' }, headId),
    ),
  );
  // Cadre duties: a NEW file for the month ym with two sheets (per person, per day); print: the print preview opens
  handle('exportCadreDuty', (_e, ym: string, print?: boolean, sigs?: Sig[], headId?: string) =>
    monthExport(ym, print, (m) => made('cadreDuty', today(), store.state, sigs, { ym: m }, headId)),
  );
  // «Ημερολόγιο μήνα» of the soldiers: a NEW file for the month ym, one sheet per platoon; print: the print preview opens
  handle('exportMonthCal', (_e, ym: string, print?: boolean, sigs?: Sig[], headId?: string) =>
    monthExport(ym, print, (m) => made('monthCal', today(), store.state, sigs, { ym: m }, headId)),
  );
  handle('exportRoster', async (_e, date: ISODate, print?: boolean, sigs?: Sig[], headId?: string) => {
    try {
      const r = await made('rosterPrint', date, store.state, sigs, undefined, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      const warnings = r.warnings;
      if (print) {
        const p = await printPreview(out, warnings);
        if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
      } else shell.openPath(out);
      return { ok: true, file: out, warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
  // Weapons: one Excel, a sheet per filter; print: print preview of the weapons statement
  handle('exportWeapons', async (_e, date: ISODate, print?: boolean, sigs?: Sig[], headId?: string) => {
    try {
      const r = await made('weapons', date, store.state, sigs, undefined, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      const warnings = r.warnings;
      if (print) {
        const p = await printPreview(out, warnings);
        if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
      } else shell.openPath(out);
      return { ok: true, file: out, warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
}
/** Registers `exportHd`, `pickHdTpl` and `saveHdTpl` (the Ημερήσια Διαταγή Word). */
export function registerHdIpc() {
  // Ημερήσια Διαταγή: Word from the template (your own or the built-in one), or printing without Word in the app's
  // print preview
  handle('exportHd', async (_e, req: { date: ISODate; doc: HdDoc; print?: boolean; sigs?: Sig[]; headId?: string }) => {
    try {
      const s = store.state;
      const g = sigsOf(s, 'hd', req.sigs);
      const tags = hdTags(s.settings, req.date, cleanHd(req.doc), g.sigs ?? g.def);
      if (req.print) {
        // the same print preview as the Excel files (Michael, 4/11): the page becomes an Excel and opens there
        const r = await excel().hdBook(s, req.date, tags, HD_SECTIONS);
        const hdata = await designMade(r.data, s, 'hd', r.marks, req.headId, hdHeadDate(s.settings, req.date), req.date);
        // no .xlsx stays in the papers folder (P-061): the temp file goes when the print window closes
        const tmp = await writeTempPrint(app.getPath('temp'), crypto.randomUUID(), r.name, hdata);
        const p = await printPreview(tmp.file, undefined, tmp.drop);
        if (!p.ok) tmp.drop();
        return p.ok
          ? { ok: true, file: tmp.file, warnings: pictureWarnings(s.settings, 'hd', req.headId) }
          : { ok: false, error: 'Δεν άνοιξε η εκτύπωση: ' + p.error };
      }
      const own = s.settings.hdTpl?.file;
      let buf: Buffer | null = null;
      const warnings: string[] = [];
      if (own) {
        try {
          buf = await fs.promises.readFile(path.join(TPL_DIR, path.basename(own)));
          const warn = unknownWarning(splitWords(await templateWords(buf)).unknown);
          if (warn) warnings.push(warn);
        } catch {
          warnings.push('Το δικό σου πρότυπο Word δεν βρέθηκε: βγήκε με το έτοιμο.');
        }
      }
      // a designed header: at the {ΚΕΦΑΛΙΔΑ} place of the template (the built-in one has the «ΜΟΝΑΔΑ» line there), else
      // the first item of the document
      const hd = headFor(s.settings, 'hd', req.headId);
      const data = await makeHdDocx(buf, tags, hd && headWords(hd, req.date, s), {
        dateText: hdHeadDate(s.settings, req.date),
        font: xlLook(s.settings).font,
        week: weekOfficer(s.settings),
      });
      const [out] = await serial(() =>
        writeAll([
          {
            dir: outputDir(),
            name: fileNameOf(s.settings, 'hd', req.date, 'docx'),
            data,
          },
        ]),
      );
      shell.openPath(out);
      warnings.push(...pictureWarnings(s.settings, 'hd', req.headId));
      return { ok: true, file: out, warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
  handle('saveHdTpl', saveBuiltinHdTpl);
  handle('pickHdTpl', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Διάλεξε το Word που θα γίνει πρότυπο της Ημερήσιας Διαταγής',
      filters: [{ name: 'Word', extensions: ['docx'] }],
      properties: ['openFile'],
    });
    const src = res.canceled ? null : res.filePaths[0];
    if (!src) return null;
    try {
      if (fs.statSync(src).size > TPL_MAX) return fail('Το αρχείο είναι πάνω από 5 MB.');
      const buf = await fs.promises.readFile(src);
      const bad = await checkTemplate(buf);
      if (bad) return fail(bad);
      const file = crypto.randomUUID() + '.docx';
      await fs.promises.mkdir(TPL_DIR, { recursive: true });
      await fs.promises.writeFile(path.join(TPL_DIR, file), buf);
      return { ok: true, file, name: path.basename(src), ...splitWords(await templateWords(buf)) };
    } catch (e) {
      return fail(e);
    }
  });
}
/** Registers `exportImer` (the absence calendar). */
export function registerImerIpc() {
  // Ημερολόγιο κωλυομένων: Excel with a sheet per platoon from the screen (Δυναμολόγιο › Ημερολόγιο);
  // print: print preview
  handle('exportImer', async (_e, req: ImerReq, print?: boolean, sigs?: Sig[], headId?: string) => {
    try {
      const r = await made('imer', req.to, store.state, sigs, req, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      const warnings = r.warnings;
      if (print) {
        const p = await printPreview(out, warnings);
        if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
      } else shell.openPath(out);
      return { ok: true, file: out, warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e);
    }
  });
}

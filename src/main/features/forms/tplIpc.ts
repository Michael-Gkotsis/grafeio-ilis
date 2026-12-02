// The IPC handlers of the unit's own ΗΚΑΙ/ΗΚΑΛ template («Πρότυπο μονάδας»).
//
// Purpose: `registerTplIpc` registers `tplModel`, `tplTry`, `tplSave` and `tplRestore`: the model of the mapping
//   screen, the trial fill, the save (the command `adaptTpl`) and the copy with the formulas back.
// Does NOT: read or fill a file (src/main/tplAdapt.ts does), decide the mapping (core/excel-in/tplMap.ts) or change the
//   original template: only the one copy the user saves is written.
// Owner layer: main (architecture), `features/forms`. Imports app/*, `ipc/handle`, `features/exports`,
//   `features/commands`.
// Why: ported from main (#349–#351). A file that is not the bound template must be one the user picked with
//   «Template…» (`srcMeta.allowed`), like every other file the renderer names.
// Covering test: test/tpl-map.test.ts, test/ipc-contract.test.ts (channels).
import path from 'path';
import fs from 'fs';
import { dialog } from 'electron';
import type { FormKind } from '../../../shared/sources';
import type { TplReq } from '../../../core/excel-in/tplMap';
import { today } from '../../../core/lib/dates';
import { win, store } from '../../app/state';
import { srcMeta } from '../../app/bindings';
import { handle } from '../../ipc/handle';
import { modelOfFile, profileFor, restoreCopy, tryFill } from '../../tplAdapt';
import { fail, reply, runCmd } from '../commands';
import { formBinding, formTpl } from '../exports';

/** The file the mapping works on: the bound template, or a file the user picked with «Template…». Throws otherwise. */
function tplFile(f: FormKind, file?: string): string {
  if (f !== 'hkai') throw new Error('Η αντιστοίχιση αφορά την ΗΚΑΙ / ΗΚΑΛ');
  if (file && file !== formBinding(f).file && !srcMeta.allowed(file))
    throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Template…»');
  return file || formTpl(f);
}

/** The request from the renderer cleaned to its shape (it comes over IPC: nothing is trusted). */
const asReq = (r: TplReq): TplReq => ({
  choices: { cols: r?.choices?.cols || {}, rows: r?.choices?.rows || {}, words: r?.choices?.words || {} },
  creates: Array.isArray(r?.creates) ? r.creates : [],
  ...(typeof r?.sheet === 'string' ? { sheet: r.sheet } : {}),
  ...(typeof r?.name === 'string' ? { name: r.name.slice(0, 80) } : {}),
});

/** The copy with the formulas back: a save dialog; it never overwrites the original. */
async function restoreToCopy(f: FormKind, req: TplReq) {
  const file = tplFile(f, req?.file);
  const m = await modelOfFile(file, store.state, today(), req?.sheet);
  const out = await restoreCopy(m.sheets, m.buf, store.state, asReq(req));
  if (!out.applied) return fail('Δεν βρέθηκε σύνολο που να έχασε τον τύπο του');
  const base = path.basename(file).replace(/\.[^.]+$/, '');
  const pick = await dialog.showSaveDialog(win!, {
    title: 'Αποθήκευση αντιγράφου με τους τύπους',
    defaultPath: path.join(path.dirname(file), base + ' (με τύπους).xlsx'),
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  });
  if (pick.canceled || !pick.filePath) return null;
  if (path.resolve(pick.filePath) === path.resolve(file))
    return fail('Διάλεξε άλλο όνομα: το αρχικό αρχείο δεν αλλάζει ποτέ');
  await fs.promises.writeFile(pick.filePath, out.buffer);
  srcMeta.allow([pick.filePath]);
  return { ok: true as const, file: pick.filePath, applied: out.applied };
}

/** Registers the four template-mapping channels. */
export function registerTplIpc() {
  handle('tplModel', async (_e, f: FormKind, file?: string, sheet?: string) => {
    try {
      return (await modelOfFile(tplFile(f, file), store.state, today(), sheet)).model;
    } catch (e) {
      return fail(e);
    }
  });
  handle('tplTry', async (_e, f: FormKind, req: TplReq) => {
    try {
      const m = await modelOfFile(tplFile(f, req?.file), store.state, today(), req?.sheet);
      return await tryFill(m.sheets, m.buf, store.state, today(), asReq(req));
    } catch (e) {
      return fail(e);
    }
  });
  handle('tplSave', async (_e, f: FormKind, req: TplReq) => {
    try {
      const m = await modelOfFile(tplFile(f, req?.file), store.state, today(), req?.sheet);
      const r = asReq(req);
      const file = req?.file || formBinding(f).file;
      const fallback = m.model.profileName || (file ? path.basename(file).replace(/\.[^.]+$/, '') : undefined);
      const { profile, create } = profileFor(m.sheets, store.state, { ...r, name: r.name ?? fallback });
      const c = runCmd({
        t: 'adaptTpl',
        profile,
        create,
        text: profile.name ? '«' + profile.name + '»' : 'αντιστοίχιση',
      });
      return c.ok ? reply(c.text, false) : c;
    } catch (e) {
      return fail(e);
    }
  });
  handle('tplRestore', async (_e, f: FormKind, req: TplReq) => {
    try {
      return await restoreToCopy(f, req);
    } catch (e) {
      return fail(e);
    }
  });
}

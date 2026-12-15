// The IPC handlers of the unit's own ΗΚΑΙ/ΗΚΑΛ template («Πρότυπο μονάδας»).
//
// Purpose: `registerTplIpc` registers `tplModel`, `tplTry`, `tplSave` and `tplRestore`: the model of the mapping
//   screen, the trial fill, the save (the command `adaptTpl`) and the copy with the formulas back; and `listModel` and
//   `listTry` for the lists of another unit (#371).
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
import type { ListReq } from '../../../core/excel-in/listMap';
import { modelOfFile, profileFor, restoreCopy, tryFill, xlsxFile } from '../../tplAdapt';
import { off } from '../../offload';
import { listModelOf, listTry } from '../../tplLists';
import { fail, reply, runCmd } from '../commands';
import { formBinding, formTpl } from '../exports';

/** The file the mapping works on: the bound template, or a file the user picked with «Το Excel της μονάδας…». Throws otherwise. */
function tplFile(f: FormKind, file?: string): string {
  if (f !== 'hkai') throw new Error('Η αντιστοίχιση αφορά την ΗΚΑΙ / ΗΚΑΛ');
  if (file && file !== formBinding(f).file && !srcMeta.allowed(file))
    throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Το Excel της μονάδας…»');
  return file || formTpl(f);
}

/** The file of a list mapping (ΦΡΟΥΡΑ or Εξοδούχοι): the bound template, or a file the user picked with «Το Excel της μονάδας…». Throws otherwise. */
export function listFile(f: FormKind, file?: string): string {
  if (f !== 'froura' && f !== 'frouraSpen' && f !== 'outs')
    throw new Error('Η αντιστοίχιση λίστας αφορά τα έντυπα ΦΡΟΥΡΑ και Εξοδούχοι');
  const own = formBinding(f).file;
  if (file && file !== own && !srcMeta.allowed(file))
    throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Το Excel της μονάδας…»');
  const x = file || own;
  if (!x) throw new Error('Το έντυπο δεν έχει Excel της μονάδας: διάλεξε πρώτα «Το Excel της μονάδας…»');
  return x;
}

/** The list request from the renderer cleaned to its shape (it comes over IPC: nothing is trusted). */
const asListReq = (r: ListReq): ListReq => ({
  posts: Object.fromEntries(
    Object.entries(r?.posts || {}).filter(([k, v]) => typeof k === 'string' && typeof v === 'string'),
  ) as Record<string, string>,
  creates: Array.isArray(r?.creates)
    ? r.creates.filter((x) => typeof x?.name === 'string').map((x) => ({ name: x.name.slice(0, 60) }))
    : [],
  cols: Object.fromEntries(Object.entries(r?.cols || {}).filter(([, v]) => typeof v === 'number')) as Record<
    string,
    number
  >,
  rooms: Array.isArray(r?.rooms)
    ? r.rooms
        .filter((x) => typeof x?.sheet === 'string')
        .map((x) => ({ sheet: x.sheet, who: String(x.who || ''), on: !!x.on }))
    : [],
  show: Object.fromEntries(Object.entries(r?.show || {}).filter(([, v]) => v === 'keep' || v === 'remove')) as Record<
    string,
    'keep' | 'remove'
  >,
  add: Array.isArray(r?.add)
    ? r.add
        .filter((a) => typeof a?.value === 'string' && typeof a?.after === 'string' && typeof a?.like === 'string')
        .map((a) => ({ value: a.value, after: a.after, like: a.like }))
    : [],
  ...(r?.name === 'short' ? { name: 'short' as const } : {}),
  ...(r?.fit === true ? { fit: true as const } : {}),
  ...(r?.heads && typeof r.heads === 'object'
    ? {
        heads: Object.fromEntries(Object.entries(r.heads).filter(([, v]) => typeof v === 'string')) as Record<
          string,
          string
        >,
      }
    : {}),
  ...(typeof r?.sheet === 'string' ? { sheet: r.sheet } : {}),
});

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

/** Registers the list-mapping channels `listModel` and `listTry` (lists of another unit). */
function registerListIpc() {
  // on the Excel thread (offload), as `tplModel`: a big file does not freeze the window (check 25/11)
  handle('listModel', async (_e, f: FormKind, file?: string, sheet?: string) => {
    try {
      const x = listFile(f, file);
      const st = store.state;
      const form = f === 'outs' ? ('outs' as const) : ('froura' as const);
      return await off('listModel', [x, form, sheet], async () => (await listModelOf(x, st, form, sheet)).model, st);
    } catch (e) {
      return fail(e);
    }
  });
  handle('listTry', async (_e, f: FormKind, req: ListReq) => {
    try {
      const r = asListReq(req);
      const x = listFile(f, req?.file);
      const st = store.state;
      const d = today();
      const form = f === 'outs' ? ('outs' as const) : ('froura' as const);
      return await off(
        'listTry',
        [x, form, d, r],
        async () => {
          const m = await listModelOf(x, st, form, r.sheet);
          return listTry(m.sheets, m.buf, st, d, form, m.model.sheet, r);
        },
        st,
      );
    } catch (e) {
      return fail(e);
    }
  });
}

/** Registers the template-mapping channels (the ΗΚΑΙ / ΗΚΑΛ mapping and the list mapping). */
export function registerTplIpc() {
  registerListIpc();
  handle('tplModel', async (_e, f: FormKind, file?: string, sheet?: string) => {
    try {
      // heavy work (reading, trial fill) on the Excel thread: the window does not freeze on a slow PC; an .xls is converted here (queue, cache)
      const x = await xlsxFile(tplFile(f, file));
      const st = store.state;
      const d = today();
      return await off('tplModel', [x, d, sheet], async () => (await modelOfFile(x, st, d, sheet)).model, st);
    } catch (e) {
      return fail(e);
    }
  });
  handle('tplTry', async (_e, f: FormKind, req: TplReq) => {
    try {
      const x = await xlsxFile(tplFile(f, req?.file));
      const st = store.state;
      const d = today();
      const r = asReq(req);
      return await off(
        'tplTry',
        [x, d, r],
        async () => {
          const m = await modelOfFile(x, st, d, r.sheet);
          return tryFill(m.sheets, m.buf, st, d, r);
        },
        st,
      );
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

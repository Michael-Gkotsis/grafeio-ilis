// Shared parts of bench/all-data-e2e.mjs: the fake company (the office of bench/tableview-kit.mjs and the records it
// lacks: rooms, requests, notes, material, fuel, a move, a benefit measure, an exit), the reader of a made .xlsx and
// the way through the form page. Fake data only. Dev only.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';
import { FILES, TMP, norm, require, wait } from './levels-kit.mjs';
import { seedBig } from './tableview-kit.mjs';

const js = path.join(TMP, 'seed-ad.cjs');
await build({
  stdin: {
    contents: `
      import { Store } from './src/main/db';
      import { apply } from './src/shared/commands';
      import { addDays, today } from './src/shared/dates';
      import { mockRoomPlans, withMockPeople } from './src/renderer/shared/api/roomPlansMock';
      import { assetCfgOf } from './src/core/assets/assets';
      export const catsOf = (s) => assetCfgOf(s.settings, s).cats;
      export { forBuild, withBuilt } from './src/core/reports/builder';
      export { defaultPick } from './src/core/reports/picks';
      export { blankBuild } from './src/core/reports/presets';
      export async function extra(dir) {
        const s = new Store(dir, require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm'));
        await s.open();
        const T = today();
        let st = s.state, id = 0;
        const run = (c) => { st = apply(st, c, { today: T, newId: () => 'x' + ++id }).state; };
        st = { ...st, roomPlans: withMockPeople(mockRoomPlans(st), st) };
        const P = (k) => st.people[k].id;
        run({ t: 'addRequest', req: { pid: P(6), date: T, text: 'ΑΛΛΑΓΗ ΘΑΛΑΜΟΥ' } });
        run({ t: 'addRequest', req: { pid: P(7), date: T, text: 'ΑΔΕΙΑ ΕΞΕΤΑΣΕΩΝ' } });
        run({ t: 'addNote', note: { text: 'ΠΡΩΤΗ ΔΟΚΙΜΗ', pids: [P(9)] } });
        run({ t: 'addNote', note: { text: 'ΔΕΥΤΕΡΗ ΔΟΚΙΜΗ' } });
        const mat = catsOf(st).find((c) => c.kind === 'material');
        if (mat) for (const no of ['Υ-1', 'Υ-2', 'Υ-3'])
          run({ t: 'saveAsset', asset: { cat: mat.id, type: 'ΑΝΤΙΣΚΗΝΟ', no, qty: 2, state: 'ok' }, date: T });
        const veh = st.assets.find((a) => a.plate);
        run({ t: 'assetFuel', id: veh.id, date: T, litres: 40, km: veh.km + 10 });
        run({ t: 'declare', cmd: { type: 'APS', pids: [P(40)], from: addDays(T, -1), to: addDays(T, 5), note: 'ΚΕΝΤΡΟ ΔΟΚΙΜΗΣ', force: true } });
        run({ t: 'setMemberMeasure', cid: st.cadreList[4].id, mid: 'b:none', on: true, from: T });
        s.commit(st);
        s.flush();
        s.close();
        return { material: !!mat };
      }`,
    resolveDir: path.resolve('.'),
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: js,
  logLevel: 'error',
  external: ['electron'],
});
export const core = require(js);

export async function seedCompany(dir) {
  await seedBig(dir);
  return core.extra(dir);
}

export const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
export const stateOf = async (o) => (await api(o, 'boot')).state;
export const today = new Date().toLocaleDateString('sv');

const cell = (x) => {
  if (x instanceof Date) return x.toISOString().slice(0, 10).split('-').reverse().join('/');
  if (x && typeof x === 'object') return x.richText ? x.richText.map((t) => t.text).join('') : String(x.result ?? '');
  return x ?? '';
};
/** why: ExcelJS reads only parts named «sheet<n>.xml» and drops the copied sheets «sheet_a2.xml» with no word. */
async function plainNames(file) {
  const zip = await require('jszip').loadAsync(fs.readFileSync(file));
  const named = (t) => t.replace(/sheet_a(\d+)\.xml/g, (_, n) => `sheet${1000 + Number(n)}.xml`);
  const out = new (require('jszip'))();
  for (const [name, part] of Object.entries(zip.files)) {
    if (part.dir) continue;
    const text = /\.(xml|rels)$/.test(name);
    out.file(named(name), text ? named(await part.async('string')) : await part.async('nodebuffer'));
  }
  return out.generateAsync({ type: 'nodebuffer' });
}
/** Every sheet of a file: its rows as arrays of texts. */
export async function readBook(file) {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await plainNames(file));
  return wb.worksheets.map((ws) => {
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (r) => {
      const v = [];
      for (let c = 1; c <= ws.columnCount; c++) v.push(String(cell(r.getCell(c).value)));
      if (v.some((x) => x !== '')) rows.push(v);
    });
    return { sheet: ws.name, rows };
  });
}
/** The numbered rows of a made list (Α/Α in the first cell). */
export const dataRows = (book) => book[0].rows.filter((r) => /^\d+$/.test(r[0]) && r.slice(1).some((x) => x !== ''));
export const allText = (book) => book.flatMap((s) => s.rows.map((r) => r.join(' | '))).join('\n');

const xlsxUnder = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink() || /cache|orgs|backups|Πρότυπα| @ /.test(e.name)) continue;
    if (e.isDirectory()) xlsxUnder(p, out);
    else if (e.name.endsWith('.xlsx') && !e.name.includes(' @ ')) out.push(p);
  }
  return out;
};

export const step = async (o, name) => {
  await o.page.locator('.flow__step, [class*=flow] button').filter({ hasText: name }).first().click();
  await wait(700);
};
export async function newList(o) {
  await o.clearToasts();
  for (let i = 0; i < 2 && (await o.page.locator('[role=dialog], [role=alertdialog]').count()); i++)
    await o.page.keyboard.press('Escape');
  // why: a form page has no side menu; a reload is the shortest sure way back
  await o.reload();
  await o.nav('Έντυπα');
  await o.page.getByRole('tab', { name: /Τα έντυπά μου/ }).click();
  await o.click(/Νέο έντυπο/);
  await o.click(/^Απλή λίστα/);
  await wait(700);
}
/** «Έλεγχος» › «Αποθήκευση και Βγάλε»: the file the app wrote, read back. */
export async function makeFromScreen(o) {
  const before = new Set(xlsxUnder(o.root));
  await o.clearToasts();
  await step(o, 'Έλεγχος');
  await o.page.getByRole('button', { name: 'Αποθήκευση και Βγάλε' }).last().click();
  let file;
  for (let i = 0; i < 40 && !file; i++) {
    await wait(300);
    const again = o.page.getByRole('button', { name: 'Νέο αρχείο (2)' });
    if (await again.count()) await again.first().click();
    file = xlsxUnder(o.root).find((x) => !before.has(x));
  }
  if (!file) throw new Error('no file. toasts: ' + norm((await o.toasts()).join(' | ')));
  await wait(500);
  return { file, book: await readBook(file) };
}

let seq = 0;
const reportOf = (over) => ({
  id: 'ad' + ++seq,
  name: 'Δοκιμή ' + seq,
  tpl: 'adt' + seq,
  sheet: '',
  head: 1,
  cells: [],
  cols: [],
  pick: { ...core.defaultPick(), from: 'all', mode: 'all' },
  sort: 'name',
  day: 'today',
  out: 'file',
  ...over,
});
const run = async (o, r, tplFile) => {
  const res = await api(o, 'repRun', r, tplFile, await idsOf(o, r), today, false, false, { quiet: true, dup: 'new' });
  if (!res.ok) throw new Error('repRun: ' + res.error);
  return { file: res.file, warnings: res.warnings, book: await readBook(res.file) };
};
// the window sends the ids of the people of the list; these lists take every soldier in strength
const idsOf = async (o, r) =>
  r.kind === 'people' ? (await stateOf(o)).people.filter((p) => p.active).map((p) => p.id) : [];

/** A form the app makes, through the same two calls the window uses (`repBuild`, `repRun`). */
export async function makeByApi(o, opts, report) {
  const r = reportOf(report);
  const b = core.forBuild({ ...core.blankBuild(), ...opts }, r);
  const built = await api(o, 'repBuild', b, r.kind);
  if (!built.ok) throw new Error('repBuild: ' + built.error);
  return run(o, core.withBuilt(r, built, b), built.file);
}
/** A list on a file of the user: upload it, map the columns by their headings, run it. */
export async function makeOnOwnFile(o, file, fields) {
  await o.dlg(null, file);
  const up = await api(o, 'repUpload', 'people');
  if (!up?.ok) throw new Error('repUpload: ' + up?.error);
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const heads = wb.worksheets[0].getRow(up.insp.head).values;
  const cols = Object.entries(fields).map(([h, more]) => {
    // why: the app keeps the column number as Excel counts it (from 1)
    const c = heads.indexOf(h);
    if (c < 1) throw new Error('heading not found: ' + h);
    return { c, h, ...more };
  });
  const r = reportOf({ kind: 'people', tpl: up.tpl.id, sheet: up.insp.sheet, head: up.insp.head, cols });
  return { ...(await run(o, r, up.tpl.file)), insp: up.insp };
}
export async function ownFile() {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('ΛΙΣΤΑ');
  ws.getCell('A1').value = 'ΔΙΚΟ ΜΟΥ ΧΑΡΤΙ';
  ws.getRow(3).values = ['Α/Α', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΜΕΡΕΣ ΠΑΡΩΝ'];
  const file = path.join(FILES, 'diko-mou.xlsx');
  await wb.xlsx.writeFile(file);
  return file;
}
/** LibreOffice opens the file and prints it to PDF. */
export function soffice(file) {
  const dir = fs.mkdtempSync(path.join(TMP, 'pdf-'));
  execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, file], {
    stdio: 'ignore',
    timeout: 90000,
    env: { ...process.env, HOME: dir },
  });
  const pdf = fs.readdirSync(dir).find((f) => f.endsWith('.pdf'));
  return pdf ? fs.statSync(path.join(dir, pdf)).size : 0;
}

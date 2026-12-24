// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Shared parts of bench/tableview-e2e.mjs: the screen helpers, and the fake office written with the app's own `Store` and commands, the look into the `kv`
// rows, and the reader of an Excel file (python3 with openpyxl). Fake data only. Dev only.
import { execFileSync } from 'child_process';
import path from 'path';
import { build } from 'esbuild';
import fs from 'fs';
import { TMP, require, wait } from './levels-kit.mjs';

// ---- the fake office: about 60 soldiers in 4 rooms and 2 series, 12 cadre, a month of duties, statuses, weapons ----
const seedJs = path.join(TMP, 'seed-tv.cjs');
await build({
  stdin: {
    contents: `
      import { Store } from './src/main/db';
      import { emptyState } from './src/shared/domain';
      import { apply } from './src/shared/commands';
      import { addDays, today } from './src/shared/dates';
      import { fillStep, monthDays } from './src/core/cadre/monthFill';
      import { autoFill } from './src/shared/cadreDuty';
      import { fakePeople } from './test/fixtures';
      import { savedSamples } from './test/support/sample-views';
      export { savedSamples };
      const WASM = require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm');

      export async function seedBig(dir) {
        const s = new Store(dir, WASM);
        await s.open();
        const T = today();
        let st = emptyState();
        st.people = fakePeople(60).map((p, i) => ({
          ...p, room: (i % 4) + 1, essos: i < 36 ? '2026 Γ΄' : '2026 Δ΄',
          weapon: i % 11 === 6 ? undefined : String(700100 + i), wtype: 'G3A3', rack: 'Ε' + ((i % 20) + 1),
          si: i % 17 === 3 ? 'Ι3 ΑΟΠΛΟ' : i % 13 === 5 ? 'Ι4' : 'Ι1',
          iban: i % 3 === 0 ? 'GR00' + i : undefined, phone: i % 14 === 2 ? '' : p.phone,
        }));
        st.settings = { ...st.settings, mode: 'unit', rooms: { n: 4, per: 2 } };
        let id = 0;
        const run = (c, d = T) => { st = apply(st, c, { today: d, newId: () => 's' + ++id }).state; };
        const ranks = [['ΙΛΧΟΣ', 'Ίλαρχοι'], ['ΥΠΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι'], ['ΑΝΘΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι'],
          ['ΑΛΧΙΑΣ', 'Αρχιλοχίες'], ['ΕΠΧΙΑΣ', 'Επιλοχίες'], ['ΕΠΧΙΑΣ', 'Επιλοχίες'], ['ΛΧΙΑΣ', 'Λοχίες'], ['ΛΧΙΑΣ', 'Λοχίες'],
          ['ΛΧΙΑΣ', 'Λοχίες'], ['ΔΕΑ', 'Δόκιμοι Έφεδροι Αξκοί'], ['ΛΧΙΑΣ', 'Λοχίες'], ['ΕΠΧΙΑΣ', 'Επιλοχίες']];
        const sur = ['ΔΟΚΙΜΑΚΗΣ', 'ΕΙΚΟΝΙΔΗΣ', 'ΠΛΑΣΤΟΣ', 'ΦΑΝΤΑΣΤΙΔΗΣ', 'ΥΠΟΘΕΤΙΔΗΣ', 'ΔΕΙΓΜΑΤΙΔΗΣ'];
        ranks.forEach(([rank, hk], i) => run({ t: 'saveCadre', cadre: { rank, hk, last: sur[i % 6] + (i >= 6 ? ' Β' : ''),
          first: ['ΝΙΚΟΣ', 'ΜΑΡΙΑ'][i % 2], am: String(30000 + i), phone: i % 4 ? '69000000' + (10 + i) : '', active: true } }));
        run({ t: 'setSettings', text: 'seed', settings: { cadreDuty: {
          groups: [{ id: 'g1', name: 'Στελέχη', services: [{ id: 'aydm', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' }] }],
          limits: { off: { base: 6, extra: 2 }, nco: { base: 6, extra: 2 } }, rest: 1, carry: true, fairHol: true } } });
        for (const c of st.cadreList) run({ t: 'setCadreDutyOf', cid: c.id, person: { group: 'g1' } });
        // the month: past days one by one, today and later with the command of «Συμπλήρωση μήνα…»
        for (let d = T.slice(0, 8) + '01'; d < T; d = addDays(d, 1)) run({ t: 'autofill', date: d }, d);
        const days = [];
        let sim = st;
        for (let d = T; d <= addDays(T, 20); d = addDays(d, 1)) { days.push(d); sim = fillStep(sim, d).state; }
        run({ t: 'fillMonth', ...monthDays(st, sim, days) });
        const f = autoFill(st, T.slice(0, 7));
        if (f.add.length || f.seats?.length) run({ t: 'setCadreDuties', add: f.add, del: [], seats: f.seats || [], text: 'seed' });
        const P = (k) => st.people[k].id;
        const decl = (cmd) => run({ t: 'declare', cmd: { force: true, unlockPast: true, ...cmd } });
        decl({ type: 'LEAVE', kind: 'Κανονική', pids: [P(1), P(8)], from: addDays(T, -3), to: addDays(T, 3) });
        decl({ type: 'LEAVE', kind: 'Τιμητική', pids: [P(12)], from: addDays(T, -10), to: addDays(T, -7) });
        decl({ type: 'LEAVE', kind: 'Κανονική', pids: [P(19)], from: addDays(T, 4), to: addDays(T, 9) });
        decl({ type: 'NOS', pids: [P(23)], from: addDays(T, -2), to: addDays(T, 2) });
        decl({ type: 'EY', pids: [P(31)], from: addDays(T, -1), to: addDays(T, 1) });
        decl({ type: 'PUN', kind: 'Περιορισμός', pids: [P(35)], from: addDays(T, -1), to: addDays(T, 4), by: 'ΛΧΙΑΣ ΔΟΚΙΜΙΟΣ', reason: 'ΑΡΓΗΣΕ', on: addDays(T, -1) });
        run({ t: 'addCadreAbs', abs: { cid: st.cadreList[2].id, kind: 'ka', from: addDays(T, -1), to: addDays(T, 4) } });
        for (const d of [addDays(T, -9), addDays(T, -2), T]) {
          const free = st.people.filter((p, i) => i % 3 === 0 && !st.statuses.some((x) => x.pid === p.id && x.from <= d && d <= x.to));
          for (const p of free.slice(0, 14)) { try { run({ t: 'outs', date: d, changes: [{ pid: p.id, from: null, to: 'OUT' }] }, d); } catch {} }
        }
        run({ t: 'weaponOut', pids: [P(2), P(3), P(4)], reason: 'ΕΚΠΑΙΔΕΥΣΗ', day: T, time: '00:01' });
        run({ t: 'saveAsset', asset: { cat: 'pistolia', type: 'Μ1911 Α1', no: 'Π9001', holder: { k: 'person', pid: P(5) }, state: 'ok' }, date: T });
        run({ t: 'saveAsset', asset: { cat: 'polyvola', type: 'MG3A1', no: 'Π0101', state: 'repair', rack: 'Ε30' }, date: T });
        for (let i = 0; i < 5; i++) run({ t: 'saveAsset', asset: { cat: i === 3 ? 'erpystr' : 'troxofora', type: i === 3 ? 'M113' : 'ΜΑΝ 6t',
          no: 'ΟΧ' + (100 + i), plate: 'ΕΣ ' + (10000 + i * 7), km: 10000 + i * 900, state: i === 2 ? 'repair' : 'ok' }, date: T });
        st.tableViews = savedSamples();
        s.commit(st);
        s.flush();
        s.close();
        return { today: T, people: st.people.length, cadre: st.cadreList.length, statuses: st.statuses.length };
      }
      // the kv rows of the old «Αναλύσεις», written straight into the file, and read back
      export async function kv(dir, put) {
        const SQL = await require('sql.js')({ locateFile: () => WASM });
        const file = require('path').join(dir, 'ilh.db');
        const db = new SQL.Database(require('fs').readFileSync(file));
        for (const [k, v] of Object.entries(put || {})) db.run('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [k, v]);
        const out = {};
        for (const [k, v] of db.exec("SELECT key, value FROM kv WHERE key IN ('analyses','anaDefs','tableViews')")[0]?.values ?? []) out[k] = v;
        if (put) require('fs').writeFileSync(file, Buffer.from(db.export()));
        db.close();
        return out;
      }`,
    resolveDir: path.resolve('.'),
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: seedJs,
  logLevel: 'error',
  external: ['electron'],
});
const seeded = require(seedJs);
export const { seedBig, kv } = seeded;
/** The app ships no views: the sample tables as views of the user (`offices` = the one of every office too). */
export const giveViews = (o, offices = false) =>
  kv(o.data, { tableViews: JSON.stringify(seeded.savedSamples(offices)) });

// every sheet of a file as texts
const PY = `
import sys, json, re, openpyxl
def shown(c):
    v = c.value
    if v is None:
        return ''
    if not isinstance(v, (int, float)):
        return str(v)
    f = c.number_format.split(';')[0]
    dec = re.search(r'\\.(0+)', f)
    n = len(dec.group(1)) if dec else 0
    if f == 'General':
        return str(int(v)) if v == int(v) else str(v)
    t = format(abs(v), (',' if '#,##0' in f else '') + '.' + str(n) + 'f').replace(',', ' ').replace('.', ',').replace(' ', '.')
    sign = '+' if v > 0 and '"+"' in c.number_format else '−' if v < 0 else ''
    return sign + t + ('%' if '%' in f else '')
wb = openpyxl.load_workbook(sys.argv[1])
print(json.dumps([{'name': ws.title, 'rows': [[shown(c) for c in r] for r in ws.iter_rows()]} for ws in wb.worksheets], ensure_ascii=False))
`;
export const xlsx = (f) => JSON.parse(execFileSync('python3', ['-I', '-c', PY, f], { encoding: 'utf8' }));

// ---- helpers: everything goes through the screen, as a clerk does it ----
export const times = {};
export const flat = (t) => String(t).replace(/\s+/g, ' ').trim();
export const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
/** «1.829» → 1829, «7,5» → 7.5, «—» → null. */
export const num = (t) =>
  /^-?[\d.]+(,\d+)?%?$/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.').replace('%', '')) : null;
export const panel = (o) => o.page.locator('.tv__panel');
export const sum = (a) => a.reduce((x, y) => x + (y ?? 0), 0);

export async function analyses(o) {
  await o.clearToasts();
  // a failed scenario can leave a window open
  for (let i = 0; i < 2 && (await o.page.locator('[role=dialog], [role=alertdialog]').count()); i++)
    await o.page.keyboard.press('Escape');
  await o.nav('Αναλύσεις');
  // this PC may remember that the view it opens with is a chart
  await o.page.waitForSelector('table.tv__t, .tv__chart');
}
export async function view(o, name) {
  await o.clearToasts();
  await o.page.locator('.tv__view').click();
  await o.page
    .locator('.tv__switch .tv__item')
    .filter({ has: o.page.getByText(name, { exact: true }) })
    .first()
    .click();
  await wait(900);
}
export async function viewNames(o) {
  await o.clearToasts(); // a toast (top left) covers the name of the view
  await o.page.locator('.tv__view').click();
  await wait(400);
  const names = await o.page
    .locator('.tv__switch .tv__item')
    .evaluateAll((e) => e.map((x) => x.innerText.split('\n')[0].trim()));
  await o.page.keyboard.press('Escape');
  await wait(300);
  return names;
}
/** The table on the screen: the headings, the rows and the closing lines, as texts. */
export function grid(o) {
  return o.page.evaluate(() => {
    const t = document.querySelector('table.tv__t');
    // a number and its percentage are two elements with a CSS gap: a space between them here
    const txt = (e) => {
      const p = e.querySelector('.tv__pct')?.innerText;
      const all = p ? e.innerText.replace(p, ' ' + p) : e.innerText;
      return all.replace(/\s+/g, ' ').trim();
    };
    const cells = (r) =>
      [...r.children].filter((c) => !c.querySelector('.tv__plusbtn') && !c.classList.contains('tv__plus'));
    return {
      turned: t.classList.contains('tv__t--turned'),
      ids: [...t.querySelectorAll('[data-head]')].map((b) => b.dataset.head),
      heads: cells(t.querySelector('thead tr.tv__heads') ?? t.querySelector('thead tr')).map(txt),
      rows: [...t.querySelectorAll('tbody tr[data-key]')].map((r) => ({
        cls: r.className,
        key: r.dataset.key,
        cells: cells(r).map(txt),
      })),
      end: [...t.querySelectorAll('tfoot tr')].map((r) => cells(r).map(txt)),
    };
  });
}
export const colOf = (g, name) => g.heads.indexOf(name);
/** The panels that have no tab row: they open from «Περισσότερα» (or their own button of the bar, when they are on). */
const ALONE = { filters: 'Φίλτρα', sort: 'Ταξινόμηση', compare: 'Σύγκριση' };
/** A tab of the four questions («rows», «cols», «period», «view») or a panel of «Περισσότερα». */
export const openTool = async (o, key) => {
  const tool = o.page.locator(`.tv__tool[data-tool="${key}"]`);
  if (ALONE[key]) {
    if (await o.page.locator(`.tv__panel[aria-label="${ALONE[key]}"]`).count()) return;
    if (await tool.count()) await tool.click();
    else {
      await o.page.locator('.tv__moremenu .more__btn').click();
      await wait(300);
      await o.page
        .locator('.tv__moremenu .more__item, [role=menu] .more__item', { hasText: ALONE[key] })
        .first()
        .click();
    }
  } else if (!(await o.page.locator(`#tv-tab-${key}[aria-selected="true"]`).count())) {
    const tab = o.page.locator(`#tv-tab-${key}`);
    if (await tab.count()) await tab.click();
    else {
      // «Εμφάνιση» has no button of the bar: open «Τι» and go on to the tab
      await o.page.locator(`.tv__tool[data-tool="${key === 'view' ? 'cols' : key}"]`).click();
      if (key === 'view') await o.page.locator('#tv-tab-view').click();
    }
  }
  await wait(400);
};
/** A button of «Ποιους»: `id` = its words for a group, else the key of the thing («cadre», «out», «seat» …). */
export async function rowKind(o, id) {
  await openTool(o, 'rows');
  await panel(o).locator(`[data-pick="${id}"]`).click();
  await wait(900);
}
export const closePanel = async (o) => {
  if (await o.page.locator('.tv__panel .tv__close').count()) await o.page.locator('.tv__panel .tv__close').click();
  await wait(300);
};
export async function period(o, chip) {
  await openTool(o, 'period');
  await panel(o).getByRole('button', { name: chip, exact: true }).click();
  await wait(900);
}
/** The app's own dropdown: open the button with this name, search, take the option with exactly this text. */
export async function pick(o, label, option, root = o.page) {
  await root.locator(`[aria-label="${label}"]`).first().click();
  await wait(250);
  await o.page
    .locator('.ui-dd__pop [role=option]')
    .filter({ has: o.page.getByText(option, { exact: true }) })
    .or(
      o.page
        .locator('.ui-dd__pop [role=option]')
        .filter({ hasText: new RegExp('^' + option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }),
    )
    .first()
    .click();
  await wait(400);
}
export async function headMenu(o, id, item) {
  await o.page.locator(`.tv__headbtn[data-head="${id}"]`).click();
  await wait(300);
  await o.page.locator('[role=menu] .tv__mi', { hasText: item }).first().click();
  await wait(600);
}
/** A file the app wrote after `since`, anywhere in the office's home folder. */
export function newest(o, since, ext = '.xlsx') {
  const all = [];
  const walk = (d) => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      // « @ » = the copy the app keeps of the file before
      else if (f.endsWith(ext) && !e.name.includes(' @ ') && fs.statSync(f).mtimeMs >= since) all.push(f);
    }
  };
  walk(path.join(o.root, 'home'));
  return all.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] ?? null;
}
/** The capitals of the app's papers: accents go, «1ο» keeps its ending (the texts here have no ordinals). */
export const caps = (t) =>
  flat(t)
    .toUpperCase()
    .normalize('NFD')
    .replace(/\u0301/g, '')
    .normalize('NFC');
export async function start(o, size = { width: 1366, height: 768 }) {
  await o.start(size);
  await o.app.evaluate(({ app }) => {
    app.relaunch = () => {};
  });
}
export async function setPrefs(o, prefs) {
  await o.page.evaluate((p) => {
    const v = JSON.parse(localStorage.getItem('grafeio.prefs') || '{}');
    localStorage.setItem('grafeio.prefs', JSON.stringify({ ...v, ...p }));
  }, prefs);
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
}

/** No console error since the last look. */
export const clean = (o, ok, what) => {
  ok(
    !o.errors.length,
    `${what}: no console error${o.errors.length ? ': ' + o.errors.slice(0, 3).join(' | ').slice(0, 400) : ''}`,
  );
  o.errors.length = 0;
};

/** A press on an action of a view in the list of views (the actions show on the row with the pointer). */
export async function viewAct(o, name, act) {
  await o.clearToasts();
  if (!(await o.page.locator('.tv__switch').count())) await o.page.locator('.tv__view').click();
  await wait(300);
  const row = o.page
    .locator('li.tv__row')
    .filter({ has: o.page.getByText(name, { exact: true }) })
    .last();
  await row.hover();
  await row.locator('.tv__act', { hasText: act }).click();
  await wait(900);
}

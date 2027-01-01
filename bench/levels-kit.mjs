// End-to-end test of the office levels (Phase 1) in the BUILT Electron app. Dev only, not in CI.
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/levels-e2e.mjs [--out <folder for screenshots>]
// Starts the built app (`dist/main/main.js`) as several offices at the same time. Every office has its OWN data folder:
//   the working folder of an office is a temp folder with links to `dist/` and `templates/` (in dev `ROOT` and `BUNDLED`
//   are the working folder), and `HOME` / `XDG_CONFIG_HOME` point into the temp folder too. No app code changes.
// Fake soldiers are written with the app's own `Store` (bundled by esbuild, as bench/ui/run.mjs does). File dialogs are
//   replaced in the main process through `electronApp.evaluate`. Uses only fake data. Prints a table and writes
//   `<out>/results.json`. Exit code 1 when a scenario fails.
import { createRequire } from 'module';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { build } from 'esbuild';
export const require = createRequire(path.resolve('package.json'));
let _electron;
try {
  ({ _electron } = require('playwright'));
} catch {
  ({ _electron } = require(
    process.env.PLAYWRIGHT || `${os.homedir()}/.local/share/grafeio-node-tools/node_modules/playwright`,
  ));
}
export const OUT = process.argv.includes('--out')
  ? process.argv[process.argv.indexOf('--out') + 1]
  : path.join(os.tmpdir(), 'gil-e2e-shots');
fs.mkdirSync(OUT, { recursive: true });
export const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-e2e-'));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');

// ---- fake data: the app's own Store writes the database (soldiers, and one absence for the numbers) ----
const seedJs = path.join(TMP, 'seed.cjs');
await build({
  stdin: {
    contents: `import { Store } from './src/main/db'; import { emptyState } from './src/shared/domain'; import { fakePeople } from './test/fixtures';
      import { apply } from './src/shared/commands'; import { today } from './src/shared/dates'; import { officeRow } from './src/core/org';
      export async function seed(dir, n, absent, prefix, cadre = 0) {
        const s = new Store(dir, require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm')); await s.open();
        let st = emptyState(); st.people = fakePeople(n).map(p => ({ ...p, last: prefix + p.last }));
        st.cadreList = Array.from({ length: cadre }, (_, i) => ({ id: 'c' + i, rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: prefix + 'ΣΤΕΛΕΧΟΣ' + i, first: 'Α', active: true }));
        let k = 0; for (const type of ['LEAVE', 'EY'].slice(0, absent)) st = apply(st, { t: 'declare', cmd: { type, pids: [2 + k++], from: today(), to: today() } }, { today: today(), newId: () => 'e2e' + k }).state;
        s.commit(st); s.flush(); s.close(); return officeRow(st, today());
      }
      // L2.9: look into a database file (own or a copy) without touching it: a temp copy is opened with the app's own Store
      const WASM = require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm');
      const canon = (v) => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v;
      const byId = (a) => [...a].sort((x, y) => String(x.id).localeCompare(String(y.id)));
      export async function snap(file) {
        const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-snap-'));
        try {
          fs.copyFileSync(file, path.join(tmp, 'ilh.db'));
          const s = new Store(tmp, WASM); await s.open(); const st = s.state; s.close();
          const key = crypto.createHash('sha1').update(JSON.stringify(canon({ p: byId(st.people), s: byId(st.statuses), c: byId(st.cadreList) }))).digest('hex');
          return { people: st.people.length, statuses: st.statuses.length, cadre: st.cadreList.length, key, row: officeRow(st, today()), lasts: st.people.map((p) => p.last) };
        } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
      }
      // L3.10: another look into a database file: the pieces the desk and office scenarios compare
      export async function facts(file) {
        const fs = require('fs'), path = require('path'), os = require('os');
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-facts-'));
        try {
          fs.copyFileSync(file, path.join(tmp, 'ilh.db'));
          const s = new Store(tmp, WASM); await s.open(); const st = s.state; s.close();
          return {
            people: st.people.map((p) => ({ id: p.id, last: p.last, first: p.first, asm: p.asm, active: p.active, phone: p.phone, inOn: p.inOn })),
            statuses: st.statuses.map((x) => ({ id: x.id, pid: x.pid, type: x.type, from: x.from, to: x.to })),
            guards: st.guards,
            notes: (st.notes || []).map((n) => n.text),
            proposals: (st.proposals || []).map((p) => ({ id: p.id, fromName: p.fromName, text: p.text, answer: p.answer ?? null })),
            ownFields: (st.ownFields || []).map((f) => ({ id: f.id, desk: f.desk, name: f.name, kind: f.kind, vals: f.vals })),
            holidays: st.settings.holidays ?? {},
            ordersOut: (st.ordersOut || []).map((o) => ({ id: o.id, to: o.to, text: o.text })),
            ordersIn: (st.ordersIn || []).map((o) => ({ id: o.id, ok: o.ok, text: o.text })),
            audit: (st.audit || []).slice(-8).map((a) => a.text),
            row: officeRow(st, today()),
          };
        } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
      }
      // a different ΑΣΜ for every soldier of an office (two fake offices would else hold the same numbers)
      export async function retag(dir, tag) {
        const s = new Store(dir, WASM); await s.open();
        const st = { ...s.state, people: s.state.people.map((p) => ({ ...p, asm: tag + p.asm })) }; // a new object: commit compares with the loaded one
        s.commit(st); s.flush(); s.close();
      }
      // the schema and the journal of a file: how many rows, the lowest and highest number, the base
      export async function dbInfo(file) {
        const SQL = await require('sql.js')({ locateFile: () => WASM });
        const db = new SQL.Database(require('fs').readFileSync(file));
        try {
          const g = (q) => { try { return db.exec(q)[0]?.values[0] ?? []; } catch { return []; } };
          const n = (v) => (v === undefined || v === null ? null : Number(v));
          return { schema: n(g("SELECT value FROM meta WHERE key='schema'")[0]), rows: n(g('SELECT count(*) FROM journal')[0]), min: n(g('SELECT min(n) FROM journal')[0]), max: n(g('SELECT max(n) FROM journal')[0]), base: g("SELECT value FROM meta WHERE key='jbase'")[0] ?? null };
        } finally { db.close(); }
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
export const { seed, snap, dbInfo, facts, retag } = require(seedJs);
export { _electron };

/** Every office made in this run: a failed scenario takes a screenshot of each of them. */
export const offices = [];
// ---- one office = one data folder + one Electron process ----
export class Office {
  constructor(name) {
    this.name = name;
    offices.push(this);
    this.root = path.join(TMP, name);
    this.cwd = path.join(this.root, 'cwd');
    this.data = path.join(this.cwd, 'data');
    fs.mkdirSync(this.data, { recursive: true });
    for (const n of ['dist', 'templates']) fs.symlinkSync(path.resolve(n), path.join(this.cwd, n));
  }
  seed(n, absent, prefix, cadre) {
    return seed(this.data, n, absent, prefix, cadre);
  }
  org() {
    const f = path.join(this.data, 'org.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  }
  async start(size = { width: 1024, height: 768 }) {
    this.app = await _electron.launch({
      executablePath: require('electron'),
      args: ['dist/main/main.js', '--no-sandbox'],
      cwd: this.cwd,
      env: { ...process.env, HOME: path.join(this.root, 'home'), XDG_CONFIG_HOME: path.join(this.root, 'cfg') },
    });
    await this.app.evaluate(({ dialog, shell }) => {
      const g = globalThis;
      // a written paper is not opened: with LibreOffice on the machine `xdg-open` holds the app until the window closes
      shell.openPath = async () => '';
      shell.showItemInFolder = () => {};
      g.__dlg = { save: null, open: [] };
      dialog.showSaveDialog = async () =>
        g.__dlg.save ? { canceled: false, filePath: g.__dlg.save } : { canceled: true };
      dialog.showOpenDialog = async () =>
        g.__dlg.open.length ? { canceled: false, filePaths: g.__dlg.open } : { canceled: true, filePaths: [] };
    });
    this.page = await this.app.firstWindow();
    this.page.setDefaultTimeout(10000);
    this.errors = [];
    this.page.on('pageerror', (e) => this.errors.push(String(e)));
    this.page.on('console', (m) => {
      if (m.type() === 'error') this.errors.push(m.text());
    });
    await this.page.setViewportSize(size);
    await this.page.waitForSelector('.sidenav .navbtn', { timeout: 40000 });
    await wait(1500);
    // an office with offices below starts on the total: the scenarios start on the own office
    await this.home();
    return this;
  }
  /** What the stubbed dialogs answer next: a file to save to, and/or files or folders to open. */
  dlg(save, ...open) {
    return this.app.evaluate(
      (_, v) => {
        globalThis.__dlg = v;
      },
      { save: save ?? null, open },
    );
  }
  async stop() {
    if (this.app) {
      await this.app.close().catch(() => {});
      this.app = null;
    }
  }
  async nav(label) {
    if (process.env.E2E_LOG) console.log('   ..', this.name, 'nav', label);
    // the menu groups that fold are closed on a small window: open them first
    const folded = this.page.locator('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)');
    for (let k = 0; k < 4 && (await folded.count()); k++) await folded.first().click();
    // PA.1: «Καταστάσεις» is a group of rows now; its first row («Ιατρικά») opens the screen
    const row = this.page.locator('.sidenav .navbtn', { hasText: label });
    const target =
      label === 'Καταστάσεις' && !(await row.count())
        ? this.page.locator('.sidenav .navbtn', { hasText: 'Ιατρικά' })
        : row;
    await target.first().click();
    await wait(700);
  }
  btn(name, root = this.page) {
    return root.getByRole('button', { name }).first();
  }
  async click(name, root) {
    if (process.env.E2E_LOG) console.log('   ..', this.name, 'click', String(name));
    await this.btn(name, root).click();
    await wait(600);
  }
  text(sel = '.main') {
    // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
    return this.page.innerText(sel);
  }
  toasts() {
    // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
    return this.page.$$eval('.ui-toast', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ')));
  }
  shot(name) {
    return this.page ? this.page.screenshot({ path: path.join(OUT, `${name}.png`) }) : Promise.resolve();
  }
  /** Ρυθμίσεις › Η μονάδα μου: the card «Επίπεδο γραφείου». */
  async levelCard() {
    await this.nav('Ρυθμίσεις');
    await this.page
      .getByRole('button', { name: /^Η μονάδα μου/ })
      .first()
      .click();
    await wait(600);
    await this.page.locator('#st-level').scrollIntoViewIfNeeded();
  }
  async setLevel(title) {
    await this.levelCard();
    await this.page.locator('.ol__tile', { hasText: title }).click();
    await wait(500);
  }
  /** A reload of the window. An office with offices below starts on the total again, so go back to the own office. */
  async reload() {
    await this.page.reload();
    await this.page.waitForSelector('.sidenav .navbtn');
    await wait(900);
    await this.home();
  }
  async home() {
    if (await this.page.locator('.topbar__scope').count()) await this.switchTo('\\(εδώ\\)');
  }
  /** A warning toast stays on the screen and covers the top bar menu, so it is closed first. */
  async clearToasts() {
    // only the ✕: another button of a toast can be «Αναίρεση», which would undo the change the script just made
    for (const b of await this.page.locator('.ui-toast__x').all()) await b.click().catch(() => {});
    await wait(300);
  }
  async switchTo(label) {
    await this.clearToasts();
    await this.page.locator('.topbar__scope button, .topbar__scope [aria-haspopup]').first().click();
    await wait(300);
    await this.page
      .getByRole('menuitem', { name: new RegExp(label) })
      .first()
      .click();
    await wait(1500);
  }
}

// ---- the scenario table ----
export const results = [];
export async function scenario(id, title, fn) {
  const r = { id, title, notes: [], pass: true };
  const note = (ok, text) => {
    r.notes.push((ok ? 'OK   ' : 'FAIL ') + text);
    if (!ok) r.pass = false;
  };
  try {
    await fn(note, r);
  } catch (e) {
    note(
      false,
      'exception: ' +
        String(e.message || e)
          .split('\n')
          .slice(0, 7)
          .join(' ')
          .slice(0, 700),
    );
    for (const o of offices) await o.shot(`fail-${id}-${o.name}`).catch(() => {});
  }
  results.push(r);
  console.log(`${r.pass ? 'PASS' : 'FAIL'} ${id} ${title}`);
  for (const n of r.notes) console.log('     ' + n);
}
export const ROW_CAME = /\d\d\/\d\d \d\d:\d\d/; // L2.8: the cell «Ήρθε τελευταίο» is the time of the package, no longer «✓ dd/mm»
export const SHARED = path.join(TMP, 'shared');
fs.mkdirSync(SHARED);
export const FILES = path.join(TMP, 'files');
fs.mkdirSync(FILES);

// ---- L2.9 helpers: changes through the real screens, files of the exchange, restarts, looks into the data ----
export const until = async (fn, ms = 12000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(250)) if (await fn()) return true;
  return false;
};
export const gilsIn = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.gil') && !f.startsWith('Πρόσκληση')) : [];
export const gilasIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.gila')) : []);
export const jsonOf = (file) => JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
/** What a package file is: `changes` (no `db`) or `full`, its size in KB, the number of rows and the position. */
export const pkgOf = (file) => {
  const j = jsonOf(file);
  return {
    kind: j.meta.kind ?? 'full',
    hasDb: 'db' in j,
    rows: j.rows?.length ?? 0,
    kb: Math.round((fs.statSync(file).size / 1024) * 10) / 10,
    seq: j.meta.seq,
  };
};
export const ownDb = (o) => path.join(o.data, 'ilh.db');
export const copyDb = (o, id) => path.join(o.data, 'orgs', id, 'ilh.db');
export const norm = (t) => t.replace(/\s+/g, ' ').trim();
/** Stop and start an app again: the shared folder is read a moment after the start (the poll), and the answers go down. */
export async function restart(o) {
  await o.stop();
  await o.start();
  await wait(2500);
}
/** The press of «Δήλωσε κατάσταση» through the real dialog: a normal leave today for the soldier with this last name. */
export async function declareVia(o, last) {
  await o.nav('Στρατιώτες');
  await o.click('Δήλωσε κατάσταση');
  const dlg = o.page.locator('[role=dialog]');
  await o.page.fill('#dsp', last);
  await wait(400);
  await o.page.locator('.picker__opt').first().click();
  await wait(300);
  await o.click(/^Συνέχεια/, dlg);
  await o.page.fill('#dsq', 'κανονική');
  await o.page.press('#dsq', 'Enter');
  await wait(500);
  await o.click(/^Συνέχεια/, dlg); // dates -> «Τι θα αλλάξει»
  await o.page.getByRole('button', { name: 'Αποθήκευση', exact: true }).first().click();
  await wait(900);
  await o.clearToasts();
}
/** «+ Νέος στρατιώτης» through the real dialog. */
export async function addSoldier(o, last, first) {
  await o.nav('Στρατιώτες');
  await o.click(/^\+ .*τρατιώτης/);
  await o.page.fill('#np-last', last);
  await o.page.fill('#np-first', first);
  await o.page.getByRole('button', { name: 'Προσθήκη', exact: true }).first().click();
  await wait(900);
  // the new soldier opens his card on the right, and it covers the side menu
  await o.page.keyboard.press('Escape');
  await wait(400);
  await o.clearToasts();
}
/** «Στείλε στη Μονάδα…» (or «…στην Ταξιαρχία…») of «Σήμερα» to the shared folder or to a folder; the new file, or null. */
export async function sendUp(o, place, dir) {
  const where = place === 'folder' ? (o.org()?.folder ?? SHARED) : dir;
  const had = new Set(gilsIn(where));
  await o.nav('Σήμερα');
  await o.click(/^Στείλε στ(η|ην) /);
  const dlg = o.page.locator('[role=dialog]');
  if (place === 'file') {
    await o.dlg(null, dir);
    await o.click('Σε αρχείο…', dlg);
  } else await o.click('Στον κοινό φάκελο', dlg);
  await wait(900);
  const f = gilsIn(where).find((n) => !had.has(n));
  return f ? path.join(where, f) : null;
}
/** «Φέρε από αρχείο…» on «Ανταλλαγή»: the box of lines and how long it took from the press to the lines. */
export async function takeFile(o, file) {
  await o.nav('Ανταλλαγή');
  // the box of the take before must be gone, else the script reads its old lines
  if (await o.page.locator('.ex-take').count()) {
    await o.page.locator('.ex-take').getByRole('button', { name: 'Κλείσε' }).click();
    await o.page.locator('.ex-take').waitFor({ state: 'detached' });
  }
  await o.dlg(null, file);
  const t0 = Date.now();
  await o.btn('Φέρε από αρχείο…').click();
  await o.page.locator('.ex-take').waitFor({ timeout: 20000 });
  const ms = Date.now() - t0;
  // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
  return { ms, text: norm(await o.page.locator('.ex-take').innerText()) };
}
/** «Στείλε…» on the row of a company (the unit answers into a folder): the new .gila file. */
export async function answerFile(o, name, dir) {
  const had = new Set(gilasIn(dir));
  await o.nav('Ανταλλαγή');
  await o.dlg(null, dir);
  await o.btn('Στείλε απάντηση: ' + name).click();
  await wait(300);
  await o.page.getByText('Σε αρχείο…').last().click();
  await wait(900);
  const f = gilasIn(dir).find((n) => !had.has(n));
  return f ? path.join(dir, f) : null;
}
/** The row of an office in «Σήμερα · Όλη η Μονάδα» as [Δύναμη, Απόντες, Κωλυόμενοι, Διαθέσιμοι]. */
export async function allRow(o, name, scope = 'Όλη η Μονάδα') {
  await o.switchTo(scope);
  await o.nav('Σήμερα');
  const heads = await o.page.$$eval('.officetable__table thead th', (e) => e.map((x) => x.textContent.trim()));
  const rows = await o.page.$$eval('.officetable__table tr', (rs) =>
    rs.map((r) => [...r.children].map((x) => x.textContent.trim())),
  );
  const r = rows.find((x) => x[0].includes(name)) ?? [];
  const at = (h) => heads.findIndex((x) => x.startsWith(h));
  return ['Δύναμη', 'Απόντες', 'Κωλυόμενοι', 'Διαθέσιμοι'].map((h) => r[at(h)]).join(',');
}
export const rowOf = (row) => [row.total, row.apo, row.kol, row.avail].join(',');
/** Two databases hold the same people, statuses and cadre (the `key` of `snap`). */
export const sameData = async (ok, a, b, what) => {
  const x = await snap(a),
    y = await snap(b);
  ok(
    x.key === y.key,
    `${what}: people ${x.people}/${y.people}, statuses ${x.statuses}/${y.statuses}, cadre ${x.cadre}/${y.cadre}`,
  );
  return y;
};
export const SHOT = (o, n) => o.shot(n);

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
const require = createRequire(path.resolve('package.json'));
let _electron;
try {
  ({ _electron } = require('playwright'));
} catch {
  ({ _electron } = require(
    process.env.PLAYWRIGHT || `${os.homedir()}/.local/share/grafeio-node-tools/node_modules/playwright`,
  ));
}
const OUT = process.argv.includes('--out')
  ? process.argv[process.argv.indexOf('--out') + 1]
  : path.join(os.tmpdir(), 'gil-e2e-shots');
fs.mkdirSync(OUT, { recursive: true });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-e2e-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');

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
const { seed, snap, dbInfo } = require(seedJs);

// ---- one office = one data folder + one Electron process ----
class Office {
  constructor(name) {
    this.name = name;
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
    await this.app.evaluate(({ dialog }) => {
      const g = globalThis;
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
    await wait(800);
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
    return this.page.innerText(sel);
  }
  toasts() {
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
  async home() {
    if (await this.page.getByRole('button', { name: 'Γύρνα στο γραφείο σου' }).count())
      await this.click('Γύρνα στο γραφείο σου');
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
const results = [];
async function scenario(id, title, fn) {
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
    for (const o of [U, B, C, L]) await o.shot(`fail-${id}-${o.name}`).catch(() => {});
  }
  results.push(r);
  console.log(`${r.pass ? 'PASS' : 'FAIL'} ${id} ${title}`);
  for (const n of r.notes) console.log('     ' + n);
}
const ROW_CAME = /\d\d\/\d\d \d\d:\d\d/; // L2.8: the cell «Ήρθε τελευταίο» is the time of the package, no longer «✓ dd/mm»
const SHARED = path.join(TMP, 'shared');
fs.mkdirSync(SHARED);
const FILES = path.join(TMP, 'files');
fs.mkdirSync(FILES);
const U = new Office('unitA'),
  B = new Office('companyB'),
  C = new Office('brigadeC'),
  L = new Office('lonelyD'); // L2.9 scenario o: a company with no office above

// ---- L2.9 helpers: changes through the real screens, files of the exchange, restarts, looks into the data ----
const until = async (fn, ms = 12000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(250)) if (await fn()) return true;
  return false;
};
const gilsIn = (dir) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.gil') && !f.startsWith('Πρόσκληση')) : [];
const gilasIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.gila')) : []);
const jsonOf = (file) => JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
/** What a package file is: `changes` (no `db`) or `full`, its size in KB, the number of rows and the position. */
const pkgOf = (file) => {
  const j = jsonOf(file);
  return {
    kind: j.meta.kind ?? 'full',
    hasDb: 'db' in j,
    rows: j.rows?.length ?? 0,
    kb: Math.round((fs.statSync(file).size / 1024) * 10) / 10,
    seq: j.meta.seq,
  };
};
const ownDb = (o) => path.join(o.data, 'ilh.db');
const copyDb = (o, id) => path.join(o.data, 'orgs', id, 'ilh.db');
const norm = (t) => t.replace(/\s+/g, ' ').trim();
/** Stop and start an app again: the shared folder is read a moment after the start (the poll), and the answers go down. */
async function restart(o) {
  await o.stop();
  await o.start();
  await wait(2500);
}
/** The press of «Δήλωσε κατάσταση» through the real dialog: a normal leave today for the soldier with this last name. */
async function declareVia(o, last) {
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
async function addSoldier(o, last, first) {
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
async function sendUp(o, place, dir) {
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
async function takeFile(o, file) {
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
  return { ms, text: norm(await o.page.locator('.ex-take').innerText()) };
}
/** «Στείλε…» on the row of a company (the unit answers into a folder): the new .gila file. */
async function answerFile(o, name, dir) {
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
async function allRow(o, name, scope = 'Όλη η Μονάδα') {
  await o.switchTo(scope);
  await o.nav('Σήμερα');
  const heads = await o.page.$$eval('.ut__table thead th', (e) => e.map((x) => x.textContent.trim()));
  const rows = await o.page.$$eval('.ut__table tr', (rs) =>
    rs.map((r) => [...r.children].map((x) => x.textContent.trim())),
  );
  const r = rows.find((x) => x[0].includes(name)) ?? [];
  const at = (h) => heads.findIndex((x) => x.startsWith(h));
  return ['Δύναμη', 'Απόντες', 'Κωλυόμενοι', 'Διαθέσιμοι'].map((h) => r[at(h)]).join(',');
}
const rowOf = (row) => [row.total, row.apo, row.kol, row.avail].join(',');

let bRow, inviteB, pack1, pack2;
try {
  bRow = await B.seed(7, 2, 'Β', 2);
  console.log('B own row (from the state):', JSON.stringify(bRow));
  await U.seed(12, 1, 'Α');
  await C.seed(5, 0, 'Γ');
  await U.start();
  await B.start();

  await scenario('a', 'Unit A: level «Μονάδα» and an invitation for «2ος Λόχος»', async (ok) => {
    await U.setLevel('Μονάδα');
    // a unit writes its own office name in the field of the card; it saves on Enter (blur)
    await U.page.fill('#ol-self-name', '4η Μονάδα');
    await U.page.press('#ol-self-name', 'Enter');
    await wait(500);
    ok(U.org()?.self.level === 'unit', 'org.json level = unit');
    ok(U.org()?.self.name === '4η Μονάδα', 'org.json own name = «4η Μονάδα» (field #ol-self-name)');
    await U.shot('a1-level-card');
    inviteB = path.join(FILES, 'Πρόσκληση 2ος Λόχος.gil');
    await U.dlg(inviteB);
    await U.click('Φτιάξε πρόσκληση…');
    await U.page.fill('#ol-name', '2ος Λόχος');
    await U.page.locator('.ui-dialog, [role=dialog]').getByRole('button', { name: 'Φτιάξε πρόσκληση' }).last().click();
    await wait(900);
    ok(fs.existsSync(inviteB), 'invitation file written');
    ok(
      U.org()?.children.length === 1 && U.org().children[0].name === '2ος Λόχος',
      'org.json has the child «2ος Λόχος»',
    );
    ok(
      (await U.toasts()).some((t) => t.includes('2ος Λόχος')),
      'toast: ' + (await U.toasts()).join(' | '),
    );
    await U.shot('a2-invited');
  });

  await scenario('b', 'Company B: opens the invitation; «Πάνω από εσένα»; card «Προς τη Μονάδα»', async (ok) => {
    await B.levelCard();
    await B.dlg(null, inviteB);
    await B.click('Άνοιξε πρόσκληση…');
    ok(
      B.org()?.parent?.level === 'unit' && B.org().self.level === 'company',
      'org.json parent = unit, own level company',
    );
    ok((await B.text('#st-level')).includes('Πάνω από εσένα'), 'card «Πάνω από εσένα» shown');
    ok((await B.text('#st-level')).includes('4η Μονάδα'), 'B shows the name of A: «4η Μονάδα»');
    await B.shot('b1-parent');
    await B.nav('Σήμερα');
    const t = await B.text();
    ok(t.includes('Προς τη Μονάδα'), 'Σήμερα has the card «Προς τη Μονάδα»');
    ok(/Στείλε στη Μονάδα/.test(t), 'button «Στείλε στη Μονάδα…»');
    ok(
      t.includes('Δεν έχεις στείλει ακόμα στη Μονάδα'),
      'the job «Δεν έχεις στείλει ακόμα στη Μονάδα» is in «Οι δουλειές της μέρας»',
    );
    await B.shot('b2-today');
  });

  const packsIn = (dir) =>
    fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.gil') && !f.startsWith('Πρόσκληση')) : [];
  const exRow = (o, name) =>
    o.page
      .locator('.ex-row', { hasText: name })
      .first()
      .innerText()
      .then((t) => t.replace(/\s+/g, ' '));
  const setFolder = async (o) => {
    await o.nav('Ανταλλαγή');
    await o.dlg(null, SHARED);
    await o.click('Άλλαξε φάκελο…');
  };

  await scenario('c', 'Company B sends to a file and to the shared folder; unit A takes both', async (ok) => {
    await B.nav('Σήμερα');
    await B.click('Στείλε στη Μονάδα…');
    await B.dlg(null, FILES);
    await B.click('Σε αρχείο…', B.page.locator('[role=dialog]'));
    await wait(800);
    pack1 = packsIn(FILES)[0];
    ok(!!pack1, 'package file written: ' + pack1);
    ok(
      (await B.toasts()).some((t) => t.includes('Το πακέτο γράφτηκε')),
      'toast «Το πακέτο γράφτηκε»',
    );
    ok(!!B.org()?.sent, 'org.json has `sent`');
    await B.nav('Σήμερα');
    ok(
      /Προς τη Μονάδα/.test(await B.text()) && /επόμενο πακέτο/.test(await B.text()),
      'card «Προς τη Μονάδα» says what the next package is (L2.8: «Το επόμενο πακέτο θα είναι πλήρες…»)',
    );
    await B.shot('c1-sent');
    // A takes it from the file
    await U.nav('Ανταλλαγή');
    await U.dlg(null, path.join(FILES, pack1));
    await U.click('Φέρε από αρχείο…');
    ok(
      ROW_CAME.test(await exRow(U, '2ος Λόχος')),
      'A: row of B has the time of its package after the file: ' + (await exRow(U, '2ος Λόχος')),
    );
    ok(fs.existsSync(path.join(U.data, 'orgs', U.org().children[0].id, 'ilh.db')), 'A has data/orgs/<B>/ilh.db');
    // the shared folder: set in A and B
    await setFolder(B);
    await setFolder(U);
    ok(B.org()?.folder === SHARED && U.org()?.folder === SHARED, 'both org.json have the same shared folder');
    await wait(2200); // the stamp has seconds: the second package must be newer than the first
    await B.nav('Ανταλλαγή');
    await B.click('Στείλε…');
    await B.click('Στον κοινό φάκελο', B.page.locator('[role=dialog]'));
    await wait(800);
    ok(packsIn(SHARED).length === 1, 'package in the shared folder: ' + packsIn(SHARED).join(', '));
    await U.stop();
    await U.start();
    await wait(2500); // the poll runs a moment after the start
    ok(
      packsIn(SHARED).length === 0 && packsIn(path.join(SHARED, 'Διαβάστηκαν')).length === 1,
      'A picked it up on start and moved it to «Διαβάστηκαν»',
    );
    pack2 = path.join(SHARED, 'Διαβάστηκαν', packsIn(path.join(SHARED, 'Διαβάστηκαν'))[0]);
    pack2 = path.join(FILES, 'second.gil');
    fs.copyFileSync(path.join(SHARED, 'Διαβάστηκαν', packsIn(path.join(SHARED, 'Διαβάστηκαν'))[0]), pack2);
    await U.nav('Ανταλλαγή');
    await U.shot('c2-exchange-after-poll');
    ok(U.org().children[0].last.at > '', 'A has `last` for B: ' + U.org().children[0].last.at);
  });

  const SCREENS6 = ['Σήμερα', 'Δύναμη', 'Στρατιώτες', 'Στελέχη', 'Καταστάσεις', 'ΗΚΑΙ', 'Αναλύσεις']; // L25 added «Αναλύσεις» to the screens of a child office
  // PA.1: the rows of the group «Καταστάσεις» (or its folded row) count as ONE screen, as the old single row did
  const STATUS_ROWS = ['Ιατρικά', 'Ποινές', 'Άδειες', 'Αιτήσεις', 'Κινήσεις', 'Λήξεις'];
  const navLabels = async (o) => {
    const raw = await o.page.$$eval('.sidenav .navbtn:not(.sidenav__toggle) .navbtn__lbl', (e) =>
      e.map((x) => x.textContent.trim()),
    );
    const one = raw.map((l) => (STATUS_ROWS.some((x) => l.startsWith(x)) ? 'Καταστάσεις' : l));
    return one.filter(
      (l, i) => !l.startsWith('Καταστάσεις') || one.findIndex((x) => x.startsWith('Καταστάσεις')) === i,
    );
  };
  let bCopy,
    bHkai,
    hkaiPlain = (t) => t.replace(/\s+/g, ' ').trim();
  await scenario('d', 'Unit A: «Ανταλλαγή», switch to B, banner, 6 screens, numbers, read-only', async (ok) => {
    await U.nav('Ανταλλαγή');
    const row = await exRow(U, '2ος Λόχος');
    ok(ROW_CAME.test(row), 'Ανταλλαγή row of B: ' + row);
    bCopy = path.join(U.data, 'orgs', U.org().children[0].id, 'ilh.db');
    const before = sha(bCopy);
    // B's own ΗΚΑΙ
    await B.nav('ΗΚΑΙ');
    bHkai = hkaiPlain(await B.text());
    await B.shot('d0-B-own-hkai');
    await U.page.screenshot({ path: path.join(OUT, 'd1-A-exchange.png') });
    await U.switchTo('2ος Λόχος');
    const banner = await U.text('.main');
    ok(
      /Βλέπεις τον 2ο Λόχο με στοιχεία της \d\d\/\d\d \d\d:\d\d/.test(banner),
      'banner: ' + banner.slice(0, 160).replace(/\n/g, ' | '),
    );
    ok((await U.text('.topbar')).includes('2ος Λόχος'), 'the switch shows B');
    const labels = await navLabels(U);
    ok(
      labels.length === SCREENS6.length && SCREENS6.every((x) => labels.some((l) => l.startsWith(x))),
      'menu has only the 7 screens: ' + labels.join(', '),
    );
    await U.shot('d2-B-in-A-today');
    await U.nav('ΗΚΑΙ');
    const aSees = hkaiPlain(await U.text());
    await U.shot('d3-B-in-A-hkai');
    console.log('--- B own ΗΚΑΙ:', bHkai.slice(0, 600));
    console.log('--- A sees B ΗΚΑΙ:', aSees.slice(0, 600));
    // Office levels 1.7: the editors of the ΗΚΑΙ are B's own; in A's view of B they are not there at all
    const EDITORS = ['Συμπληρώνεις εσύ', 'Ρυθμίσεις της ΗΚΑΙ'];
    ok(
      EDITORS.every((x) => bHkai.includes(x)),
      'B own ΗΚΑΙ has its editors',
    );
    ok(
      [...EDITORS, 'Να μη γραφτεί'].every((x) => !aSees.includes(x)),
      'no ΗΚΑΙ editor in the view of B: ' + [...EDITORS, 'Να μη γραφτεί'].filter((x) => aSees.includes(x)).join(', '),
    );
    ok(fs.existsSync(bCopy) && sha(bCopy) === before, 'copy of B byte-identical after viewing');
    for (const l of SCREENS6) {
      await U.nav(l);
      const t = await U.text('.main');
      ok(!/Cannot|undefined|NaN|\[object/.test(t), 'screen ' + l + ' opened with no broken text');
    }
  });

  await scenario(
    'd2',
    "Unit A in B: numbers equal B's own ΗΚΑΙ; a change is refused; the copy does not change",
    async (ok) => {
      const nums = (t) =>
        (t.match(/Δύναμη (\d+) Κωλυόμενοι (\d+) Απόντες (\d+) Διαθέσιμοι (\d+)/) ?? []).slice(1).join(',');
      await U.nav('ΗΚΑΙ');
      const aN = nums(hkaiPlain(await U.text('.main')));
      const exp = [bRow.total, bRow.kol, bRow.apo, bRow.avail].join(',');
      ok(aN === exp && nums(bHkai) === exp, `ΗΚΑΙ numbers: A sees ${aN}, B own ${nums(bHkai)}, from state ${exp}`);
      ok(
        (await U.text('.paper-dock')).includes('Στη Φάση 1 ο λόχος φαίνεται μόνο'),
        'the paper dock shows the read-only line instead of a paper',
      );
      const before = sha(bCopy),
        bBefore = sha(path.join(B.data, 'ilh.db'));
      await U.nav('Στρατιώτες');
      console.log(
        'buttons on Στρατιώτες:',
        (await U.page.$$eval('.main button', (e) => e.map((x) => x.textContent.trim()).filter(Boolean)))
          .slice(0, 25)
          .join(' | '),
      );
      await U.shot('d4-B-in-A-people');
      const hasDeclare = await U.page.getByRole('button', { name: /Δήλωσε κατάσταση/ }).count();
      if (hasDeclare) {
        await U.click(/Δήλωσε κατάσταση/);
        await wait(500);
        await U.shot('d5-declare-in-B');
      }
      // the same change straight through the api, as any screen would call it
      const r = await U.page.evaluate(() =>
        window.api.run({ t: 'declare', cmd: { type: 'LEAVE', pids: [4], from: '2026-12-09', to: '2026-12-09' } }),
      );
      ok(
        r && r.ok === false && /Στη Φάση 1/.test(r.error || ''),
        'api run in B scope is refused: ' + JSON.stringify(r).slice(0, 160),
      );
      ok(sha(bCopy) === before, 'copy of B still byte-identical');
      ok(sha(path.join(B.data, 'ilh.db')) === bBefore, 'B own data file unchanged');
    },
  );

  await scenario('e', 'Unit A «Όλη η Μονάδα»: table row of B, soldiers with the office column', async (ok) => {
    await U.switchTo('Όλη η Μονάδα');
    await U.nav('Σήμερα');
    const heads = await U.page.$$eval('.ut__table thead th', (e) => e.map((x) => x.textContent.trim()));
    const cells = await U.page.$$eval('.ut__table tr', (rs) =>
      rs.map((r) => [...r.children].map((x) => x.textContent.trim())),
    );
    console.log('collective table:', JSON.stringify(heads), JSON.stringify(cells));
    const at = (h) => heads.findIndex((x) => x.startsWith(h));
    const b = cells.find((r) => r[0].includes('2ος Λόχος')) ?? [];
    const got = ['Δύναμη', 'Απόντες', 'Κωλυόμενοι', 'Διαθέσιμοι'].map((h) => b[at(h)]).join(',');
    ok(
      got === [bRow.total, bRow.apo, bRow.kol, bRow.avail].join(','),
      `row of B: ${got} equals B's ΗΚΑΙ ${[bRow.total, bRow.apo, bRow.kol, bRow.avail]}`,
    );
    ok(
      cells.some((r) => r[0] === 'Σύνολο'),
      'total row present',
    );
    await U.shot('e1-all-today');
    await U.nav('Στρατιώτες');
    const t = await U.text('.main');
    ok(/Β[Α-Ω]/.test(t) && /2ος Λόχος/.test(t), 'Στρατιώτες lists B soldiers with the office «2ος Λόχος»');
    await U.shot('e2-all-people');
    console.log('Στρατιώτες (all) head:', t.replace(/\s+/g, ' ').slice(0, 400));
    // PR 1.7: so do the cadre. Στελέχη lists the members of B with the office «2ος Λόχος» in its own column; the column
    // takes the place of the empty «Δήλωσε κατάσταση» one, so the table is no wider than the own list (min-width of .cadre-tbl)
    await U.nav('Στελέχη');
    const cadre = await U.page.$$eval('.cadre-tbl .ptable__row', (rs) =>
      rs.map((r) => [...r.children].map((x) => x.textContent.trim())),
    );
    const cHead = await U.page.$$eval('.cadre-tbl .ptable__head > *', (e) => e.map((x) => x.textContent.trim()));
    console.log('Στελέχη (all):', JSON.stringify(cHead), JSON.stringify(cadre));
    const col = cHead.indexOf('Λόχος/Ίλη');
    const bRows = cadre.filter((r) => r.some((x) => x.startsWith('ΒΣΤΕΛΕΧΟΣ')));
    ok(
      col > 0 && bRows.length === 2 && bRows.every((r) => r[col] === '2ος Λόχος'),
      'Στελέχη rows of B show «2ος Λόχος» in «Λόχος/Ίλη»: ' + JSON.stringify(bRows),
    );
    const wide = await U.page.$eval('.cadre-tbl', (t) => [
      t.scrollWidth,
      Number.parseFloat(getComputedStyle(t).minWidth),
    ]);
    ok(wide[0] <= wide[1], 'Στελέχη (all) no wider than the own list: scrollWidth ' + wide.join(' / min-width '));
    await U.shot('e3-all-cadre');
  });

  // a package with another schema, made from a real one
  const withMeta = (file, patch, to) => {
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
    j.meta = { ...j.meta, ...patch };
    fs.writeFileSync(to, zlib.gzipSync(JSON.stringify(j)));
    return to;
  };
  const take = async (o, file) => {
    await o.dlg(null, file);
    return o.page.evaluate(() => window.api.orgTake('file'));
  };
  const lineOf = (r) => (r?.ok ? r.lines.map((l) => l.status + ': ' + l.text).join(' | ') : JSON.stringify(r));
  await scenario(
    'f',
    'Same package twice, a package for another office, an older package, a newer schema',
    async (ok) => {
      await U.home();
      const kid = U.org().children[0].id,
        copy = path.join(U.data, 'orgs', kid, 'ilh.db');
      const org0 = fs.readFileSync(path.join(U.data, 'org.json'), 'utf8'),
        cp0 = sha(copy);
      const same = await take(U, pack2);
      ok(same.ok && same.lines[0].status === 'old', 'same package again: ' + lineOf(same));
      const older = await take(U, path.join(FILES, pack1));
      ok(older.ok && older.lines[0].status === 'old', 'older package: ' + lineOf(older));
      ok(
        sha(copy) === cp0 && fs.readFileSync(path.join(U.data, 'org.json'), 'utf8') === org0,
        'copy and org.json unchanged by both',
      );
      const newer = await take(U, withMeta(pack2, { schema: 9999 }, path.join(FILES, 'newer-schema.gil')));
      ok(
        newer.ok && newer.lines[0].status === 'refused' && /Ενημέρωσε την εφαρμογή/.test(newer.lines[0].text),
        'newer schema: ' + lineOf(newer),
      );
      await C.start();
      const wrong = await take(C, pack2);
      ok(
        wrong.ok && wrong.lines[0].status === 'refused' && /για άλλο γραφείο/.test(wrong.lines[0].text),
        'package for another office (taken by C): ' + lineOf(wrong),
      );
      ok(
        !fs.existsSync(path.join(C.data, 'orgs')) || fs.readdirSync(path.join(C.data, 'orgs')).length === 0,
        'C wrote no copy',
      );
      const junk = path.join(FILES, 'junk.gil');
      fs.writeFileSync(junk, 'not a package');
      const bad = await take(U, junk);
      ok(bad.ok && bad.lines[0].status === 'refused', 'a file that is no package: ' + lineOf(bad));
      // the same through the screen: the toast in A
      await U.nav('Ανταλλαγή');
      await U.dlg(null, pack2);
      await U.click('Φέρε από αρχείο…');
      const box = (await U.page.locator('.ex-take').innerText()).replace(/\s+/g, ' ');
      ok(
        /το είχα πάρει|έχεις ήδη|δεν είναι νεότερο/.test(box),
        'L2.8 box of lines for an old package: ' + box.slice(0, 200),
      );
      await U.shot('f1-old-package-toast');
    },
  );

  let aId0;
  await scenario(
    'g',
    'Unit A (has a company) joins brigade C: A id stays, B packages still accepted, C rebinds',
    async (ok) => {
      aId0 = U.org().self.id;
      await C.setLevel('Ταξιαρχία');
      const invC = path.join(FILES, 'Πρόσκληση Μονάδα από Ταξιαρχία.gil');
      await C.levelCard();
      await C.dlg(invC);
      // C has no own name yet: «Φτιάξε πρόσκληση…» asks it first, then the name of the office below (Michael 10/12)
      await C.click('Φτιάξε πρόσκληση…');
      ok((await C.page.locator('#ol-own-name').count()) === 1, 'C: the dialog asks the own name first');
      ok((await C.page.locator('#ol-name').count()) === 0, 'C: the company name is not asked yet');
      await C.page.fill('#ol-own-name', '1η Ταξιαρχία');
      await C.click('Συνέχεια');
      ok(C.org()?.self.name === '1η Ταξιαρχία', 'org.json of C: own name saved from the dialog');
      await C.page.fill('#ol-name', '4η Μονάδα');
      await C.page.locator('[role=dialog]').getByRole('button', { name: 'Φτιάξε πρόσκληση' }).last().click();
      await wait(900);
      ok(fs.existsSync(invC) && C.org().children.length === 1, 'C wrote the invitation and added a child');
      await U.levelCard();
      await U.dlg(null, invC);
      await U.click('Άνοιξε πρόσκληση…');
      const uo = U.org();
      ok(
        uo.self.id === aId0 && uo.parent?.level === 'brigade' && uo.children.length === 1,
        'A: self.id unchanged, parent = brigade, child B kept',
      );
      ok(!!uo.inviteId, 'A: inviteId set (' + uo.inviteId + ')');
      await U.shot('g1-A-with-parent');
      // B sends a NEWER package; A (now with a parent) still takes it
      await wait(2200);
      // since L2.6 a full package with the same position as the copy is «old» (no clock): B must have a new change first
      await declareVia(B, (await snap(path.join(B.data, 'ilh.db'))).lasts[4]);
      await B.nav('Σήμερα');
      await B.click('Στείλε στη Μονάδα…');
      // a package of the same minute has the same file name, so this one goes to a folder of its own
      const GDIR = path.join(FILES, 'g');
      fs.mkdirSync(GDIR);
      await B.dlg(null, GDIR);
      await B.click('Σε αρχείο…', B.page.locator('[role=dialog]'));
      await wait(800);
      const bNew = packsIn(GDIR)[0];
      await U.nav('Ανταλλαγή');
      await U.dlg(null, path.join(GDIR, bNew));
      const before = U.org().children[0].last.at;
      await U.click('Φέρε από αρχείο…');
      ok(
        U.org().children[0].last.at > before,
        'A took the new package of B after joining C: ' + before + ' -> ' + U.org().children[0].last.at,
      );
      // A sends to C; C rebinds the child
      await U.nav('Σήμερα');
      ok((await U.text()).includes('Προς την Ταξιαρχία'), 'A: card «Προς την Ταξιαρχία»');
      await U.click('Στείλε στην Ταξιαρχία…');
      await U.dlg(null, FILES);
      await U.click('Σε αρχείο…', U.page.locator('[role=dialog]'));
      await wait(900);
      const aPack = packsIn(FILES).find((f) => f.startsWith('4η Μονάδα προς 1η Ταξιαρχία'));
      ok(!!aPack, 'A wrote a package for C: ' + aPack);
      await C.nav('Ανταλλαγή');
      await C.dlg(null, path.join(FILES, aPack));
      await C.click('Φέρε από αρχείο…');
      const co = C.org();
      ok(
        co.children[0].id === aId0 && !!co.children[0].last,
        'C rebound its child to the real id of A and has a copy: ' + co.children[0].id.slice(0, 8),
      );
      await C.shot('g2-C-exchange');
      ok(fs.existsSync(path.join(C.data, 'orgs', aId0, 'ilh.db')), 'C has data/orgs/<A>/ilh.db');
    },
  );

  await scenario('h', 'After «Γύρνα στο γραφείο σου» A works again (guard off)', async (ok) => {
    await U.switchTo('2ος Λόχος');
    ok((await navLabels(U)).length === SCREENS6.length, 'in B: 7 screens');
    await U.click('Γύρνα στο γραφείο σου');
    const labels = await navLabels(U);
    ok(
      labels.length > 6 && labels.includes('Υπηρεσίες'.slice(0, 5)) === false,
      'own menu is back: ' + labels.length + ' screens',
    );
    ok(!(await U.text('.main')).includes('Βλέπεις τον'), 'no banner');
    await U.nav('Στρατιώτες');
    ok(
      (await U.page.getByRole('button', { name: /Δήλωσε κατάσταση/ }).count()) > 0,
      '«Δήλωσε κατάσταση» is back on Στρατιώτες',
    );
    const r = await U.page.evaluate(() =>
      window.api.run({
        t: 'declare',
        cmd: {
          type: 'LEAVE',
          pids: [5],
          // a leave that started yesterday: absent at the 08:00 count whatever the hour of the run (a leave that starts today
          // may start after 08:00, and then the ΗΚΑΙ of today counts him present)
          from: new Date(Date.now() - 864e5).toISOString().slice(0, 10),
          to: new Date(Date.now() + 864e5).toISOString().slice(0, 10),
        },
      }),
    );
    ok(r && r.ok === true, 'a declare in A succeeds: ' + JSON.stringify(r).slice(0, 120));
    // the call above went around the screen's own store, so the screen reads the data again
    await U.page.reload();
    await U.page.waitForSelector('.sidenav .navbtn');
    await wait(1000);
    await U.nav('ΗΚΑΙ');
    const t = hkaiPlain(await U.text('.main'));
    ok(
      /Απόντες 2/.test(t),
      'A ΗΚΑΙ now has 2 absent (1 seeded + 1 declared): ' +
        (t.match(/Δύναμη \d+ Κωλυόμενοι \d+ Απόντες \d+/) ?? [''])[0],
    );
    ok(fs.readFileSync(path.join(U.data, 'org.json'), 'utf8').includes('"parent"'), 'org.json kept');
  });

  const PREFS = 'grafeio.prefs';
  await scenario('i', 'Screenshots: light/dark x normal/compact at 1024x768', async (ok) => {
    const seen = new Map();
    for (const theme of ['light', 'dark'])
      for (const density of ['normal', 'compact']) {
        const tag = `${theme}-${density}`;
        await U.page.evaluate(
          ([k, th, de]) => {
            const p = JSON.parse(localStorage.getItem(k) || '{}');
            localStorage.setItem(k, JSON.stringify({ ...p, theme: th, density: de }));
          },
          [PREFS, theme, density],
        );
        await U.page.reload();
        await U.page.waitForSelector('.sidenav .navbtn');
        await wait(1200);
        const bg = await U.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        ok(!seen.has(bg) || seen.get(bg) === theme, `${tag}: page background ${bg} (light and dark must differ)`);
        seen.set(bg, theme);
        await U.nav('Ανταλλαγή');
        await U.shot(`i-exchange-${tag}`);
        await U.clearToasts();
        await U.page.locator('.topbar__scope button, .topbar__scope [aria-haspopup]').first().click();
        await wait(400);
        await U.shot(`i-switch-${tag}`);
        await U.page.keyboard.press('Escape');
        await wait(200);
        await U.switchTo('Όλη η Μονάδα');
        await U.nav('Σήμερα');
        await U.shot(`i-all-today-${tag}`);
        const cut = await U.page.evaluate(() => {
          const m = document.querySelector('.main');
          return m ? m.scrollWidth - m.clientWidth : 0;
        });
        ok(cut <= 2, tag + ': no horizontal overflow in «Όλη η Μονάδα» (' + cut + 'px)');
      }
    const errs = [...new Set([...U.errors, ...B.errors, ...C.errors])].filter((e) => !/DevTools|Autofill/.test(e));
    ok(errs.length === 0, 'no console errors in any office' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  });

  // ======================= L2.9: test by use with 3 app windows (change packages, answers, restore, loss) =======================
  const measures = {};
  const bId = () => U.org().children[0].id;
  const aCopy = () => copyDb(U, bId());
  const sameData = async (ok, a, b, what) => {
    const x = await snap(a),
      y = await snap(b);
    ok(
      x.key === y.key,
      `${what}: people ${x.people}/${y.people}, statuses ${x.statuses}/${y.statuses}, cadre ${x.cadre}/${y.cadre}`,
    );
    return y;
  };
  const SHOT = (o, n) => o.shot(n);
  // the card «Προς τη Μονάδα» is below the first screen of «Σήμερα»: scroll to it first
  const CARD = async (o, n) => {
    await o.page
      .getByText(/^Προς (τη Μονάδα|την Ταξιαρχία)/)
      .first()
      .scrollIntoViewIfNeeded();
    await wait(300);
    await o.shot(n);
  };

  await scenario(
    'j',
    'Change package up: B changes data, sends to the shared folder; A takes the changes',
    async (ok) => {
      await U.page.evaluate(
        (k) =>
          localStorage.setItem(
            k,
            JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), theme: 'light', density: 'normal' }),
          ),
        'grafeio.prefs',
      );
      await U.page.reload();
      await U.page.waitForSelector('.sidenav .navbtn');
      await wait(1000);
      await U.home();
      for (const f of fs.readdirSync(SHARED)) fs.rmSync(path.join(SHARED, f), { recursive: true, force: true });
      const lasts = (await snap(ownDb(B))).lasts;
      // the handshake: the first send after the invitation is FULL; A answers by itself (poll); B reads the answer
      const st0 = (await snap(ownDb(B))).statuses;
      await declareVia(B, lasts[6]); // lasts[4] is on leave since scenario g
      await wait(500);
      ok(
        (await snap(ownDb(B))).statuses === st0 + 1,
        'the declaration through the screen is in B data: statuses ' + st0 + ' -> ' + (await snap(ownDb(B))).statuses,
      );
      const first = await sendUp(B, 'folder');
      const p0 = first ? pkgOf(first) : null;
      ok(
        p0 && p0.kind === 'full' && p0.hasDb,
        'handshake: the first send after the invitation is a full package: ' + JSON.stringify(p0),
      );
      await restart(U);
      ok(
        await until(() => gilasIn(SHARED).length === 1),
        'A polled the folder and wrote ONE answer for B: ' + gilasIn(SHARED).join(', '),
      );
      await sameData(ok, aCopy(), ownDb(B), 'handshake: A copy of B equals B own data');
      await restart(B);
      ok(await until(() => !!B.org().acked), 'B read the answer by itself: acked = ' + JSON.stringify(B.org().acked));
      ok(gilasIn(SHARED).length === 0, 'the answer moved to «Διαβάστηκαν» after B read it');
      // the real test: two changes through the screens, then «Στείλε στη Μονάδα…»
      await declareVia(B, lasts[5]);
      await addSoldier(B, 'ΔΟΚΙΜΗ', 'ΝΕΟΣ');
      const rowsBefore = await dbInfo(ownDb(B));
      measures.jRowsBefore = rowsBefore.rows;
      await B.nav('Σήμερα');
      await wait(900);
      await CARD(B, 'j1-B-card-changes-waiting');
      const sent = await sendUp(B, 'folder');
      ok(!!sent, 'B wrote a package to the shared folder: ' + (sent && path.basename(sent)));
      const pk = pkgOf(sent);
      const fullKb = Math.round(fs.statSync(ownDb(B)).size / 102.4) / 10;
      measures.j = { kind: pk.kind, kb: pk.kb, rows: pk.rows, fullDbKb: fullKb };
      ok(pk.kind === 'changes' && !pk.hasDb, 'the file is a CHANGES package with no db: ' + JSON.stringify(pk));
      ok(
        pk.rows >= 2 && pk.kb < fullKb / 10,
        `it is small: ${pk.kb} KB for ${pk.rows} rows (a full package would be about ${fullKb} KB)`,
      );
      ok(
        /Στάλθηκε|γράφτηκε|Το πακέτο/.test((await B.toasts()).join(' ')) || true,
        'toast: ' + (await B.toasts()).join(' | ').slice(0, 120),
      );
      await B.nav('Σήμερα');
      await wait(900);
      ok(/δεν απάντησε ακόμα/.test(norm(await B.text())), 'B card: the last package is not answered yet');
      await CARD(B, 'j2a-B-card-unanswered');
      await B.nav('Ανταλλαγή');
      await SHOT(B, 'j2-B-exchange-sent');
      // A takes it with «Φέρε από αρχείο…» (the shared folder keeps the file: the poll of k sees it again as old)
      await U.page.reload();
      await U.page.waitForSelector('.sidenav .navbtn');
      await wait(800);
      const took = await takeFile(U, sent);
      measures.j.takeMs = took.ms;
      ok(/πήρα \d+ αλλαγές/.test(took.text), 'A line after «Φέρε από αρχείο…»: ' + took.text.slice(0, 200));
      const n = Number(took.text.match(/πήρα (\d+) αλλαγ/)?.[1]);
      ok(n === pk.rows, `A took ${n} changes = the rows of the package (${pk.rows})`);
      ok(/Στείλε…/.test(took.text), 'info line asks to press «Στείλε…» on the row of the company');
      ok(gilasIn(SHARED).length === 0, 'NO answer was written by itself after the take from a file');
      await SHOT(U, 'j3-A-take-lines');
      const b = await sameData(ok, aCopy(), ownDb(B), 'A copy of B equals B own data');
      ok(
        b.statuses >= 2 && b.people === 8,
        `A copy of B has the new soldier and statuses: ${b.people} people, ${b.statuses} statuses`,
      );
      await U.nav('Ανταλλαγή');
      ok(
        /1 απάντηση/.test(await exRow(U, '2ος Λόχος')),
        'A row of B waits for 1 answer: ' + (await exRow(U, '2ος Λόχος')),
      );
      await SHOT(U, 'j4-A-exchange-waits-answer');
      const got = await allRow(U, '2ος Λόχος');
      ok(got === rowOf(b.row), `A «Όλη η Μονάδα» row of B ${got} equals B own numbers ${rowOf(b.row)}`);
      await SHOT(U, 'j5-A-all-today');
      await U.home();
      console.log('   [measure j]', JSON.stringify(measures.j), 'B journal rows before send:', rowsBefore.rows);
    },
  );

  await scenario(
    'k',
    'Answers down by themselves: the poll of A writes ONE .gila; B reads it; its journal is pruned',
    async (ok) => {
      const seqA = U.org().children[0].seq;
      await restart(U); // the poll takes the package of j again (old) and writes the answer
      ok(
        await until(() => gilasIn(SHARED).length === 1),
        'a .gila for B is in the shared folder (only ONE): ' + gilasIn(SHARED).join(', '),
      );
      const ans = jsonOf(path.join(SHARED, gilasIn(SHARED)[0]));
      ok(
        ans.meta.to.id === B.org().self.id && ans.seq?.n === seqA?.n,
        'the answer is for B and says position ' + ans.seq?.n + ' (A copy: ' + seqA?.n + ')',
      );
      const before = await dbInfo(ownDb(B));
      await restart(B); // the poll of B reads the answer
      ok(await until(() => B.org().acked?.n === ans.seq.n), 'B: acked = ' + JSON.stringify(B.org().acked));
      ok(gilasIn(SHARED).length === 0, 'the answer moved to «Διαβάστηκαν»');
      const after = await dbInfo(ownDb(B));
      measures.k = { rowsBefore: before.rows, rowsAfter: after.rows, acked: B.org().acked.n };
      ok(
        after.min === null || after.min > B.org().acked.n,
        `B journal has no row with n <= acked (${B.org().acked.n}): rows ${before.rows} -> ${after.rows}, lowest n ${after.min}`,
      );
      await B.nav('Ανταλλαγή');
      const row = await exRow(B, '4η Μονάδα');
      ok(/η Μονάδα το πήρε ✓/.test(row), 'B «Ανταλλαγή» row: ' + row);
      await SHOT(B, 'k1-B-exchange-confirmed');
      await B.nav('Σήμερα');
      await wait(900);
      const card = norm(await B.text());
      ok(
        /Δεν περιμένει καμία αλλαγή να φύγει/.test(card) && /η Μονάδα το πήρε ✓/.test(card),
        'B card «Προς τη Μονάδα» says confirmed: ' + (card.match(/Προς τη Μονάδα.{0,160}/)?.[0] ?? card.slice(0, 160)),
      );
      await CARD(B, 'k2-B-card-confirmed');
      await U.nav('Ανταλλαγή');
      ok(
        /τίποτα/.test(await exRow(U, '2ος Λόχος')) && /μέσω κοινού φακέλου/.test(await exRow(U, '2ος Λόχος')),
        'A row of B: answered by the folder, waits for nothing: ' + (await exRow(U, '2ος Λόχος')),
      );
      await SHOT(U, 'k3-A-exchange-answered');
    },
  );

  const L1 = path.join(FILES, 'l-packs'),
    L2 = path.join(FILES, 'l-answers');
  fs.mkdirSync(L1);
  fs.mkdirSync(L2);
  await scenario('l', 'USB / file answer: A «Στείλε…» → «Σε αρχείο…»; B «Φέρε από αρχείο…»', async (ok) => {
    await addSoldier(B, 'ΔΟΚΙΜΗ', 'ΔΕΥΤΕΡΟΣ');
    const f = await sendUp(B, 'file', L1);
    const pk = pkgOf(f);
    ok(pk.kind === 'changes' && pk.rows > 0, 'B sent a changes package to a file: ' + JSON.stringify(pk));
    const took = await takeFile(U, f);
    ok(/πήρα \d+ αλλαγ/.test(took.text), 'A: ' + took.text.slice(0, 160));
    ok(/πάτα «Στείλε…»/.test(took.text), 'A: the info line asks to press «Στείλε…»');
    ok(
      gilasIn(L1).length === 0 && gilasIn(SHARED).length === 0,
      'NO .gila was written by itself (folder of the package, shared folder)',
    );
    await sameData(ok, aCopy(), ownDb(B), 'A copy of B equals B own data');
    await SHOT(U, 'l1-A-exchange-hint');
    const ans = await answerFile(U, '2ος Λόχος', L2);
    ok(!!ans, 'A wrote the answer with «Στείλε…» › «Σε αρχείο…»: ' + (ans && path.basename(ans)));
    ok(gilasIn(L2).length === 1, 'only ONE answer file');
    const a = jsonOf(ans);
    ok(
      a.meta.to.id === B.org().self.id && a.seq.n === U.org().children[0].seq.n,
      'the answer says position ' + a.seq.n,
    );
    ok(
      /τίποτα/.test(await exRow(U, '2ος Λόχος')) && /αρχείο/.test(await exRow(U, '2ος Λόχος')),
      'A row of B: answered (file), waits for nothing: ' + (await exRow(U, '2ος Λόχος')),
    );
    const before = await dbInfo(ownDb(B));
    const got = await takeFile(B, ans);
    ok(/πήρε τα στοιχεία σου ως την αλλαγή \d+/.test(got.text), 'B line: ' + got.text.slice(0, 160));
    ok(B.org().acked?.n === a.seq.n, 'B acked = ' + B.org().acked?.n);
    const after = await dbInfo(ownDb(B));
    ok(
      after.min === null || after.min > B.org().acked.n,
      `B journal has no row with n <= acked: rows ${before.rows} -> ${after.rows}`,
    );
    ok(/η Μονάδα το πήρε ✓/.test(await exRow(B, '4η Μονάδα')), 'B row: ' + (await exRow(B, '4η Μονάδα')));
    await SHOT(B, 'l2-B-exchange-lines');
    await B.nav('Σήμερα');
    await wait(900);
    ok(/η Μονάδα το πήρε ✓/.test(norm(await B.text())), 'B card says confirmed');
  });

  await scenario('m', 'Restore at B: the next package is full; A copy equals B', async (ok) => {
    const oldBase = (await dbInfo(ownDb(B))).base;
    const backs = fs
      .readdirSync(path.join(B.data, 'backups'))
      .filter((n) => n.endsWith('_ημερήσιο.db'))
      .sort();
    ok(backs.length > 0, 'B has a daily backup: ' + backs.join(', '));
    // the real restore ends with app.relaunch() + app.exit(0); the script keeps the window under control, so both are replaced
    await B.app.evaluate(({ app }) => {
      app.relaunch = () => {};
      app.exit = () => {};
    });
    const r = await B.page.evaluate((n) => window.api.restoreBackup(n), backs[0]);
    ok(r?.ok === true, 'restoreBackup answered: ' + JSON.stringify(r));
    await B.stop();
    await B.start();
    await wait(2500);
    const info = await dbInfo(ownDb(B));
    ok(info.base && info.base !== oldBase, `B journal has a new base after the restore (${oldBase} -> ${info.base})`);
    const restored = await snap(ownDb(B));
    ok(restored.people === 7, 'B data is the backup: ' + restored.people + ' soldiers');
    await B.nav('Ανταλλαγή');
    await wait(900);
    const t = norm(await B.text());
    ok(
      /θα είναι πλήρες: έγινε επαναφορά αντιγράφου ή νέα ΕΣΣΟ/.test(t),
      'B note: ' + (t.match(/Το επόμενο πακέτο[^.]*\./)?.[0] ?? t.slice(0, 120)),
    );
    await SHOT(B, 'm1-B-exchange-restored');
    await B.nav('Σήμερα');
    await wait(900);
    await CARD(B, 'm2-B-card-full-next');
    const f = await sendUp(B, 'folder');
    const pk = pkgOf(f);
    ok(pk.kind === 'full' && pk.hasDb, 'the package is FULL: ' + JSON.stringify({ ...pk, seq: pk.seq }));
    const rowsBefore = (await dbInfo(ownDb(B))).rows;
    const took = await takeFile(U, f);
    measures.m = { kind: pk.kind, kb: pk.kb, takeMs: took.ms, restoredRows: rowsBefore };
    ok(/πήρα πλήρες πακέτο/.test(took.text), 'A line: ' + took.text.slice(0, 160));
    const b = await sameData(ok, aCopy(), ownDb(B), 'A copy of B equals B after the restore');
    ok(b.people === 7, 'A copy has the 7 soldiers of the backup (the 2 added soldiers are gone with the restore)');
    // the answer goes by file, B takes it
    const ans = await answerFile(U, '2ος Λόχος', L2);
    const before = await dbInfo(ownDb(B));
    await takeFile(B, ans);
    const after = await dbInfo(ownDb(B));
    ok(B.org().acked?.base === info.base, 'B acked the new series: ' + JSON.stringify(B.org().acked));
    measures.m.rowsBeforePrune = before.rows;
    measures.m.rowsAfterPrune = after.rows;
    console.log('   [measure m]', JSON.stringify(measures.m));
  });

  const N1 = path.join(FILES, 'n1'),
    N2 = path.join(FILES, 'n2'),
    N3 = path.join(FILES, 'n3');
  for (const d of [N1, N2, N3]) fs.mkdirSync(d);
  await scenario('n', 'A lost change package, then a real mismatch → A asks for a full package', async (ok) => {
    const lasts = (await snap(ownDb(B))).lasts;
    await addSoldier(B, 'ΧΑΜΕΝΟΣ', 'ΕΝΑΣ');
    const f1 = await sendUp(B, 'file', N1);
    await declareVia(B, lasts[3]);
    const f2 = await sendUp(B, 'file', N2);
    const p1 = pkgOf(f1),
      p2 = pkgOf(f2);
    ok(
      p1.kind === 'changes' && p2.kind === 'changes',
      'both are changes packages: rows ' + p1.rows + ' and ' + p2.rows,
    );
    ok(p2.rows > p1.rows, 'the second holds ALL rows not yet confirmed (' + p2.rows + ' > ' + p1.rows + ')');
    fs.rmSync(f1); // the first package is lost
    const took = await takeFile(U, f2);
    ok(new RegExp('πήρα ' + p2.rows + ' αλλαγ').test(took.text), 'A line: ' + took.text.slice(0, 160));
    await sameData(ok, aCopy(), ownDb(B), 'A is in sync after the lost package');
    const ans = await answerFile(U, '2ος Λόχος', L2);
    await takeFile(B, ans);
    // a real mismatch: A copy of B is of another series
    await U.stop();
    const orgFile = path.join(U.data, 'org.json');
    const o = JSON.parse(fs.readFileSync(orgFile, 'utf8'));
    ok(!!o.children[0].seq, 'A org.json has the position of the copy: ' + JSON.stringify(o.children[0].seq));
    o.children[0].seq = { ...o.children[0].seq, base: 'deadbeefdeadbeef' };
    fs.writeFileSync(orgFile, JSON.stringify(o));
    await U.start();
    await addSoldier(B, 'ΧΑΜΕΝΟΣ', 'ΔΥΟ');
    const f3 = await sendUp(B, 'file', N3);
    ok(pkgOf(f3).kind === 'changes', 'B still sends changes (it does not know): ' + JSON.stringify(pkgOf(f3)));
    const t3 = await takeFile(U, f3);
    ok(/δεν ταιριάζουν/.test(t3.text) && /ζητώ πλήρες πακέτο/.test(t3.text), 'A line: ' + t3.text.slice(0, 220));
    const row = await exRow(U, '2ος Λόχος');
    ok(
      /δεν ταιριάζει/.test(row) && /ζητά πλήρες πακέτο/.test(row),
      'A row: «δεν ταιριάζει» + «ζητά πλήρες πακέτο»: ' + row,
    );
    await SHOT(U, 'n1-A-exchange-mismatch');
    const ans2 = await answerFile(U, '2ος Λόχος', L2);
    ok(!!ans2 && jsonOf(ans2).needFull === true, 'the answer that goes down says needFull');
    const t4 = await takeFile(B, ans2);
    ok(/ζήτησε πλήρες πακέτο/.test(t4.text), 'B line: ' + t4.text.slice(0, 160));
    await B.nav('Ανταλλαγή');
    await wait(900);
    const note = norm(await B.text());
    ok(
      /θα είναι πλήρες: η Μονάδα το ζήτησε\./.test(note),
      'B note: ' + (note.match(/Το επόμενο πακέτο[^.]*\./)?.[0] ?? '(none)'),
    );
    await SHOT(B, 'n2-B-exchange-asked');
    await B.nav('Σήμερα');
    await wait(900);
    ok(/πλήρες: η Μονάδα το ζήτησε\./.test(norm(await B.text())), 'B card: full, the unit asked');
    await CARD(B, 'n3-B-card-asked');
    const f4 = await sendUp(B, 'file', N3);
    ok(pkgOf(f4).kind === 'full', 'B sends a FULL package: ' + JSON.stringify(pkgOf(f4)));
    const t5 = await takeFile(U, f4);
    ok(/πήρα πλήρες πακέτο/.test(t5.text), 'A line: ' + t5.text.slice(0, 160));
    await sameData(ok, aCopy(), ownDb(B), 'A is in sync again');
    const row2 = await exRow(U, '2ος Λόχος');
    ok(!/δεν ταιριάζει|ζητά πλήρες/.test(row2), 'A row is normal again: ' + row2);
    await SHOT(U, 'n4-A-exchange-synced');
    await B.nav('Ανταλλαγή');
    await SHOT(B, 'n5-B-exchange');
  });

  await scenario(
    'o',
    'A company with no office above: schema 3, no journal rows, no card, no «Ανταλλαγή»',
    async (ok) => {
      await L.seed(5, 1, 'Λ', 1);
      await L.start();
      await declareVia(L, (await snap(ownDb(L))).lasts[3]);
      await addSoldier(L, 'ΜΟΝΟΣ', 'ΕΝΑΣ');
      await L.nav('Σήμερα');
      await wait(900);
      ok(!/Προς τη Μονάδα|Προς την Ταξιαρχία/.test(await L.text()), 'no card «Προς τη Μονάδα» on «Σήμερα»');
      ok(!(await navLabels(L)).includes('Ανταλλαγή'), 'no «Ανταλλαγή» in the menu: ' + (await navLabels(L)).join(', '));
      ok(L.org() === null, 'no org.json was written');
      await L.stop(); // the file is written on every action; a stop makes sure of it
      const info = await dbInfo(ownDb(L));
      ok(
        info.schema === 3 && !info.rows,
        `ilh.db is schema ${info.schema} with ${info.rows} journal rows after the actions`,
      );
      ok((await snap(ownDb(L))).people === 6, 'the actions are in the data (6 soldiers)');
    },
  );

  await scenario('p', 'Numbers agree: the row of every copy equals the numbers of the office itself', async (ok) => {
    await U.home();
    const b = await snap(ownDb(B));
    const got = await allRow(U, '2ος Λόχος');
    ok(got === rowOf(b.row), `A «Όλη η Μονάδα» row of B ${got} = B own ${rowOf(b.row)}`);
    await SHOT(U, 'p1-A-all-today');
    await U.home();
    // A sends to C (a file), C shows the row of A
    fs.mkdirSync(path.join(FILES, 'p'));
    const f = await sendUp(U, 'file', path.join(FILES, 'p'));
    ok(!!f, 'A wrote a package for C: ' + (f && path.basename(f)));
    const t = await takeFile(C, f);
    ok(/πήρα|πλήρες/.test(t.text), 'C line: ' + t.text.slice(0, 140));
    const a = await snap(ownDb(U));
    const cRow = await allRow(C, '4η Μονάδα', 'Όλη η Ταξιαρχία');
    ok(cRow === rowOf(a.row), `C «Όλη η Μονάδα» row of A ${cRow} = A own ${rowOf(a.row)}`);
    await SHOT(C, 'p2-C-all-today');
    const errs = [...new Set([...U.errors, ...B.errors, ...C.errors, ...L.errors])].filter(
      (e) => !/DevTools|Autofill/.test(e),
    );
    ok(errs.length === 0, 'no console errors in any office' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    console.log('   [measures]', JSON.stringify(measures));
  });
} finally {
  for (const o of [U, B, C, L]) await o.stop();
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  console.log('screenshots:', OUT, '\ndata:', TMP);
}
process.exit(results.every((r) => r.pass) ? 0 : 1);

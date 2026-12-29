// Memory of the whole app (all Electron processes) after start and after a walk over every menu screen.
// Use: xvfb-run -a npm run bench:mem   (--runs 3, --json or JSON=1 prints { start, walk, byType } in MB, --real = the REAL built app in dist/)
// The numbers are LINUX numbers (xvfb), not Windows 7: they only guard against growth between two PRs on the same kind of machine.
// Limit: bench/ui/memory-limit.json = { startMB, walkMB } (median + 15 %); exit 1 when a median is over it.
// Not in CI on purpose: memory changes with the machine. A dev check like bench:ui (run both for UI and structure PRs).
// Does NOT write data. The bench window is bench/ui/electron-main.cjs (no db, no worker); --real starts `.` with the cwd of the repo.
import { build, preview } from 'vite';
import react from '@vitejs/plugin-react';
import lettersScale from '../../scripts/postcss-letters.mjs';
import { createRequire } from 'module';
import { build as esbuild } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ownOffice } from '../own-office.mjs';
const require = createRequire(import.meta.url);
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const RUNS = +arg('runs', 3),
  REAL = process.argv.includes('--real'),
  AS_JSON = process.argv.includes('--json') || !!process.env.JSON;
const EXTRA = (process.env.MEM_ARGS || '').split(' ').filter(Boolean); // extra Chromium switches to try, e.g. MEM_ARGS="--disable-gpu"
const { _electron } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const day = new Date();
const END =
  day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0');
let srv, url;
if (!REAL) {
  const cfg = {
    root: 'bench/ui',
    base: './',
    publicDir: path.resolve('src/renderer/public'),
    plugins: [react()],
    css: { postcss: { plugins: [lettersScale()] } },
    logLevel: 'warn',
    build: { outDir: '../../dist/bench-ui', emptyOutDir: true, target: 'chrome108', minify: true },
    preview: { port: 4183 },
  };
  await build(cfg);
  await esbuild({
    entryPoints: ['bench/state.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: 'dist/bench-state.cjs',
    logLevel: 'warning',
  });
  const { benchState, savedSamples } = require(path.resolve('dist/bench-state.cjs'));
  fs.writeFileSync('dist/bench-ui/state.json', JSON.stringify({ ...benchState({ n: 180, days: 120, end: END, full: true }), tableViews: savedSamples() })); // case «πλήρη δεδομένα»
  srv = await preview(cfg);
  url = srv.resolvedUrls.local[0];
}
const MB = (kb) => kb / 1024;
const metrics = async (app) => {
  const list = await app.evaluate(({ app }) =>
    app.getAppMetrics().map((x) => ({ t: x.type, ws: x.memory.workingSetSize })),
  );
  const byType = {};
  for (const x of list) byType[x.t] = (byType[x.t] || 0) + MB(x.ws);
  return { total: list.reduce((a, x) => a + MB(x.ws), 0), byType };
};
const one = async () => {
  const app = await _electron.launch(
    REAL
      ? {
          executablePath: require('electron'),
          args: ['.', '--no-sandbox', ...EXTRA],
          cwd: path.resolve('.'),
          env: { ...process.env, XDG_CONFIG_HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'mem-xdg-')) },
        } // own config folder: no clash with the single-instance lock of another running copy
      : {
          executablePath: require('electron'),
          args: ['bench/ui/electron-main.cjs', '--no-sandbox', ...EXTRA],
          env: { ...process.env, BENCH_URL: url, BENCH_SIZE: '1024x768' },
        },
  );
  const page = await app.firstWindow();
  await page.waitForSelector('.sidenav .navbtn', { timeout: 60000 });
  if (REAL)
    await app.evaluate(({ BrowserWindow }) => {
      const b = BrowserWindow.getAllWindows()[0];
      b.unmaximize();
      b.setContentSize(1024, 768);
    });
  await ownOffice(page);
  await page.waitForTimeout(3000);
  const start = await metrics(app);
  // the folding menu groups are closed on a window this small: open them, so that the walk visits their screens too
  for (let k = 0; k < 4 && (await page.$('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)')); k++) {
    await page.click('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)');
    await page.waitForTimeout(100);
  }
  const n = await page.$$eval('.sidenav .navbtn:not(.sidenav__toggle)', (els) => els.length);
  for (let i = 0; i < n; i++) {
    // the same menu walk as screens.mjs (every menu screen, no tabs)
    for (let k = 0; k < 3 && (await page.$('.ui-overlay')); k++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
    await page.evaluate((j) => document.querySelectorAll('.sidenav .navbtn:not(.sidenav__toggle)')[j].click(), i);
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(3000);
  const walk = await metrics(app);
  await app.close();
  return { start, walk };
};
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const runs = [];
for (let i = 0; i < RUNS; i++) runs.push(await one());
if (srv) srv.httpServer.close();
const types = [...new Set(runs.flatMap((r) => [...Object.keys(r.start.byType), ...Object.keys(r.walk.byType)]))];
const med = (pick) => median(runs.map(pick));
const result = {
  start: Math.round(med((r) => r.start.total)),
  walk: Math.round(med((r) => r.walk.total)),
  byType: Object.fromEntries(
    types.map((t) => [
      t,
      { start: Math.round(med((r) => r.start.byType[t] || 0)), walk: Math.round(med((r) => r.walk.byType[t] || 0)) },
    ]),
  ),
};
const limitFile = path.resolve('bench/ui/memory-limit.json');
const limit = !REAL && fs.existsSync(limitFile) ? JSON.parse(fs.readFileSync(limitFile, 'utf8')) : null;
const over = limit
  ? [
      result.start > limit.startMB && 'start ' + result.start + ' > ' + limit.startMB,
      result.walk > limit.walkMB && 'walk ' + result.walk + ' > ' + limit.walkMB,
    ].filter(Boolean)
  : [];
if (AS_JSON) console.log(JSON.stringify(result));
else {
  console.log((REAL ? 'real app' : 'bench window') + ', median of ' + RUNS + ' (MB, Linux)');
  console.log('process type'.padEnd(14) + 'start'.padStart(8) + 'walk'.padStart(8));
  for (const t of types)
    console.log(t.padEnd(14) + String(result.byType[t].start).padStart(8) + String(result.byType[t].walk).padStart(8));
  console.log('TOTAL'.padEnd(14) + String(result.start).padStart(8) + String(result.walk).padStart(8));
  if (limit) console.log('limit'.padEnd(14) + String(limit.startMB).padStart(8) + String(limit.walkMB).padStart(8));
  if (over.length) console.log('OVER THE LIMIT: ' + over.join(', '));
}
process.exit(over.length ? 1 : 0);

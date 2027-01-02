// Μέτρηση του UI: χτίζει το bench/ui σε production, το ανοίγει στο Electron της εφαρμογής (--electron, Chromium 108) ή στο
// Chromium του Playwright, και μετρά κάθε οθόνη, καρτέλα και το ξαναζωγράφισμα μετά από εντολή. Χρειάζεται Playwright.
// npm run bench:ui (σε Linux χωρίς οθόνη: xvfb-run -a npm run bench:ui) · --cpu 4 πιο αργός επεξεργαστής · --profile Οπλισμός
// --full: και τα δεδομένα των νέων λειτουργιών (bench/state.ts full: στελέχη με πρόγραμμα, μητρώο, οχήματα, 30 υπηρεσίες…) · --unit: λειτουργία μονάδας
import { build, preview } from 'vite';
import react from '@vitejs/plugin-react';
import lettersScale from '../../scripts/postcss-letters.mjs';   // PE.3: the same font-size step as vite.config.mjs
import { createRequire } from 'module';
import { build as esbuild } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { ownOffice } from '../own-office.mjs';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright')); }

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const CPU = +arg('cpu', 4), N = +arg('n', 180), DAYS = +arg('days', 120), REPS = +arg('reps', 3), PROF = arg('profile', '');
const cfg = { root: 'bench/ui', base: './', publicDir: path.resolve('src/renderer/public'), plugins: [react()], css: { postcss: { plugins: [lettersScale()] } }, logLevel: 'warn', build: { outDir: '../../dist/bench-ui', emptyOutDir: true, target: 'chrome108', minify: !PROF }, preview: { port: 4179 } };
await build(cfg);
// τα δεδομένα χτίζονται εδώ (node), όχι στη σελίδα: η μέτρηση είναι μόνο το UI
await esbuild({ entryPoints: ['bench/state.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: 'dist/bench-state.cjs', logLevel: 'warning' });
const { benchState, savedSamples } = require(path.resolve('dist/bench-state.cjs'));
const day = new Date(); const END = day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0');
const FULL = process.argv.includes('--full'), UNIT = process.argv.includes('--unit');
fs.writeFileSync('dist/bench-ui/state.json', JSON.stringify({ ...benchState({ n: N, days: DAYS, end: END, full: FULL, unit: UNIT }), tableViews: savedSamples() }));
const srv = await preview(cfg);
// `?camp`: the browser fake starts with the locked sample drawing of «Στρατόπεδο» (the code is 123456)
const url = srv.resolvedUrls.local[0] + '?camp';
// --electron: μέσα στο Electron της εφαρμογής (Chromium 108, όπως στο PC της μονάδας)· αλλιώς στο Chromium του Playwright
let browser, page;
if (process.argv.includes('--electron')) {
  const { _electron } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
  browser = await _electron.launch({ executablePath: require('electron'), args: ['bench/ui/electron-main.cjs', '--no-sandbox'], env: { ...process.env, BENCH_URL: url } });
  page = await browser.firstWindow();
} else {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
}
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
const R = {}, D = {};   // D: στοιχεία στη σελίδα
const t0 = Date.now();
if (!process.argv.includes('--electron')) await page.goto(url);
await page.waitForSelector('.sidenav .navbtn');
// το πρώτο ζωγράφισμα είναι ο σκελετός του index.html· το «boot» είναι η πρώτη πραγματική οθόνη
R['πρώτο ζωγράφισμα (σκελετός)'] = Math.round(await page.evaluate(() => (performance.getEntriesByName('first-contentful-paint')[0] || performance.getEntriesByName('first-paint')[0] || { startTime: -1 }).startTime));
R['boot ως την πρώτη οθόνη'] = Math.round(await page.evaluate(() => performance.now()));
R['boot: από τα δεδομένα ως την πρώτη οθόνη'] = R['boot ως την πρώτη οθόνη'] - Math.round(await page.evaluate(() => window.__benchData));
await ownOffice(page);
// κλικ και αναμονή ως την επόμενη εικόνα (απόδοση React + layout + paint)
const clickMs = sel => page.evaluate(async sel => {
  // 'nav:K' = the K-th menu button in document order (U4: buttons sit in groups, so :nth-of-type no longer counts them all)
  const el = typeof sel !== 'string' ? null : sel.startsWith('nav:') ? document.querySelectorAll('.sidenav .navbtn')[+sel.slice(4) - 1] : document.querySelector(sel); if (!el) return -1;
  const a = performance.now(); el.click();
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  return performance.now() - a;
}, sel);
const tabMs = j => page.evaluate(async j => {
  const el = document.querySelectorAll('.main [role=tab]')[j]; if (!el) return -1;
  const a = performance.now(); el.click();
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  return performance.now() - a;
}, j);
const metrics = async () => { const { metrics: m } = await cdp.send('Performance.getMetrics'); const o = {}; for (const x of m) if (['ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'TaskDuration', 'Nodes', 'LayoutCount', 'RecalcStyleCount'].includes(x.name)) o[x.name] = x.value; return o; };
const med = xs => { const s = [...xs].sort((a, b) => a - b); return Math.round(s[Math.floor(s.length / 2)]); };
// --profile Οπλισμός: ποιες συναρτήσεις τρώνε τον χρόνο όταν ανοίγει η οθόνη (self time, και συνολικός)
if (PROF) {
  const i = await page.$$eval('.sidenav .navbtn:not(.sidenav__toggle)', (els, n) => els.findIndex(e => (e.querySelector('.navbtn__lbl')?.textContent || '') === n), PROF.split('>')[0]);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await cdp.send('Performance.enable'); const m0 = await metrics();
  if (PROF === 'boot') { await page.reload(); await page.waitForSelector('.sidenav .navbtn'); await ownOffice(page); console.log('boot ms', await page.evaluate(() => performance.now() - window.__benchData)); }
  else console.log('ms', await clickMs(`nav:${i + 1}`));
  const m1 = await metrics(); console.log(Object.fromEntries(Object.keys(m1).map(k => [k, Math.round((m1[k] - m0[k]) * (k.endsWith('Count') || k === 'Nodes' ? 1 : 1000))])));
  if (PROF.includes('>')) { const tab = PROF.split('>')[1]; console.log('tab ms', await page.evaluate(async t => { const el = [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.startsWith(t)); const a = performance.now(); el.click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }, tab)); }
  const { profile } = await cdp.send('Profiler.stop');
  const byId = new Map(profile.nodes.map(n => [n.id, n])); const self = new Map(); const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const tot = new Map();
  profile.samples.forEach((id, k) => {
    const dt = (profile.timeDeltas[k + 1] ?? 0) / 1000; const n = byId.get(id);
    const key = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + (n.callFrame.lineNumber + 1);
    self.set(key, (self.get(key) || 0) + dt);
    const seen = new Set(); for (let x = id; x != null; x = parent.get(x)) { const m = byId.get(x); const kk = m.callFrame.functionName + ' ' + m.callFrame.url.split('/').pop() + ':' + (m.callFrame.lineNumber + 1); if (seen.has(kk)) continue; seen.add(kk); tot.set(kk, (tot.get(kk) || 0) + dt); }
  });
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([f, v]) => Math.round(v).toString().padStart(7) + '  ' + f).join('\n');
  const who = process.env.WHO; if (who) { const par = new Map(); profile.samples.forEach((id, k) => { const n = byId.get(id); if (n.callFrame.functionName !== who) return; const dt = (profile.timeDeltas[k + 1] ?? 0) / 1000; const chain = []; for (let x = parent.get(id); x != null && chain.length < 6; x = parent.get(x)) { const m = byId.get(x); chain.push(m.callFrame.functionName + ':' + (m.callFrame.lineNumber + 1)); } const kk = chain.join(' < '); par.set(kk, (par.get(kk) || 0) + dt); }); console.log('--- callers of ' + who + '\n' + top(par, 8)); }
  console.log('--- self\n' + top(self, 25) + '\n--- total\n' + top(tot, 45));
  await browser.close(); srv.httpServer.close(); process.exit(0);
}
// PA.1: the menu groups «Καταστάσεις» and «Χαρτιά και υλικό» fold on a short window. A folded group only opens when pressed, so open
// them first: their rows are then timed as screens like the others, whatever the size of this window
const openGroup = async () => {
  for (let k = 0; k < 4; k++) {
    const folded = await page.$('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)');
    if (!folded) return;
    await folded.click(); await page.waitForTimeout(100);
  }
};
await openGroup();
// Office levels: «Ανταλλαγή» is in this list when the office has a tree (the fake unit of browser mode has), so it is timed with the others
const navs = await page.$$eval('.sidenav .navbtn:not(.sidenav__toggle)', els => els.map((e, i) => [i, e.querySelector('.navbtn__lbl')?.textContent || '']));
for (const [i, name] of navs) {
  const sel = `nav:${i + 1}`;
  const xs = [];
  for (let r = 0; r < REPS; r++) { await clickMs('nav:1'); xs.push(await clickMs(sel)); }
  R['οθόνη ' + name] = med(xs); D['οθόνη ' + name] = await page.evaluate(() => document.getElementsByTagName('*').length);
  // καρτέλες της οθόνης (PR 2.32: this loop also times «Καταστάσεις › Κινήσεις», it clicks every tab of the screen)
  // «Ρυθμίσεις» lands on its overview (no tabs, U11c): open the first group so its section tabs are measured as before
  const groupBtn = await page.$('.main .settings__navitem:nth-of-type(2)');
  if (groupBtn && !(await page.$('.main [role=tab]'))) { await groupBtn.click(); await page.waitForTimeout(100); }
  // κλικ με τη σειρά στη σελίδα (όχι nth-of-type, που μετρά ανά γονέα: οι καρτέλες σε δεύτερη σειρά, π.χ. ΗΚΑΙ › Μπροστά/Πίσω, έβγαιναν -1)
  const tabs = await page.$$eval('.main [role=tab]', els => els.map(e => e.textContent));
  for (let j = 0; j < tabs.length; j++) {
    const ys = []; for (let r = 0; r < REPS; r++) { await tabMs((j + 1) % tabs.length); ys.push(await tabMs(j)); }
    R['  ' + name + ' › ' + tabs[j].replace(/\s*\(\d+\)/, '')] = med(ys); D['  ' + name + ' › ' + tabs[j].replace(/\s*\(\d+\)/, '')] = await page.evaluate(() => document.getElementsByTagName('*').length);
  }
}
// Ρυθμίσεις › Σήμερα: the tab (the board with «Πρόσθεσε»), then the panel of a widget with tiles, jobs and sizes
{
  const settingsAt = navs.findIndex(([, n]) => n === 'Ρυθμίσεις');
  const press = (sel, text, done) => page.evaluate(async ([sel, text, done]) => {
    const el = [...document.querySelectorAll(sel)].find(e => !text || e.textContent.trim() === text); if (!el) return -1;
    const a = performance.now(); el.click();
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    return document.querySelector(done) ? performance.now() - a : -1;
  }, [sel, text, done]);
  const steps = { 'Ρυθμίσεις › Σήμερα': [], 'Ρυθμίσεις › Σήμερα: «Κάνε κάτι τώρα»': [], 'Ρυθμίσεις › Σήμερα: «Οι δουλειές της μέρας»': [], 'Ρυθμίσεις › Σήμερα: «Λήγουν»': [] };
  for (let r = 0; settingsAt >= 0 && r < REPS; r++) {
    await clickMs('nav:1'); await clickMs(`nav:${settingsAt + 1}`);
    await press('.settings__navitem span, .settings__navitem', 'Η μονάδα μου', '.settings__tabs');
    const [tab, tiles, jobs, ends] = Object.values(steps);
    tab.push(await press('.settings__tabs [role=tab]', 'Σήμερα', '.twset__board'));
    tiles.push(await press('[data-widget="do"]', '', '.twset__row'));
    jobs.push(await press('[data-widget="jobs"]', '', '.twset__row'));
    ends.push(await press('[data-widget="ends"]', '', '.twset__s'));
  }
  for (const [name, xs] of Object.entries(steps)) if (xs.length && xs.every(x => x >= 0)) { R['  ' + name] = med(xs); D['  ' + name] = await page.evaluate(() => document.getElementsByTagName('*').length); }
  await clickMs('nav:1');
}
// PA.1: the inner tab «Λίστες» (the editor of the lists of that page) of Ιατρικά, Ποινές, Άδειες and Κινήσεις: click the menu row, then the tab
for (const kind of ['Ιατρικά', 'Ποινές', 'Άδειες', 'Κινήσεις']) {
  const idx = (await page.$$eval('.sidenav .navbtn:not(.sidenav__toggle)', els => els.map(e => (e.querySelector('.navbtn__lbl')?.textContent || '').trim()))).indexOf(kind);
  if (idx < 0) continue;
  const xs = [];
  for (let r = 0; r < REPS; r++) {
    await clickMs(`nav:${idx + 1}`);
    xs.push(await page.evaluate(async () => {
      const el = [...document.querySelectorAll('.main .ui-seg button')].find(b => b.textContent.trim() === 'Λίστες'); if (!el) return -1;
      const a = performance.now(); el.click();
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      return performance.now() - a;
    }));
  }
  if (xs.every(x => x >= 0)) { R['  ' + kind + ' › Λίστες'] = med(xs); D['  ' + kind + ' › Λίστες'] = await page.evaluate(() => document.getElementsByTagName('*').length); }
  await clickMs('nav:1');
}
// PA.2: «Ιατρικά» has the switch Στρατιώτες / Στελέχη / Όλοι (route param stWho) and the tiles «Ενεργές τώρα»: time «Στελέχη» and «Όλοι» like
// PA.3 times «Δύναμη › Στελέχη / Όλοι», then a press on a kind tile (the filter). The menu indexes count the OPEN group (`openGroup`).
{
  await openGroup();
  const idx = (await page.$$eval('.sidenav .navbtn:not(.sidenav__toggle)', els => els.map(e => (e.querySelector('.navbtn__lbl')?.textContent || '').trim()))).indexOf('Ιατρικά');
  if (idx >= 0) {
    await clickMs(`nav:${idx + 1}`);
    await page.waitForTimeout(200);
    if (await page.$('.stwho__seg')) {
      for (const [view, nth] of [['Στελέχη', 2], ['Όλοι', 3]]) {
        const xs = [];
        for (let r = 0; r < REPS; r++) { await clickMs('.stwho__seg .stwho__segbtn:nth-child(1)'); xs.push(await clickMs(`.stwho__seg .stwho__segbtn:nth-child(${nth})`)); }
        R['Ιατρικά › ' + view] = med(xs); D['Ιατρικά › ' + view] = await page.evaluate(() => document.getElementsByTagName('*').length);
      }
      await clickMs('.stwho__seg .stwho__segbtn:nth-child(1)');
      if (await page.$('.stwho__tile:nth-child(2)')) {
        const xs = [];
        for (let r = 0; r < REPS; r++) { await clickMs('.stwho__tile:nth-child(1)'); xs.push(await clickMs('.stwho__tile:nth-child(2)')); }
        R['Ιατρικά › kind tile'] = med(xs);
        await clickMs('.stwho__tile:nth-child(1)');
      }
    }
    await clickMs('nav:1');
  }
}
// PA.1: fold and open the group by hand (the title button, then the folded row)
if (await page.$('.sidenav .sidenav__group--fold')) {
  const fold = await page.evaluate(async () => {
    const a = performance.now(); document.querySelector('.sidenav .sidenav__group--fold').click();
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    return performance.now() - a;
  });
  const open = await page.evaluate(async () => {
    const el = document.querySelector('.sidenav [aria-expanded="false"]:not(.sidenav__toggle)'); if (!el) return -1;
    const a = performance.now(); el.click();
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    return performance.now() - a;
  });
  R['μενού: κλείσιμο ομάδας Καταστάσεις'] = Math.round(fold); R['μενού: άνοιγμα ομάδας Καταστάσεις'] = Math.round(open);
  await openGroup();
}
// Office levels PR 1.4: a child office shown read only (the office switch of the top bar): its screens are timed like the own ones
if (await page.$('.topbar__scope .more__btn')) {
  await page.click('.topbar__scope .more__btn');
  await page.locator('.more__menu [role=menuitem]').nth(2).click(); // 0 = «Όλη η Μονάδα», 1 = own office, 2 = first company
  await page.waitForTimeout(600);
  await openGroup();
  const menuRows = () => page.$$eval('.sidenav .navbtn:not(.sidenav__toggle)', els => els.map((e, i) => [i, e.querySelector('.navbtn__lbl')?.textContent || '']));
  for (const [i, name] of await menuRows()) {
    const xs = []; for (let r = 0; r < REPS; r++) { await clickMs('nav:1'); xs.push(await clickMs(`nav:${i + 1}`)); }
    R['γραφείο › ' + name] = med(xs); D['γραφείο › ' + name] = await page.evaluate(() => document.getElementsByTagName('*').length);
  }
  await ownOffice(page);
  // PR 1.5 + steps 3b and 5: «Όλη η Μονάδα»: the collective «Σήμερα» and the screens of a total
  await page.click('.topbar__scope .more__btn');
  await page.locator('.more__menu [role=menuitem]').nth(0).click();
  await page.waitForSelector('.officetable__table', { timeout: 5000 }).catch(() => {});
  await openGroup(); // the folding groups close on the way here: the numbers of the rows are read again
  for (const [i, name] of (await menuRows()).filter(([, n]) => ['Σήμερα', 'Στρατιώτες', 'Στελέχη', 'Ιατρικά', 'Δύναμη', 'ΗΚΑΙ', 'Υπηρεσίες', 'Εξοδούχοι', 'Λήξεις', 'Οπλισμός', 'Οχήματα', 'Αναλύσεις', 'Θάλαμοι'].includes(n))) {
    const xs = []; for (let r = 0; r < REPS; r++) { await clickMs('nav:1'); xs.push(await clickMs(`nav:${i + 1}`)); }
    R['όλη η μονάδα › ' + name] = med(xs); D['όλη η μονάδα › ' + name] = await page.evaluate(() => document.getElementsByTagName('*').length);
  }
  await ownOffice(page);
}
// μετά από μια εντολή: η οθόνη ξαναζωγραφίζεται με το νέο κομμάτι της κατάστασης (Ctrl+Z στο bench «αγγίζει» το κλειδί)
const after = async (navIdx, key, tab, part, row) => {
  await openGroup(); // PA.1: the indexes of `navs` count the OPEN group; going back to the own office draws it folded again on a short window
  await clickMs(`nav:${navIdx}`);
  if (tab) await page.evaluate(t => [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.startsWith(t))?.click(), tab);
  // PR 2.35: Στελέχη › Υπηρεσίες has the parts Μήνας / Ομάδες / Όρια (a segmented switch under the tabs)
  if (part) await page.evaluate(p => [...document.querySelectorAll('.main .ui-seg button')].find(e => e.textContent === p)?.click(), part);
  // PA.6b: a row of the tab «Ρύθμιση» opens its part inside the tab (the rows have the aria-label «<now>: <title>»)
  if (row) await page.evaluate(t => document.querySelector(`.main .set-row button[aria-label$=": ${t}"]`)?.click(), row);
  await page.waitForTimeout(300);
  const xs = [];
  for (let r = 0; r < REPS; r++) xs.push(await page.evaluate(async key => {
    window.__benchTouch = key; const a = performance.now();
    const p = window.api.undo; let done; const w = new Promise(r => (done = r));
    window.api.undo = async (...x) => { const res = await p(...x); setTimeout(done, 0); return res; };
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    await w; window.api.undo = p;
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    return performance.now() - a;
  }, key));
  return med(xs);
};
// το κουμπί «Δυναμολόγιο» λέγεται πια «Στρατιώτες» (#369)· τα κλειδιά των αποτελεσμάτων μένουν όπως ήταν
const NAV_NAME = { 'Δυναμολόγιο': 'Στρατιώτες' };
const navIdx = name => { const i = navs.find(([, n]) => n === (NAV_NAME[name] || name))?.[0]; if (i == null) throw new Error('Δεν βρέθηκε κουμπί πλοήγησης «' + name + '»'); return i + 1; };
for (const [scr, key, tab, part, row] of [['Σήμερα', 'statuses'], ['Δυναμολόγιο', 'people'], ['Υπηρεσίες', 'guards', 'Θέσεις'], ['Υπηρεσίες', 'guards', 'Έλεγχος'], ['Υπηρεσίες', 'guards', 'Έλεγχος', 'Σύνολα περιόδου'], ['Υπηρεσίες', 'guards', 'Ποιος'],
  // PA.6b: the two new tabs of Υπηρεσίες and each part of «Ρύθμιση» (the rules and the hours are pages of the tab)
  ['Υπηρεσίες', 'guards', 'Σ.Ι. και καταστάσεις'], ['Υπηρεσίες', 'guards', 'Ρύθμιση'], ['Υπηρεσίες', 'guards', 'Ρύθμιση', null, 'Οι υπηρεσίες της μονάδας'], ['Υπηρεσίες', 'guards', 'Ρύθμιση', null, 'Κανόνες υπηρεσιών'], ['Υπηρεσίες', 'guards', 'Ρύθμιση', null, 'Ώρες'], ['Υπηρεσίες', 'guards', 'Ρύθμιση', null, 'Αργίες'],
  ['Εξοδούχοι', 'statuses'], ['ΗΚΑΙ', 'statuses'], ['Οπλισμός', 'people', 'Όπλα'],
  // νέες οθόνες (έλεγχος 25/11): στελέχη, μητρώο, υλικό, οχήματα
  ['Στελέχη', 'cadreDuties', 'Υπηρεσίες'], ['Στελέχη', 'cadreDuties', 'Υπηρεσίες', 'Ποιος κάνει τι'], ['Στελέχη', 'cadreDuties', 'Υπηρεσίες', 'Ομάδες'], ['Στελέχη', 'cadreDuties', 'Υπηρεσίες', 'Σ.Ι. και καταστάσεις'], ['Στελέχη', 'cadreDuties', 'Υπηρεσίες', 'Όρια'], ['Στελέχη', 'cadreDuties', 'Υπηρεσίες', 'Έλεγχος'], ['Στελέχη', 'cadreAbs', 'Πρόγραμμα'], ['Στελέχη', 'cadreDutyOf', 'Ευεργετικά'], ['Δυναμολόγιο', 'statuses', 'Ημερολόγιο μήνα'], ['Οπλισμός', 'assets', 'Μητρώο'], ['Οπλισμός', 'assets', 'Υλικό'], ['Οχήματα', 'assets']])
  R['μετά από εντολή (' + key + '): ' + scr + (tab ? ' › ' + tab : '') + (part ? ' › ' + part : '') + (row ? ' › ' + row : '')] = await after(navIdx(scr), key, tab, part, row);
// «Βοήθεια»: the top bar button (the area of the screen), «Κάθε μέρα», an area, a job and «Άνοιξε: …», which shows the steps card
{
  const xs = { front: [], area: [], task: [], card: [] };
  // the time from a press on the first match to the first paint where `done` is in the page
  const press = (sel, text, done) => page.evaluate(async ([sel, text, done]) => {
    const b = [...document.querySelectorAll(sel)].find(e => !text || e.textContent.trim().startsWith(text)); if (!b) return -1;
    const a = performance.now(); b.click();
    for (let i = 0; i < 400 && !document.querySelector(done); i++) await new Promise(r => setTimeout(r, 5));
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a;
  }, [sel, text, done]);
  for (let r = 0; r < REPS; r++) {
    await clickMs('nav:1'); await page.waitForTimeout(150);
    xs.front.push(await press('[aria-label="Βοήθεια"]', '', '.guide__card'));
    await press('.guidenav button', 'Κάθε μέρα', '.guide__card .steps');
    xs.area.push(await press('.guidenav button', 'Υπηρεσίες', '.guide__group'));
    xs.task.push(await press('.guide__group .guide__link', '', '.guide__go'));
    xs.card.push(await press('.guide__go button', '', '.helpcard'));
    await press('.helpcard button', 'Κλείσε', '.main');
  }
  R['οθόνη Βοήθεια'] = med(xs.front);
  for (const [k, name] of [['area', 'ενότητα'], ['task', 'δουλειά'], ['card', 'κάρτα βημάτων']]) R['Βοήθεια › ' + name] = med(xs[k]);
}
// PA.3: «Δύναμη» › «Στελέχη» and «Όλοι» (the switch keeps its choice while the app is open, so each rep goes back to the soldiers first)
await clickMs(`nav:${navIdx('Δύναμη')}`);
await page.waitForTimeout(200);
for (const [view, nth] of [['Στελέχη', 2], ['Όλοι', 3]]) {
  const xs = [];
  for (let r = 0; r < REPS; r++) { await clickMs('.strength__who .strength__segbtn:nth-child(1)'); xs.push(await clickMs(`.strength__who .strength__segbtn:nth-child(${nth})`)); }
  R['Δύναμη › ' + view] = med(xs); D['Δύναμη › ' + view] = await page.evaluate(() => document.getElementsByTagName('*').length);
}
await clickMs('.strength__who .strength__segbtn:nth-child(1)');
// «Υπηρεσίες › Στρατόπεδο»: unlock the sample drawing, then the time of the sketch and of the drawing mode
{
  await clickMs(`nav:${navIdx('Υπηρεσίες')}`);
  const tab = name => page.evaluate(async name => {
    const el = [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.startsWith(name)); if (!el) return -1;
    const a = performance.now(); el.click();
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    return performance.now() - a;
  }, name);
  if (await tab('Στρατόπεδο') >= 0) {
    await page.waitForSelector('.camp__lock input, .camp .fplan');
    const code = await page.$('.camp__lock input');
    if (code) { await code.fill('123456'); await page.click('.camp__lock button[type=submit]'); }
    await page.waitForSelector('.camp .fplan');
    const sketch = [], draw = [];
    for (let r = 0; r < REPS; r++) {
      await tab('Θέσεις'); sketch.push(await tab('Στρατόπεδο')); await page.waitForSelector('.camp .fplan');
      const a = Date.now(); await page.locator('.main button', { hasText: /^Σχεδίαση$/ }).click();
      await page.waitForSelector('.campdraw .planed'); draw.push(Date.now() - a);
      D['Στρατόπεδο › Σχεδίαση'] = await page.evaluate(() => document.getElementsByTagName('*').length);
      await page.locator('.campdraw button', { hasText: /^Άκυρο$/ }).click(); await page.waitForSelector('.camp .fplan');
    }
    R['Στρατόπεδο › σχέδιο'] = med(sketch); R['Στρατόπεδο › Σχεδίαση'] = med(draw);
    R['παράθυρο: Στρατόπεδο › Άλλαξε κωδικό…'] = await (async () => {
      await page.locator('.camp .more__btn').click();
      const a = Date.now(); await page.locator('.more__menu [role=menuitem]', { hasText: 'Άλλαξε κωδικό…' }).click();
      await page.waitForSelector('.ui-dialog'); const ms = Date.now() - a;
      await page.keyboard.press('Escape'); return ms;
    })();
    R['παράθυρο: Στρατόπεδο › Άνοιξε από αρχείο…'] = await (async () => {
      await page.locator('.camp .more__btn').click();
      const a = Date.now(); await page.locator('.more__menu [role=menuitem]', { hasText: 'Άνοιξε από αρχείο…' }).click();
      await page.waitForSelector('.ui-dialog'); const ms = Date.now() - a;
      await page.keyboard.press('Escape'); return ms;
    })();
    await tab('Θέσεις');
  }
}
// αναζήτηση στο Δυναμολόγιο: ένα γράμμα· πρώτα η καρτέλα «Λίστα» (η οθόνη θυμάται την τελευταία καρτέλα, το Ημερολόγιο, χωρίς αναζήτηση: έβγαινε -1)
await clickMs('nav:2');
await page.evaluate(() => [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.startsWith('Λίστα'))?.click());
await page.waitForTimeout(100);
const typing = await page.evaluate(async () => {
  const el = document.querySelector('.main input[type="search"]'); if (!el) return -1;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const xs = [];
  for (const v of ['Δ', 'ΔΟ', 'ΔΟΚ', '', 'Π', '']) {
    const a = performance.now(); setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); xs.push(performance.now() - a);
  }
  return xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
});
R['Δυναμολόγιο: πληκτρολόγηση στην αναζήτηση'] = Math.round(typing);
// PR 2.4: the windows that open from a button: «Συμπλήρωσε τον μήνα…» (with «Μόνο από θαλάμους…»), its rooms window, and
// «Χωρίς υπηρεσία ως…» (from «Επιλογή» → «Υπηρεσίες…» of Στρατιώτες and from the room button of «Ποιος κάνει τι»)
const clickTxt = txt => page.evaluate(async t => {
  const find = () => [...document.querySelectorAll('button,[role=menuitem],[role=option]')].find(e => !e.disabled && e.textContent.trim().startsWith(t));
  let el = find();
  for (const m of el ? [] : document.querySelectorAll('.more__btn')) { m.click(); await new Promise(r => setTimeout(r, 120)); el = find(); if (el) break; m.click(); }
  if (!el) return false; el.click(); return true;
}, txt);
const openMs = async (navI, tab, steps) => {
  await clickMs(`nav:${navI}`);
  if (tab) await page.evaluate(t => [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.startsWith(t))?.click(), tab);
  await page.waitForTimeout(300);
  for (const st of steps.slice(0, -1)) { await st(); await page.waitForTimeout(150); }
  const a = Date.now(); await steps[steps.length - 1]();
  await page.waitForSelector('.ui-dialog', { timeout: 3000 }); const ms = Date.now() - a;
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await page.evaluate(() => document.querySelectorAll('.ui-dialog [aria-label="Κλείσιμο"], .ui-dialog__x').forEach(b => b.click()));
  return ms;
};
const say = txt => async () => { if (!(await clickTxt(txt))) throw new Error('Δεν βρέθηκε «' + txt + '»'); };
R['παράθυρο: Υπηρεσίες › Συμπλήρωσε τον μήνα…'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [say('Συμπλήρωσε τον μήνα')]);
R['παράθυρο: μήνας › Μόνο από θαλάμους…'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [say('Συμπλήρωσε τον μήνα'), say('Μόνο από θαλάμους')]);
R['παράθυρο: Στρατιώτες › Επιλογή › Υπηρεσίες…'] = await openMs(navIdx('Δυναμολόγιο'), 'Λίστα', [say('Επιλογή…'), say('Όλοι όσοι φαίνονται'), say('Υπηρεσίες…')]);
R['παράθυρο: Ποιος κάνει τι › Χωρίς υπηρεσία ως…'] = await openMs(navIdx('Υπηρεσίες'), 'Ποιος', [
  async () => { await page.evaluate(() => document.querySelector('.whod .toolbar [aria-label="Θάλαμος"]')?.click()); await page.waitForTimeout(150); await clickTxt('Θάλαμος 1 '); }, say('Χωρίς υπηρεσία ως')]);
// PB.2a: the «Οδηγός ΗΚΑΙ» (ΗΚΑΛ): menu «Οδηγός ΗΚΑΙ…» of the ΗΚΑΙ screen; the time to the first paint of the window with its step 1
R['παράθυρο: Οδηγός ΗΚΑΙ'] = await openMs(navIdx('ΗΚΑΙ'), null, [say('Οδηγός ΗΚΑ')]);
// PC.6d2: the window «Νέα ΗΚΑΙ» (menu «Νέα ΗΚΑΙ από το μηδέν…» of the ΗΚΑΙ screen); the time to the first paint of its step 1 (the window loads on demand)
R['παράθυρο: Νέα ΗΚΑΙ'] = await openMs(navIdx('ΗΚΑΙ'), null, [say('Νέα ΗΚΑ')]);
// Ranks 2027: «Νέοι βαθμοί 2027» (a row of «Περισσότερα» of Στελέχη); the time to the first paint of the window (it loads on demand)
R['παράθυρο: Νέοι βαθμοί 2027'] = await openMs(navIdx('Στελέχη'), 'Λίστα', [say('Νέοι βαθμοί 2027')]);
// «Εξαγωγή καρτέλας…» on the card of a soldier and of a cadre member (the window loads on demand); the card stays open behind it
for (const [name, menu] of [['στρατιώτη', 'Δυναμολόγιο'], ['στελέχους', 'Στελέχη']]) {
  const openRow = () => page.evaluate(() => document.querySelector('.ptable--roster .ptable__row, .pcard')?.click());
  R['παράθυρο: Εξαγωγή καρτέλας ' + name] = await openMs(navIdx(menu), 'Λίστα', [openRow, say('Εξαγωγή καρτέλας')]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
}
// «Θάλαμοι»: one room, its drawing mode and the window of the ready layouts (the menu row, timed above, is the overview of the cards)
{
  const xs = { room: [], draw: [], night: [] };
  const press = (sel, text) => page.evaluate(async ([sel, text]) => { const b = [...document.querySelectorAll(sel)].find(e => !text || e.textContent.trim().startsWith(text)); if (!b) return -1; const a = performance.now(); b.click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }, [sel, text]);
  for (let r = 0; r < REPS; r++) {
    await clickMs(`nav:${navIdx('Θάλαμοι')}`); await page.waitForTimeout(300);
    xs.room.push(await press('.main .roomcard__open')); await page.waitForTimeout(200);
    xs.night.push(await press('.main .rooms__night button', 'Απόψε')); await page.waitForTimeout(200);
    await press('.main .rooms__night button', 'Ποιος μένει'); await page.waitForTimeout(100);
    xs.draw.push(await press('.main .page-head button', 'Σχεδίαση')); await page.waitForTimeout(200);
    // leave the drawing mode: the menu alone keeps it for the next room
    await press('.main .page-head button', 'Άκυρο'); await page.waitForTimeout(200);
  }
  R['σελίδα: Θάλαμοι › θάλαμος'] = med(xs.room); R['σελίδα: Θάλαμοι › Σχεδίαση'] = med(xs.draw);
  R['πάτημα: Θάλαμοι › Απόψε'] = med(xs.night);
  R['παράθυρο: Θάλαμοι › Έτοιμη διάταξη…'] = await openMs(navIdx('Θάλαμοι'), null, [async () => { await press('.main .roomcard__open'); await page.waitForTimeout(200); await press('.main .page-head button', 'Σχεδίαση'); }, say('Έτοιμη διάταξη')]);
  // a man and a free bed pressed, the window «Μοίρασε», the tab «Χωρίς κρεβάτι»
  const place = cls => page.evaluate(async cls => { const b = document.querySelector('.main .rooms__sheet .rp__place:has(.' + cls + ')'); if (!b) return -1; const a = performance.now(); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }, cls);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); await press('.main .page-head button', 'Άκυρο'); await page.waitForTimeout(150);
  const ys = { man: [], free: [], tab: [], cover: [] };
  for (let r = 0; r < REPS; r++) {
    await clickMs(`nav:${navIdx('Θάλαμοι')}`); await page.waitForTimeout(300);
    ys.tab.push(await press('.main .page-head [role=tab]', 'Χωρίς κρεβάτι')); await page.waitForTimeout(200);
    ys.cover.push(await press('.main .page-head [role=tab]', 'Πίνακας')); await page.waitForTimeout(200);
    await press('.main .page-head [role=tab]', 'Σχέδιο'); await page.waitForTimeout(200);
    await press('.main .roomcard__open'); await page.waitForTimeout(200);
    ys.man.push(await place('rp__bed--take')); await page.waitForTimeout(100);
    ys.free.push(await place('rp__bed--free')); await page.waitForTimeout(100);
  }
  R['σελίδα: Θάλαμοι › Χωρίς κρεβάτι'] = med(ys.tab);
  R['σελίδα: Θάλαμοι › Πίνακας'] = med(ys.cover);
  R['πάτημα: Θάλαμοι › άτομο'] = med(ys.man); R['πάτημα: Θάλαμοι › ελεύθερο κρεβάτι'] = med(ys.free);
  R['παράθυρο: Θάλαμοι › Μοίρασε όσους λείπουν'] = await openMs(navIdx('Θάλαμοι'), null, [say('Μοίρασε όσους λείπουν')]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  // the switch to the στελέχη and one of their θάλαμοι (the base build has neither: -1)
  const zs = { cut: [], room: [] };
  for (let r = 0; r < REPS; r++) {
    await clickMs(`nav:${navIdx('Θάλαμοι')}`); await page.waitForTimeout(300);
    zs.cut.push(await press('.main .page-head .ui-seg button', 'Στελέχη')); await page.waitForTimeout(200);
    zs.room.push(await press('.main .roomcard__open')); await page.waitForTimeout(200);
    await clickMs(`nav:${navIdx('Θάλαμοι')}`); await page.waitForTimeout(300);
    await press('.main .page-head .ui-seg button', 'Όλοι'); await page.waitForTimeout(100);
  }
  R['πάτημα: Θάλαμοι › Στελέχη'] = med(zs.cut); R['σελίδα: Θάλαμοι › θάλαμος στελεχών'] = med(zs.room);
  // «Εκτύπωση…»: the window of the papers (its chunk loads on the press)
  R['παράθυρο: Θάλαμοι › Εκτύπωση…'] = await openMs(navIdx('Θάλαμοι'), null, [say('Εκτύπωση…')]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await clickMs('nav:1');
}
// «Οπλισμός» › «Κάτοψη»: the switch of the tools line, a press on a rack, and the drawing mode
{
  const xs = { plan: [], rack: [], draw: [] };
  const time = (pick) => page.evaluate(async (pick) => {
    const el = pick === 'plan' ? [...document.querySelectorAll('.main .wtools__end .ui-seg button')].find(e => e.textContent === 'Κάτοψη')
      : pick === 'rack' ? document.querySelector('.main .armory__map .armory__back')
      : [...document.querySelectorAll('[role^=menuitem]')].find(e => e.textContent.startsWith('Σχεδίαση του χώρου'));
    if (!el) return -1;
    const a = performance.now(); el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const done = pick === 'plan' ? '.armory .fplan' : pick === 'rack' ? '.armory__cell' : '.armory-draw .planed';
    for (let i = 0; i < 400 && !document.querySelector(done); i++) await new Promise(r => setTimeout(r, 5));
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a;
  }, pick);
  for (let r = 0; r < REPS; r++) {
    await openGroup(); await clickMs(`nav:${navIdx('Οπλισμός')}`); await page.waitForTimeout(300);
    await page.evaluate(() => [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.startsWith('Όπλα'))?.click()); await page.waitForTimeout(150);
    xs.plan.push(await time('plan')); await page.waitForTimeout(200);
    xs.rack.push(await time('rack')); await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('.main .wtools__more .more__btn')?.click()); await page.waitForTimeout(150);
    xs.draw.push(await time('draw')); await page.waitForTimeout(200);
    await page.evaluate(() => [...document.querySelectorAll('.armory-draw .page-head button')].find(e => e.textContent === 'Άκυρο')?.click()); await page.waitForTimeout(200);
    await page.evaluate(() => [...document.querySelectorAll('.main .wtools__end .ui-seg button')].find(e => e.textContent === 'Λίστα')?.click()); await page.waitForTimeout(150);
  }
  // «Εκτύπωση…» of a rack: the window of the papers (its chunk loads on the press)
  R['παράθυρο: Οπλισμός › Εκτύπωση…'] = await openMs(navIdx('Οπλισμός'), null, [say('Κάτοψη'), async () => { await page.evaluate(() => document.querySelector('.main .armory__map .armory__back')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await page.waitForTimeout(200); }, say('Εκτύπωση…')]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await openGroup(); await clickMs(`nav:${navIdx('Οπλισμός')}`); await page.waitForTimeout(200);
  await page.evaluate(() => [...document.querySelectorAll('.main .wtools__end .ui-seg button')].find(e => e.textContent === 'Λίστα')?.click()); await page.waitForTimeout(150);
  R['σελίδα: Οπλισμός › Κάτοψη'] = med(xs.plan); R['πάτημα: Οπλισμός › οπλοβαστός'] = med(xs.rack); R['σελίδα: Οπλισμός › Σχεδίαση'] = med(xs.draw);
  await clickMs('nav:1');
}
// PC.6a: the page «ΗΚΑΙ › Στήσιμο» (button «Στήσιμο της ΗΚΑΙ…» of the day view) and its five tabs; «‹ Στην ΗΚΑΙ της μέρας» goes back
{
  const xs = { page: [], head: [], part: [], front: [] };
  const tabsOf = ['Καταστάσεις', 'Στήλες', 'Γραμμές', 'Μπροστά σελίδα', 'Πίσω σελίδα'];
  for (const k of tabsOf) xs[k] = [];
  for (let r = 0; r < REPS; r++) {
    await clickMs(`nav:${navIdx('ΗΚΑΙ')}`); await page.waitForTimeout(300);
    xs.page.push(await page.evaluate(async () => { const b = [...document.querySelectorAll('.main button')].find(e => e.textContent.trim().startsWith('Στήσιμο της ΗΚΑ')); if (!b) return -1; const a = performance.now(); b.click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }));
    for (const [j, k] of tabsOf.entries()) { await page.waitForTimeout(150); xs[k].push(await tabMs(j)); }
    // PC.6b: a press on a heading of the picture in the tab «Στήλες» opens the panel of that column
    await page.evaluate(() => [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.trim() === 'Στήλες')?.click()); await page.waitForTimeout(400);
    xs.head.push(await page.evaluate(async () => { const b = document.querySelectorAll('.main .hkcols__head')[5]; if (!b) return -1; const a = performance.now(); b.click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }));
    // PC.6c: the tab «Πίσω σελίδα» is a list of parts: «Άλλαξε» of «ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ» opens its panel; «Μπροστά σελίδα» is the same list
    await page.evaluate(() => [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.trim() === 'Πίσω σελίδα')?.click()); await page.waitForTimeout(400);
    xs.part.push(await page.evaluate(async () => { const b = document.querySelectorAll('.main .hkback__row .ui-btn')[6]; if (!b) return -1; const a = performance.now(); b.click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }));
    xs.front.push(await page.evaluate(async () => { const b = [...document.querySelectorAll('.main [role=tab]')].find(e => e.textContent.trim() === 'Μπροστά σελίδα'); if (!b) return -1; const a = performance.now(); b.click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - a; }));
    await page.evaluate(() => [...document.querySelectorAll('.main .back-line__btn')].find(e => e.textContent.includes('της μέρας'))?.click());
  }
  R['σελίδα: ΗΚΑΙ › Στήσιμο › Πίσω σελίδα › ενότητα'] = med(xs.part);
  R['σελίδα: ΗΚΑΙ › Στήσιμο › Μπροστά σελίδα › λίστα'] = med(xs.front);
  R['σελίδα: ΗΚΑΙ › Στήσιμο'] = med(xs.page);
  for (const k of tabsOf) R['σελίδα: ΗΚΑΙ › Στήσιμο › ' + k] = med(xs[k]);
  R['σελίδα: ΗΚΑΙ › Στήσιμο › Στήλες › επικεφαλίδα'] = med(xs.head);
}
// PB.3a: «Οδηγός υπηρεσιών…» (full window, loaded on demand): stage 1 «Σετ», then stage 2 «Υπηρεσίες» after «Επόμενο: η πρώτη υπηρεσία ›»
R['παράθυρο: Υπηρεσίες › Οδηγός υπηρεσιών (Σετ)'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [say('Οδηγός υπηρεσιών')]);
R['παράθυρο: Οδηγός υπηρεσιών › Υπηρεσίες'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [say('Οδηγός υπηρεσιών'), say('Επόμενο: η πρώτη υπηρεσία')]);
// improvements 13, 14: the windows «Επιθυμίες…» and «Όχι μαζί…» (rows of «Περισσότερα» of Θέσεις)
R['παράθυρο: Υπηρεσίες › Επιθυμίες…'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [say('Επιθυμίες…')]);
R['παράθυρο: Υπηρεσίες › Όχι μαζί…'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [say('Όχι μαζί…')]);
// PR 2.19: the seat picker «Ποιος μπαίνει στη θέση;» (first «Άλλαξε» or «Βάλε άτομο» of Θέσεις): it reads the fairness order and its words when it opens
R['παράθυρο: Θέσεις › Ποιος μπαίνει στη θέση;'] = await openMs(navIdx('Υπηρεσίες'), 'Θέσεις', [
  // tomorrow (today may be locked once its seats started), then open the first closed block (not timed)
  () => page.evaluate(() => [...document.querySelectorAll('.main .daybtn')].find(e => e.textContent.includes('αύριο'))?.click()),
  () => page.evaluate(() => { if (!document.querySelector('.main .post .post__acts button')) document.querySelector('.main .gblock__hd [aria-expanded="false"]')?.click(); }),
  async () => { if (!(await page.evaluate(() => { const b = document.querySelector('.main .post .post__acts button'); b?.click(); return !!b; }))) throw new Error('Δεν βρέθηκε θέση'); }]);
// «Αναλύσεις» (the table view; the nav time above opens it): another view from the switch, a number («Ποιοι είναι»), a heading
// («Τι σημαίνει») and a period. A press is timed to the next picture; a new table also waits for its rows (the answer is asked).
{
  const an = navIdx('Αναλύσεις');
  const xs = { month: [], rows: [], people: [], who: [], opened: [], meaning: [], period: [], days: [], setup: [], tick: [], headmenu: [], percent: [], bar: [], plus: [], rowmenu: [], ticks: [], cadre: [], weapons: [], sw: [], newview: [], saveas: [], own: [], ownFree: [], weeks: [], steps: [], toform: [], compare: [], compared: [], chart: [], chartType: [], chartCol: [], turn: [], openAs: [] };
  // click, then wait until `done` (a selector) is there and the table is not busy
  const timeTo = (sel, text, done) => page.evaluate(async ([sel, text, done]) => {
    const b = [...document.querySelectorAll(sel)].find(e => !text || e.textContent.includes(text)); if (!b) return -1;
    const a = performance.now(); b.click();
    for (let i = 0; i < 400 && !(document.querySelector(done) && !document.querySelector('.tv__box[aria-busy="true"]')); i++) await new Promise(r => setTimeout(r, 5));
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return document.querySelector(done) ? performance.now() - a : -1;
  }, [sel, text, done]);
  for (let r = 0; r < REPS; r++) {
    await clickMs('nav:1'); xs.month.push(await timeTo('.sidenav .navbtn', 'Αναλύσεις', '.tv__r--today'));
    xs.turn.push(await timeTo('.tv__turn', '', '.tv__t--turned .tv__tc--today'));
    await timeTo('.tv__turn', '', '.tv__t:not(.tv__t--turned) .tv__r--today');
    await clickMs('.tv__changed .tv__link');
    xs.toform.push(await timeTo('.tv__dock-btns .ui-btn', 'Βάλ', '.ui-dialog .a2f'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(60);
    xs.who.push(await timeTo('.tv__r--today .tv__num', '', '.tv__who tbody tr'));
    xs.opened.push(await timeTo('.tv__pfoot .ui-btn', 'Άνοιξε ως πίνακα', '.tv__t tr[data-key^="p"]'));
    await timeTo('.tv__changed .tv__link', '', '.tv__r--today');
    xs.headmenu.push(await timeTo('.tv__headbtn', 'Ελεύθεροι', '.tv__menu'));
    xs.meaning.push(await timeTo('.tv__mi', 'Τι σημαίνει', '.tv__means-big'));
    await clickMs('.tv__close');
    // a column as number and percentage, then the saved view again
    await timeTo('.tv__headbtn', 'Ελεύθεροι', '.tv__menu');
    xs.percent.push(await timeTo('.tv__mi', 'Αριθμό και ποσοστό', '.tv__pct'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(60);
    await timeTo('.tv__changed .tv__link', '', '.tv__r--today');
    await clickMs('.tv__headbtn'); xs.bar.push(await timeTo('.tv__mi', 'Μπάρα στα κελιά', '.tv__bar'));
    // the saved views: «Αποθήκευση ως…» on a changed table, the switch, «Νέα προβολή»
    xs.saveas.push(await timeTo('.tv__changed .ui-btn', 'Αποθήκευση ως…', '.ui-dialog #tv-name'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(60);
    xs.sw.push(await timeTo('.tv__view', '', '.tv__switch'));
    xs.newview.push(await timeTo('.tv__switch-foot button', '', '.tv__panel--guide'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(60);
    await clickMs('.tv__changed .tv__link');
    xs.plus.push(await timeTo('.tv__plusbtn', '', '.tv__panel--setup .tv__search'));
    await clickMs('.tv__close');
    await clickMs('.tv__tool[data-tool="period"]'); xs.period.push(await timeTo('.tv__chip', '3 μήνες', '.tv__t tbody tr:nth-child(60)'));
    await clickMs('.tv__close');
    // PR 5C1: «Ρύθμιση του πίνακα»: the columns tab, a column ticked, then a filter (the table is asked again)
    xs.setup.push(await timeTo('.tv__tool[data-tool="cols"]', '', '.tv__panel--setup .tv__col'));
    xs.tick.push(await timeTo('.tv__panel .tv__col .tv__tick input:not(:checked)', '', '.tv__changed'));
    // «Δικός μου υπολογισμός»: the lines on paper, then the line of keys; «×» drops it
    xs.own.push(await timeTo('.tv__panel--setup .ui-btn', 'Δικός μου υπολογισμός', '.tv__panel--own .tv__paper'));
    xs.ownFree.push(await timeTo('.tv__link', 'Πιο σύνθετος τύπος', '.tv__fline'));
    await clickMs('.tv__panel--own .tv__close');
    await clickMs('.tv__moremenu .more__btn'); await timeTo('.more__item', 'Φίλτρα…', '.tv__panel--setup');
    await clickMs('.tv__panel .tv__link');
    await clickMs('.tv__changed .tv__link'); await clickMs('.tv__close');
    await clickMs('.tv__view'); xs.rows.push(await timeTo('.tv__item', 'Σήμερα ανά θάλαμο', '.tv__t tr[data-key^="g:"]'));
    xs.chart.push(await timeTo('.tv__look button', 'Γράφημα', '.tv__chart .chart__svg'));
    // the tab «Εμφάνιση»: a second column, then «Στήλες» and back to «Μπάρες»
    await clickMs('.tv__tool[data-tool="rows"]'); await timeTo('#tv-tab-view', '', '.tv__shows');
    xs.chartCol.push(await timeTo('.tv__shows input:not(:checked):not(:disabled)', '', '.tv__shows:has(input:checked) ~ .tv__shows input:checked'));
    xs.chartType.push(await timeTo('.tv__pick[data-pick="columns"]', '', '.tv__pick[data-pick="columns"][aria-pressed="true"]'));
    await timeTo('.tv__pick[data-pick="bars"]', '', '.tv__pick[data-pick="bars"][aria-pressed="true"]');
    await clickMs('.tv__close');
    xs.openAs.push(await timeTo('.tv__look .tvdots button', '', '.tv__look [role="menuitemcheckbox"]'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(60);
    await clickMs('.tv__look button:first-child');
    await clickMs('.tv__view'); xs.people.push(await timeTo('.tv__item', 'Υπηρεσίες του μήνα ανά στρατιώτη', '.tv__t tr[data-key^="p"]'));
    xs.rowmenu.push(await timeTo('tbody tr[data-key]:not(.tv__r--group) .tv__rowbtn', '', '.tv__menu'));
    xs.ticks.push(await timeTo('.tv__mi', 'Διάλεξε γραμμές', '.tv__tickbox'));
    await clickMs('.tv__picking button:last-child');
    // time: a table of weeks, then the soldiers with three months as columns
    await clickMs('.tv__view'); await timeTo('.tv__item', 'Ο μήνας μέρα με τη μέρα', '.tv__r--today');
    await clickMs('.tv__tool[data-tool="period"]');
    xs.weeks.push(await timeTo('.ui-seg button', 'Ανά εβδομάδα', '.tv__rsub'));
    await clickMs('.tv__close'); await clickMs('.tv__changed .tv__link');
    await clickMs('.tv__view'); await timeTo('.tv__item', 'Υπηρεσίες του μήνα ανά στρατιώτη', '.tv__t tr[data-key^="p"]');
    await clickMs('.tv__tool[data-tool="period"]'); await timeTo('.tv__chip', '3 μήνες', '.tv__t tbody tr:nth-child(60)');
    xs.steps.push(await timeTo('.ui-seg button', 'Ανά μήνα', '.tv__h--step'));
    await clickMs('.tv__close'); await clickMs('.tv__changed .tv__link');
    // PR 5D: tables of other things: the cadre, then the weapons (the buttons of the things in the tab «Ποιους»)
    await clickMs('.tv__tool[data-tool="rows"]');
    xs.cadre.push(await timeTo('.tv__pick[data-pick="cadre"]', '', '.tv__t tr[data-key^="c:"]'));
    xs.weapons.push(await timeTo('.tv__pick[data-pick="weapon"]', '', '.tv__t tbody tr[data-key]:not([data-key^="c:"])'));
    await clickMs('.tv__close');
    await clickMs('.tv__view'); xs.days.push(await timeTo('.tv__item', 'Ο μήνας μέρα με τη μέρα', '.tv__r--today'));
    // «Σύγκριση…»: the panel, then two rooms side by side
    await clickMs('.tv__moremenu .more__btn'); xs.compare.push(await timeTo('.more__item', 'Σύγκριση…', '.tv__panel .tv__cmp-list'));
    await timeTo('.tv__panel .tv__chip', 'Θάλαμοι', '.tv__cmp-list');
    await clickMs('.tv__cmp-list .tv__tick:nth-child(1) input');
    xs.compared.push(await timeTo('.tv__cmp-list .tv__tick:nth-child(2) input', '', '.tv__cmp-diff'));
    await clickMs('.tv__close');
  }
  if (!an) throw new Error('no menu row «Αναλύσεις»');
  R['Αναλύσεις › ο μήνας (ως τον γεμάτο πίνακα)'] = med(xs.month); R['Αναλύσεις › «Ποιοι είναι» (πάτημα αριθμού)'] = med(xs.who); R['Αναλύσεις › «Άνοιξε ως πίνακα»'] = med(xs.opened); R['Αναλύσεις › «Τι σημαίνει» (πάτημα στήλης)'] = med(xs.meaning); R['Αναλύσεις › περίοδος 3 μήνες'] = med(xs.period); R['Αναλύσεις › ανά θάλαμο'] = med(xs.rows); R['Αναλύσεις › ανά στρατιώτη'] = med(xs.people); R['Αναλύσεις › πίσω στον μήνα'] = med(xs.days); R['Αναλύσεις › «Ρύθμιση του πίνακα» (στήλες)'] = med(xs.setup); R['Αναλύσεις › τσεκ σε στήλη'] = med(xs.tick);
  R['Αναλύσεις › μενού στήλης'] = med(xs.headmenu); R['Αναλύσεις › ποσοστό σε στήλη'] = med(xs.percent); R['Αναλύσεις › μπάρα στα κελιά'] = med(xs.bar); R['Αναλύσεις › «+ Στήλη»'] = med(xs.plus); R['Αναλύσεις › μενού γραμμής'] = med(xs.rowmenu); R['Αναλύσεις › διάλεξε γραμμές'] = med(xs.ticks); R['Αναλύσεις › στελέχη'] = med(xs.cadre); R['Αναλύσεις › όπλα'] = med(xs.weapons);
  R['Αναλύσεις › «Αποθήκευση ως…»'] = med(xs.saveas); R['Αναλύσεις › λίστα προβολών'] = med(xs.sw); R['Αναλύσεις › «Νέα προβολή»'] = med(xs.newview); R['Αναλύσεις › «Δική μου στήλη»'] = med(xs.own); R['Αναλύσεις › «Δικός τύπος»'] = med(xs.ownFree); R['Αναλύσεις › «Βάλ\' το σε έντυπο…»'] = med(xs.toform); R['Αναλύσεις › «Σύγκριση…»'] = med(xs.compare); R['Αναλύσεις › σύγκριση 2 θαλάμων'] = med(xs.compared); R['Αναλύσεις › «Γράφημα»'] = med(xs.chart); R['Αναλύσεις › γράφημα: δεύτερη στήλη'] = med(xs.chartCol); R['Αναλύσεις › γράφημα: τύπος «Στήλες»'] = med(xs.chartType); R['Αναλύσεις › γραμμές ⇄ στήλες (ο μήνας)'] = med(xs.turn); R['Αναλύσεις › «⋯» της προβολής'] = med(xs.openAs);
  R['Αναλύσεις › γραμμές ανά εβδομάδα'] = med(xs.weeks); R['Αναλύσεις › μήνες ως στήλες'] = med(xs.steps);
  // «Σήμερα» from the analyses: the window, two views saved (until both cards are drawn), then both taken out again
  const today = { add: [], cards: [] };
  for (let r = 0; r < REPS; r++) {
    await timeTo('.sidenav .navbtn', 'Σήμερα', '.tvt');
    today.add.push(await timeTo('.tvt__top button', 'Πρόσθεσε προβολή', '.tvt__line input'));
    await clickMs('.tvt__line:nth-child(1) input'); await clickMs('.tvt__line:nth-child(2) input');
    today.cards.push(await timeTo('.ui-dialog button', 'Αποθήκευση', '.tvt__card + .tvt__card .tvt__t, .tvt__card + .tvt__card .chart__svg'));
    for (let i = 0; i < 2; i++) { await clickMs('.tvt__card .tvdots button'); await timeTo('.tvt__card [role^="menuitem"]', "Βγάλ", '.tvt'); }
  }
  R['Σήμερα › «+ Πρόσθεσε προβολή»'] = med(today.add); R['Σήμερα › δύο κάρτες από τις Αναλύσεις'] = med(today.cards);
}
// «Αναλύσεις» with no saved view: the empty page (last, it takes the views of this run away)
{
  const empty = [];
  await page.evaluate(() => window.__benchViews(false));
  for (let r = 0; r < REPS; r++) { await clickMs('nav:1'); empty.push(await page.evaluate(async () => {
    const b = [...document.querySelectorAll('.sidenav .navbtn')].find(e => e.textContent.includes('Αναλύσεις')); if (!b) return -1;
    const a = performance.now(); b.click();
    for (let i = 0; i < 400 && !document.querySelector('.tv__empty'); i++) await new Promise(r => setTimeout(r, 5));
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return document.querySelector('.tv__empty') ? performance.now() - a : -1;
  })); }
  R['Αναλύσεις › χωρίς καμία προβολή'] = med(empty);
}
R['σφάλματα σελίδας'] = errors.length;
const heap = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1);
R['μνήμη JS (MB)'] = heap;
await browser.close(); srv.httpServer.close();
if (process.env.JSON) console.log(JSON.stringify({ R, D }));
else { console.log('CPU x' + CPU + ', ' + N + ' άτομα, ' + DAYS + ' μέρες' + (FULL ? ', full' : '') + (UNIT ? ', μονάδα' : '')); for (const [k, v] of Object.entries(R)) console.log(k.padEnd(56), String(v).padStart(7), D[k] != null ? String(D[k]).padStart(7) + ' στοιχεία' : ''); if (errors.length) console.log(errors.slice(0, 5)); }

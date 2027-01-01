// End-to-end test of Phase 5 (six levels, relay of copies, sums of sums, the switch tree, unit duties over levels) in the BUILT app.
// Dev only, not in CI. Fake data only. The Office class, the fake data and the scenario table are shared with the other level
// scripts (bench/levels-kit.mjs).
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/levels-tree-e2e.mjs [--out <folder for screenshots>]
// The tree: M «1η Μεραρχία» (60) < T «1η Ταξιαρχία» (50) < U1 «501 Τάγμα», U2 «502 Τάγμα» (40) < K1 «1ος Λόχος» (under U1),
// K2 «2ος Λόχος» (under U2) (30) < under K1: D1 «1η Διμοιρία» (20) and F1 «Φυλάκιο Α» (10). Plus one lone company LN.
// Packages and answers go through FILES (the api calls `orgSend('file')`, `orgAnswer`, `orgTake('file')` with the stubbed dialogs),
// not a shared folder: the 5-minute poll would write answers by itself and the counts of rounds would not be exact.
// One ROUND = every office sends up and the office above takes it and answers, from the bottom to the top.
// Prints a table and writes `<out>/results.json` (with the measures). Exit code 1 when a scenario fails.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  FILES,
  OUT,
  Office,
  TMP,
  copyDb,
  declareVia,
  jsonOf,
  offices,
  ownDb,
  require,
  results,
  restart,
  retag,
  scenario,
  snap,
  wait,
} from './levels-kit.mjs';

const SPEC = {
  M: { dir: 'divM', name: '1η Μεραρχία', tier: 60, level: 'brigade', up: null, n: 10, pre: 'Ψ' },
  T: { dir: 'brigT', name: '1η Ταξιαρχία', tier: 50, level: 'brigade', up: 'M', n: 12, pre: 'Τ' },
  U1: { dir: 'unit1', name: '501 Τάγμα', tier: 40, level: 'unit', up: 'T', n: 14, pre: 'Υ' },
  U2: { dir: 'unit2', name: '502 Τάγμα', tier: 40, level: 'unit', up: 'T', n: 13, pre: 'Φ' },
  K1: { dir: 'comp1', name: '1ος Λόχος', tier: 30, level: 'company', up: 'U1', n: 15, pre: 'Κ' },
  K2: { dir: 'comp2', name: '2ος Λόχος', tier: 30, level: 'company', up: 'U2', n: 12, pre: 'Ξ' },
  D1: { dir: 'plat1', name: '1η Διμοιρία', tier: 20, level: 'company', up: 'K1', n: 10, pre: 'Δ' },
  F1: { dir: 'post1', name: 'Φυλάκιο Α', tier: 10, level: 'company', up: 'K1', n: 10, pre: 'Ε' },
};
const O = Object.fromEntries(Object.keys(SPEC).map((k) => [k, new Office(SPEC[k].dir)]));
const LN = new Office('lonely');
const { M, T, U1, U2, K1, K2, D1, F1 } = O;
const DEF_TIER = { company: 30, unit: 40, brigade: 50 }; // a tier that is the default of its level is not stored
const SUBTREE_T = ['U1', 'U2', 'K1', 'K2', 'D1', 'F1']; // every office under T
const measures = {};
const hopLog = [];
const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
const athens = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' });
const todayD = athens(Date.now());
const tomorrow = athens(Date.now() + 864e5);
const flat = (t) => t.replace(/\s+/g, ' ').trim();
const SLOT = 1_000_000;
const idOf = (o) => o.org().self.id;
const stateOf = async (o) => {
  const b = await api(o, 'boot');
  return b.state ?? b;
};
const run = (o, cmd) => api(o, 'run', cmd);
const sizeKb = (f) => Math.round((fs.statSync(f).size / 1024) * 10) / 10;
const shot = (o, n) => o.shot(n);
const sumRow = (rows) => ({
  total: rows.reduce((a, r) => a + r.total, 0),
  apo: rows.reduce((a, r) => a + r.apo, 0),
  kol: rows.reduce((a, r) => a + r.kol, 0),
  avail: rows.reduce((a, r) => a + r.avail, 0),
});
const rowText = (r) => [r.total, r.apo, r.kol, r.avail].join(',');

async function closeAll(o) {
  for (let i = 0; i < 5 && (await o.page.locator('[role=dialog]').count()); i++) {
    await o.page.keyboard.press('Escape');
    await wait(300);
    const x = o.page.locator('[role=dialog]').last().locator('[aria-label="Κλείσιμο"]');
    if (await x.count()) await x.click().catch(() => {});
    await wait(300);
    const no = o.page.getByRole('button', { name: /χωρίς αποθήκευση/i }).first();
    if (await no.count()) await no.click().catch(() => {});
  }
}
async function up(o) {
  await o.start();
  const nav0 = o.nav.bind(o);
  o.nav = async (label) => {
    await closeAll(o);
    await nav0(label);
  };
  await o.app.evaluate(({ app }) => {
    app.relaunch = () => {};
  });
  await o.page.evaluate((k) => {
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    if (v.theme === 'light' && v.density === 'normal') return;
    localStorage.setItem(k, JSON.stringify({ ...v, theme: 'light', density: 'normal' }));
  }, 'grafeio.prefs');
  await o.reload();
  return o;
}
const reload = (o) => o.reload();

// ---- the scope switch: read the menu and pick a row by its label ----
async function openMenu(o) {
  await o.clearToasts();
  await o.page.locator('.topbar__scope button, .topbar__scope [aria-haspopup]').first().click();
  await wait(300);
  const items = o.page.getByRole('menuitem');
  const n = await items.count();
  const rows = [];
  for (let i = 0; i < n; i++) rows.push((await items.nth(i).innerText()).split('\n').map((x) => x.trim()));
  return { items, rows };
}
async function scopeTo(o, label) {
  const { items, rows } = await openMenu(o);
  const i = rows.findIndex((r) => r[0] === label);
  if (i < 0) throw new Error('no menu row «' + label + '»: ' + rows.map((r) => r[0]).join(' | '));
  await items.nth(i).click();
  await wait(1800);
}
const home = (o) => o.home();

// ---- packages by file: one hop = send up, take, answer down, take the answer ----
function childIdIn(parent, child) {
  const name = child.org().self.name;
  return parent.org().children.find((c) => c.name === name)?.id;
}
async function hop(ch, pa, tag = '') {
  const d = path.join(FILES, ch.name + '-' + pa.name);
  fs.mkdirSync(path.join(d, 'ans'), { recursive: true });
  const rec = { from: ch.name, to: pa.name, tag };
  await ch.dlg(null, d);
  const s = await api(ch, 'orgSend', 'file');
  if (!s?.ok) return { ...rec, ok: false, error: 'send: ' + JSON.stringify(s).slice(0, 160) };
  const j = jsonOf(s.file);
  Object.assign(rec, {
    kb: sizeKb(s.file),
    kind: j.meta.kind ?? 'full',
    relay: (j.relay ?? []).map((i) => (i.meta.from?.name ?? '?') + ':' + (i.meta.kind ?? 'full')),
    tree: (j.meta.tree ?? []).length,
  });
  await pa.dlg(null, s.file);
  const t0 = Date.now();
  const t = await api(pa, 'orgTake', 'file');
  rec.takeMs = Date.now() - t0;
  rec.take = (t?.lines ?? []).map((l) => l.text).join(' / ');
  if (!t?.ok) return { ...rec, ok: false, error: 'take: ' + JSON.stringify(t).slice(0, 160) };
  const cid = childIdIn(pa, ch);
  await pa.dlg(null, path.join(d, 'ans'));
  const a = await api(pa, 'orgAnswer', cid, 'file');
  if (!a?.ok) return { ...rec, ok: false, error: 'answer: ' + JSON.stringify(a).slice(0, 160) };
  await ch.dlg(null, a.file);
  const t2 = await api(ch, 'orgTake', 'file');
  rec.ansMs = t2?.ok ? 1 : 0;
  rec.ansText = (t2?.lines ?? []).map((l) => l.text).join(' / ');
  rec.ok = !!t2?.ok;
  hopLog.push(rec);
  return rec;
}
const CHAIN = [
  [D1, K1],
  [F1, K1],
  [K1, U1],
  [K2, U2],
  [U1, T],
  [U2, T],
  [T, M],
];
async function round(tag) {
  const out = [];
  for (const [c, p] of CHAIN) out.push(await hop(c, p, tag));
  return out;
}
const belowIds = () => (M.org()?.below ?? []).map((b) => b.name);
const upFiles = (o) => {
  const dir = path.join(o.data, 'orgs');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).flatMap((id) => {
    const u = path.join(dir, id, 'up');
    return fs.existsSync(u) ? fs.readdirSync(u).map((f) => path.join(u, f)) : [];
  });
};
/** M's copy of an office equals the office's own database (the `key` of `snap`). */
async function copyEqual(key, from = M) {
  const own = await snap(ownDb(O[key]));
  const id = idOf(O[key]);
  if (!fs.existsSync(copyDb(from, id))) return { ok: false, why: key + ': no copy' };
  const c = await snap(copyDb(from, id));
  return { ok: own.key === c.key, why: `${key}: own p${own.people}/s${own.statuses} copy p${c.people}/s${c.statuses}` };
}
async function guardTomorrow(o) {
  await o.nav('Υπηρεσίες');
  await wait(1200);
  const day = o.page.locator('.datebar button', { hasText: /αύριο/i }).first();
  if (await day.count()) await day.click();
  await wait(1200);
}
const tileWord = (o) => o.page.locator('.ol__tile[aria-pressed=true] b').first().innerText();

const ExcelJS = require('exceljs');
async function cellsOf(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  return wb.worksheets.flatMap((ws) =>
    ws
      .getSheetValues()
      .map((r) =>
        Array.from(r ?? [], (v) => flat(String(v?.result ?? v?.richText?.map((x) => x.text).join('') ?? v ?? ''))),
      ),
  );
}

let F2; // made in scenario H
let ln0; // org.json of LN before its restart
try {
  // ---------------------------------------------------------------- set-up
  for (const [k, s] of Object.entries(SPEC)) {
    await O[k].seed(s.n, 1, s.pre, 1);
    await retag(O[k].data, String(Object.keys(SPEC).indexOf(k) + 1));
  }
  await LN.seed(8, 1, 'Λ', 1);
  await retag(LN.data, '9');
  for (const o of [...Object.values(O), LN]) await up(o);
  for (const [k, s] of Object.entries(SPEC)) {
    const r = await api(O[k], 'orgSet', { tier: s.tier, name: s.name });
    if (!r?.ok) throw new Error('orgSet ' + k + ': ' + JSON.stringify(r));
  }
  await api(LN, 'orgSet', { name: 'Λόχος μόνος' });
  for (const [k, s] of Object.entries(SPEC)) {
    if (!s.up) continue;
    const file = path.join(FILES, 'Πρόσκληση ' + s.name + '.gil');
    const p = O[s.up];
    await p.dlg(file);
    const inv = await api(p, 'orgInvite', s.name, s.level, s.tier);
    if (!inv?.ok) throw new Error('orgInvite ' + k + ': ' + JSON.stringify(inv).slice(0, 200));
    await O[k].dlg(null, file);
    const op = await api(O[k], 'orgOpenInvite');
    if (!op?.ok) throw new Error('orgOpenInvite ' + k + ': ' + JSON.stringify(op).slice(0, 200));
  }
  for (const o of Object.values(O)) await reload(o);

  // ---------------------------------------------------------------- A
  await scenario('A', 'every office shows its own level word', async (ok) => {
    const want = {
      M: /Μεραρχία/,
      T: /Ταξιαρχία/,
      U1: /Μονάδα/,
      U2: /Μονάδα/,
      K1: /Λόχος/,
      K2: /Λόχος/,
      D1: /Διμοιρία/,
      F1: /Φυλάκιο/,
    };
    for (const k of Object.keys(want)) {
      await O[k].levelCard();
      const w = await tileWord(O[k]);
      const org = O[k].org();
      ok(
        want[k].test(w) && (org.self.tier ?? DEF_TIER[SPEC[k].level]) === SPEC[k].tier,
        `${k} card tile «${w}», org tier ${org.self.tier ?? 'default ' + DEF_TIER[SPEC[k].level]} (want ${SPEC[k].tier}), parent ${org.parent?.name ?? '-'}`,
      );
    }
    ok(
      M.org().children.length === 1 && T.org().children.length === 2 && K1.org().children.length === 2,
      `children: M ${M.org().children.length}, T ${T.org().children.length}, K1 ${K1.org().children.length}`,
    );
    await T.nav('Σήμερα');
    await wait(800);
    const t = flat(await T.text());
    ok(
      /Στείλε στ(η|ην) (Μεραρχία|Μονάδα)/.test(t) || /Μεραρχία/.test(t),
      'T «Σήμερα» names the office above: ' + (t.match(/Στείλε στ\S+ \S+/)?.[0] ?? '(no button text)'),
    );
  });

  // ---------------------------------------------------------------- B
  await scenario(
    'B',
    'relay up: M holds a copy of every office under T, each equal to its own database',
    async (ok) => {
      const t0 = Date.now();
      let rounds = 0;
      let done = false;
      for (; rounds < 6 && !done; ) {
        rounds++;
        const r = await round('B' + rounds);
        const bad = r.filter((x) => !x.ok);
        ok(
          bad.length === 0,
          `round ${rounds}: ${r.length} hops` +
            (bad.length ? ' FAILED: ' + bad.map((b) => b.from + '→' + b.to + ' ' + b.error).join('; ') : ''),
        );
        const have = belowIds();
        done =
          SUBTREE_T.every((k) => have.includes(SPEC[k].name)) &&
          SUBTREE_T.every((k) => fs.existsSync(copyDb(M, idOf(O[k]))));
        measures['round' + rounds + 'Ms'] = Date.now() - t0;
      }
      measures.roundsToFullTree = rounds;
      ok(done, `M below after ${rounds} rounds: ${belowIds().join(', ')}`);
      ok(fs.existsSync(copyDb(M, idOf(T))), 'M has a copy of T (its child)');
      for (const k of ['T', ...SUBTREE_T]) {
        const e = await copyEqual(k);
        ok(e.ok, 'M copy = own: ' + e.why);
      }
      const rl = hopLog
        .filter((h) => h.tag.startsWith('B'))
        .map((h) => `${h.tag} ${h.from}→${h.to} ${h.kind} ${h.kb}KB relay[${h.relay.join(',')}] take ${h.takeMs}ms`);
      ok(true, 'hops: ' + rl.join(' ; '));
      const bm = M.org().below.map(
        (b) => b.name + '(up ' + (M.org().below.find((x) => x.id === b.up)?.name ?? T.org().self.name) + ')',
      );
      ok(true, 'M below: ' + bm.join(', '));
    },
  );

  // ---------------------------------------------------------------- C
  await scenario(
    'C',
    'a change at the bottom: D1 declares a leave, one round up, M copy equal, relay queues empty',
    async (ok) => {
      const before = await snap(ownDb(D1));
      const last = before.lasts[4];
      await declareVia(D1, last);
      const own = await snap(ownDb(D1));
      ok(own.statuses === before.statuses + 1, `D1 statuses ${before.statuses} → ${own.statuses}`);
      let rounds = 0;
      let eq = { ok: false, why: '' };
      for (; rounds < 4 && !eq.ok; ) {
        rounds++;
        await round('C' + rounds);
        eq = await copyEqual('D1');
      }
      measures.roundsForChange = rounds;
      ok(eq.ok, `M copy of D1 = own after ${rounds} round(s): ${eq.why}`);
      const c1 = hopLog.filter((h) => h.tag === 'C1');
      ok(
        true,
        'round 1 packages: ' +
          c1.map((h) => `${h.from}→${h.to} ${h.kind} ${h.kb}KB relay[${h.relay.join(',')}]`).join(' ; '),
      );
      // answers down empty the relay queues; one more round when something stays
      let left = [K1, U1, T].flatMap(upFiles);
      let extra = 0;
      while (left.length && extra < 3) {
        extra++;
        await round('C-q' + extra);
        left = [K1, U1, T].flatMap(upFiles);
      }
      ok(
        left.length === 0,
        `relay queues of K1/U1/T: ${left.length} files left after ${rounds} + ${extra} extra round(s)`,
      );
      measures.queueLeftAfterRounds = rounds + extra;
    },
  );

  // ---------------------------------------------------------------- D
  await scenario('D', 'a gap: one relay file of D1 deleted at K1 before it travels', async (ok) => {
    const before = await snap(ownDb(D1));
    await declareVia(D1, before.lasts[6]);
    const h = await hop(D1, K1, 'D-pre');
    ok(h.ok, `D1→K1 hop ${h.kind} ${h.kb}KB`);
    const files = upFiles(K1);
    ok(
      files.length > 0,
      'K1 queue holds ' + files.length + ' file(s) for U1: ' + files.map((f) => path.basename(f)).join(', '),
    );
    for (const f of files) fs.rmSync(f);
    const hk = await hop(K1, U1, 'D-gap');
    ok(hk.ok, `K1→U1 ${hk.kind} ${hk.kb}KB relay[${hk.relay.join(',')}]`);
    measures.gapPackageKb = hk.kb;
    ok(
      hk.relay.some((r) => /1η Διμοιρία:full/.test(r)),
      'the package carries a FULL item of D1 (copy): ' + hk.relay.join(', '),
    );
    let eq = { ok: false, why: '' };
    let rounds = 0;
    for (; rounds < 4 && !eq.ok; ) {
      rounds++;
      await round('D' + rounds);
      eq = await copyEqual('D1');
    }
    ok(eq.ok, `M copy of D1 = own after ${rounds} more round(s): ${eq.why}`);
    measures.gapRounds = rounds;
    const f1 = await copyEqual('F1');
    ok(f1.ok, 'F1 copy still equal: ' + f1.why);
  });

  // ---------------------------------------------------------------- E
  await scenario('E', 'sums of sums: M «Όλη η Μεραρχία», ▸ rows, totals, «Συγκεντρωτική δύναμη» Excel', async (ok) => {
    for (let i = 0; i < 2; i++) await round('E' + i); // fresh copies
    const rows = {};
    for (const k of ['T', ...SUBTREE_T]) rows[k] = (await snap(ownDb(O[k]))).row;
    const ownM = (await snap(ownDb(M))).row;
    const expT = rowText(sumRow(['T', ...SUBTREE_T].map((k) => rows[k])));
    // the own office of M is one more line, first, and in «Σύνολο» (higher-office totals)
    const expAll = rowText(sumRow(['M', 'T', ...SUBTREE_T].map((k) => (k === 'M' ? ownM : rows[k]))));
    await reload(M);
    await scopeTo(M, 'Όλη η Μεραρχία');
    await M.nav('Σήμερα');
    await wait(2500);
    const read = async () => {
      const heads = await M.page.$$eval('.officetable__table thead th', (e) => e.map((x) => x.textContent.trim()));
      const rs = await M.page.$$eval('.officetable__table tr', (r) =>
        r.map((x) => [...x.children].map((c) => c.textContent.trim())),
      );
      return { heads, rs };
    };
    const cols = (heads) =>
      ['Δύναμη', 'Απόντες', 'Κωλυόμενοι', 'Διαθέσιμοι'].map((h) => heads.findIndex((x) => x.startsWith(h)));
    let { heads, rs } = await read();
    const pick = (name) => rs.find((r) => r[0].includes(name));
    const val = (r) =>
      cols(heads)
        .map((i) => r?.[i])
        .join(',');
    const tr = pick('1η Ταξιαρχία');
    ok(!!tr, 'M table has the T row: ' + (tr ? tr.slice(0, 5).join(' | ') : rs.map((r) => r[0]).join(' / ')));
    ok(val(tr) === expT, `T row ${val(tr)} = sum of T + 6 offices under it ${expT}`);
    ok(!pick('501 Τάγμα'), 'the sub offices are closed at start');
    await M.page.getByRole('button', { name: /Τα γραφεία κάτω από: 1η Ταξιαρχία/ }).click();
    await wait(600);
    ({ heads, rs } = await read());
    const u1 = pick('501 Τάγμα'),
      u2 = pick('502 Τάγμα');
    ok(!!u1 && !!u2, '▸ opens the rows below: ' + [u1, u2].map((r) => r?.[0]).join(', '));
    const expU1 = rowText(sumRow(['U1', 'K1', 'D1', 'F1'].map((k) => rows[k])));
    ok(val(u1) === expU1, `U1 row ${val(u1)} = U1+K1+D1+F1 ${expU1}`);
    const tot = rs.find((r) => r[0] === 'Σύνολο');
    ok(val(tot) === expAll, `Σύνολο row ${val(tot)} = own M + the tree ${expAll}`);
    const mine = pick('(εδώ)');
    ok(val(mine) === rowText(sumRow([ownM])), `own row of M ${val(mine)} = ${rowText(sumRow([ownM]))}`);
    await shot(M, 'E1-M-today-all-open');
    // the offices further down are named apart from the direct ones: the switch counts them on the row «… · όλο»
    // (the standing banner that said it is gone since the higher-office totals)
    const menu = (await openMenu(M)).rows;
    const whole = menu.find((r) => r[0] === '1η Ταξιαρχία · όλο') ?? [];
    ok(whole.some((x) => x.startsWith('6 γραφεία')), 'switch row of the offices further down: ' + (whole.join(' | ') || '(none)'));
    await M.page.keyboard.press('Escape');
    await wait(300);
    const x = await api(M, 'exportUnitSum', todayD);
    ok(
      x?.ok,
      'exportUnitSum written' +
        (x?.ok ? ' (' + x.warnings.length + ' warnings)' : ': ' + JSON.stringify(x).slice(0, 150)),
    );
    if (x?.ok) {
      const cells = await cellsOf(x.file);
      const r = cells.find((c) => c.some((v) => /ΤΑΞΙΑΡΧΙΑ/i.test(v)) && c.filter((v) => /^\d+$/.test(v)).length >= 4);
      const nums = (r ?? []).filter((v) => /^\d+$/.test(v)).join(',');
      ok(!!r && nums.includes(expT), `Excel T row numbers «${nums}» start with ${expT}`);
      const tt = cells.find((c) => c.some((v) => /^ΣΥΝΟΛΟ/.test(v)));
      ok(
        !!tt &&
          tt
            .filter((v) => /^\d+$/.test(v))
            .join(',')
            .startsWith(expAll),
        'Excel ΣΥΝΟΛΟ row ' + (tt ?? []).filter(Boolean).join(' '),
      );
    }
    await home(M);
  });

  // ---------------------------------------------------------------- F
  await scenario(
    'F',
    'the switch tree at M and at T; below offices are read only, the direct child sends orders',
    async (ok) => {
      await home(M);
      const { rows } = await openMenu(M);
      const labels = rows.map((r) => r[0]);
      ok(labels[0] === 'Όλη η Μεραρχία', 'row 1 «' + labels[0] + '»');
      ok(
        labels.includes('1η Ταξιαρχία') && labels.includes('1η Ταξιαρχία · όλο'),
        'rows T and «T · όλο»: ' + labels.slice(0, 4).join(' | '),
      );
      const want = [
        '└ 501 Τάγμα',
        '└ 502 Τάγμα',
        '└ └ 1ος Λόχος',
        '└ └ 2ος Λόχος',
        '└ └ └ 1η Διμοιρία',
        '└ └ └ Φυλάκιο Α',
      ];
      ok(
        want.every((w) => labels.includes(w)),
        'indented rows: ' + labels.slice(4).join(' | '),
      );
      ok(
        rows[3]?.[1] === '6 γραφεία' || /6 γραφεία/.test(rows[3]?.join(' ') ?? ''),
        '«T · όλο» says ' + (rows.find((r) => r[0] === '1η Ταξιαρχία · όλο') ?? []).join(' '),
      );
      await shot(M, 'F1-M-switch-menu');
      await M.page.keyboard.press('Escape');
      await wait(300);
      // T · όλο at M: the people of T + the six offices
      await scopeTo(M, '1η Ταξιαρχία · όλο');
      const mg = await api(M, 'orgMerged', T.org() && idOf(T));
      const want2 = ['T', ...SUBTREE_T].reduce((a, k) => a + SPEC[k].n, 0);
      ok(
        mg?.ok && mg.state.people.length === want2,
        'M «T · όλο» people ' + (mg?.state?.people?.length ?? '-') + ' (want ' + want2 + ')',
      );
      await M.nav('Στρατιώτες');
      await wait(1500);
      const bodyM = flat(await M.text());
      ok(!/Περισσότερα από/.test(bodyM), 'M «T · όλο» people screen opens: ' + bodyM.slice(0, 80));
      // D1 view: read only
      await scopeTo(M, '└ └ └ 1η Διμοιρία');
      await M.nav('Στρατιώτες');
      await wait(1200);
      ok(
        (await M.page.getByRole('button', { name: /^\+ .*τρατιώτης/ }).count()) === 0,
        'D1 view at M: no «+ Νέος στρατιώτης»',
      );
      await shot(M, 'F2-M-D1-view');
      ok((await M.text('.topbar')).includes('1η Διμοιρία'), 'the switch shows D1');
      await scopeTo(M, '1η Ταξιαρχία');
      await M.nav('Στρατιώτες');
      await wait(1200);
      ok(
        (await M.page.getByRole('button', { name: /^\+ .*τρατιώτης/ }).count()) > 0,
        'T view at M (direct child): «+ Νέος στρατιώτης» is there',
      );
      await home(M);
      // at T: U1 · όλο = U1 + K1 + D1 + F1
      await reload(T);
      await scopeTo(T, '501 Τάγμα · όλο');
      const u1id = idOf(U1);
      const mg2 = await api(T, 'orgMerged', u1id);
      const wantU = ['U1', 'K1', 'D1', 'F1'].reduce((a, k) => a + SPEC[k].n, 0);
      ok(
        mg2?.ok && mg2.state.people.length === wantU,
        'T «U1 · όλο» people ' + (mg2?.state?.people?.length ?? '-') + ' (want ' + wantU + ')',
      );
      await T.nav('Στρατιώτες');
      await wait(1500);
      const lastsOf = async (k) => (await snap(ownDb(O[k]))).lasts;
      const txt = (await T.text()).toLocaleUpperCase('el-GR');
      const seen = {};
      for (const k of ['U1', 'K1', 'D1', 'F1', 'U2'])
        seen[k] = (await lastsOf(k)).filter((l) => txt.includes(l.toLocaleUpperCase('el-GR'))).length;
      ok(
        seen.U1 + seen.K1 + seen.D1 + seen.F1 > 0 && seen.U2 === 0,
        'people on screen: ' + JSON.stringify(seen) + ' (U2 must be 0)',
      );
      await shot(T, 'F3-T-U1-all-view');
      await home(T);
      await T.nav('Σήμερα');
      ok(true, 'no errors so far at M: ' + M.errors.length + ', T: ' + T.errors.length);
    },
  );

  // ---------------------------------------------------------------- I
  await scenario('I', 'orders go one step: T has no order button on D1, an order T→U1 works', async (ok) => {
    await reload(T);
    const n0 = ((await stateOf(T)).ordersOut ?? []).length;
    await scopeTo(T, '└ └ 1η Διμοιρία');
    await T.nav('Στρατιώτες');
    await wait(1200);
    ok(
      (await T.page.getByRole('button', { name: /^\+ .*τρατιώτης/ }).count()) === 0,
      'T at D1: no «+ Νέος στρατιώτης»',
    );
    ok(
      (await T.page.getByRole('button', { name: /^Δήλωσε κατάσταση/ }).count()) === 0,
      'T at D1: no «Δήλωσε κατάσταση»',
    );
    await T.nav('Καταστάσεις');
    await wait(800);
    ok(
      (await T.page.getByRole('button', { name: /^Νέα (άδεια|ποινή)|^Νέο ιατρικό/ }).count()) === 0,
      'T at D1: no «Νέο ιατρικό / Νέα ποινή / Νέα άδεια»',
    );
    await home(T);
    await scopeTo(T, '501 Τάγμα');
    await T.nav('Στρατιώτες');
    await wait(1200);
    const b = T.page.getByRole('button', { name: /^\+ .*τρατιώτης/ }).first();
    ok((await b.count()) > 0, 'T at U1: «+ Νέος στρατιώτης» is there');
    await b.click();
    await T.page.fill('#np-last', 'ΕΝΤΟΛΗ');
    await T.page.fill('#np-first', 'ΑΝΤΩΝΗΣ');
    await T.page.getByRole('button', { name: 'Προσθήκη', exact: true }).first().click();
    await wait(900);
    const send = T.page.getByRole('button', { name: 'Στείλε εντολή' });
    ok((await send.count()) > 0, 'the order dialog opens');
    await send.click();
    await wait(2500);
    await home(T);
    await wait(1500);
    const n1 = ((await stateOf(T)).ordersOut ?? []).length;
    ok(n1 === n0 + 1, `T ordersOut ${n0} → ${n1}`);
  });

  // ---------------------------------------------------------------- G
  let manPid = 0;
  let seatKey = '';
  await scenario(
    'G',
    'unit duties over levels: T seat for a D1 man goes down T→U1→K1→D1, no double count',
    async (ok) => {
      await reload(T);
      const pools = (await api(T, 'orgPool')).pools;
      ok(
        pools.length === 6,
        'T orgPool lists ' + pools.length + ' offices: ' + pools.map((p) => p.name + '#' + p.index).join(', '),
      );
      const d1 = pools.find((p) => p.name === '1η Διμοιρία');
      ok(!!d1 && d1.index >= 100 && !!d1.via, `D1 pool: slot ${d1?.index}, via «${d1?.via}»`);
      manPid = d1.people[0].id;
      const manLast = d1.people[0].last;
      const f = await run(T, { t: 'autofill', date: tomorrow });
      ok(f?.ok, 'T fill ' + tomorrow + ': ' + (f?.ok ? 'ok' : JSON.stringify(f).slice(0, 120)));
      let st = await stateOf(T);
      const keys = Object.keys(st.guards?.[tomorrow] ?? {}).filter((k) => !/^(ly|dy)/.test(k));
      await run(T, { t: 'clearDay', date: tomorrow });
      let done = false;
      for (const k of keys) {
        const a = await run(T, { t: 'assign', date: tomorrow, k, pid: manPid });
        if (a?.ok) {
          seatKey = k;
          done = true;
          break;
        }
      }
      st = await stateOf(T);
      ok(
        done && st.guards[tomorrow][seatKey] === manPid,
        `T assigned ${manLast} (${manPid}) to seat ${seatKey} of ${tomorrow}`,
      );
      // T's own screen: the chip and the picker name the office with the office right above it («1η Διμοιρία (1ος Λόχος)»)
      await reload(T);
      await guardTomorrow(T);
      const tg = flat(await T.text());
      ok(
        /1η Διμοιρία \(1ος Λόχος\)/.test(tg),
        'T «Θέσεις» seat chip: ' + (tg.match(/[^.]{0,30}1η Διμοιρία \([^)]+\)[^.]{0,20}/)?.[0] ?? '(not found)'),
      );
      await shot(T, 'G1-T-seat-chip');
      const rowBtn = T.page
        .locator('li, tr, .postrow')
        .filter({ hasText: manLast })
        .getByRole('button', { name: /^Άλλαξε/ })
        .first();
      const pickBtn = (await rowBtn.count())
        ? rowBtn
        : T.page.getByRole('button', { name: /^(Βάλε άτομο|Άλλαξε)/ }).first();
      if (await pickBtn.count()) {
        await pickBtn.click();
        await T.page.locator('[role=dialog] input').first().fill(manLast);
        await wait(1200);
        const pt = flat(
          await T.page
            .locator('[role=dialog]')
            .last()
            .innerText()
            .catch(() => ''),
        );
        ok(
          /1η Διμοιρία \(1ος Λόχος\)/.test(pt),
          'T seat picker: ' + (pt.match(/1η Διμοιρία \([^)]+\)/)?.[0] ?? '(not found, ' + pt.length + ' chars)'),
        );
        await shot(T, 'G2-T-picker');
        await T.page.keyboard.press('Escape');
      } else ok(false, 'no seat button to open the picker');
      // answers down T→U1→K1→D1 (each hop: the parent writes the answer, the child takes it)
      const down = async (pa, ch) => {
        const d = path.join(FILES, 'down-' + pa.name + '-' + ch.name);
        fs.mkdirSync(d, { recursive: true });
        await pa.dlg(null, d);
        const a = await api(pa, 'orgAnswer', childIdIn(pa, ch), 'file');
        if (!a?.ok) return { ok: false, text: JSON.stringify(a).slice(0, 120) };
        await ch.dlg(null, a.file);
        const t = await api(ch, 'orgTake', 'file');
        return { ok: !!t?.ok, text: (t?.lines ?? []).map((l) => l.text).join(' / ') };
      };
      for (const [pa, ch] of [
        [T, U1],
        [U1, K1],
        [K1, D1],
      ]) {
        const r = await down(pa, ch);
        ok(r.ok, `answer ${pa.name} → ${ch.name}: ${r.text.slice(0, 110)}`);
      }
      const sU = await stateOf(U1),
        sK = await stateOf(K1),
        sD = await stateOf(D1);
      const xs = (s) => (s.dutyLog?.[tomorrow] ?? []).filter((e) => e.x || e.u);
      ok(xs(sU).length === 0, 'U1 dutyLog entries of ' + tomorrow + ' from above: ' + xs(sU).length);
      ok(xs(sK).length === 0, 'K1 dutyLog entries of ' + tomorrow + ' from above: ' + xs(sK).length);
      const ed = (o, child) =>
        o.org().children.find((c) => c.name === child.org().self.name)?.extDown?.rows?.length ?? 0;
      ok(
        ed(U1, K1) >= 1 && ed(K1, D1) >= 0,
        `extDown rows: U1→K1 ${ed(U1, K1)}, K1→D1 ${ed(K1, D1)} (U1 keeps it for K1; K1 passes it on)`,
      );
      const own = manPid % SLOT;
      const e = xs(sD).find((x) => x.pid === own);
      ok(
        !!e && e.x === idOf(K1) && e.u === idOf(T),
        `D1 dutyLog has it: x=${e?.x === idOf(K1) ? 'K1' : e?.x}, u=${e?.u === idOf(T) ? 'T' : e?.u}`,
      );
      await reload(D1);
      await guardTomorrow(D1);
      const dt = flat(await D1.text());
      ok(
        /Από γραφεία πάνω από εσένα · 1/.test(dt) && dt.includes('1η Ταξιαρχία'),
        'D1 «Θέσεις» card: ' + (dt.match(/Από [^·]{0,30}· \d+/)?.[0] ?? '(card missing)'),
      );
      await shot(D1, 'G3-D1-theseis-card');
      await D1.nav('Σήμερα');
      await wait(1500);
      await shot(D1, 'G4-D1-today');
      // D1's next package travels up; T's pool of D1 must hold no duty for the man (the seat is T's own)
      await declareVia(D1, (await snap(ownDb(D1))).lasts[7]);
      for (let i = 0; i < 2; i++) await round('G' + i);
      const mir = await api(T, 'orgMirror', idOf(D1));
      const inCopy = (mir?.state?.dutyLog?.[tomorrow] ?? []).filter((x) => x.pid === own && x.u === idOf(T));
      ok(inCopy.length === 1, "T's copy of D1 holds the entry (u = T): " + inCopy.length);
      await wait(1500);
      const p2 = (await api(T, 'orgPool')).pools.find((p) => p.name === '1η Διμοιρία');
      const dup = (p2?.duties?.[tomorrow] ?? []).filter((x) => x.pid === manPid);
      ok(dup.length === 0, `T orgPool of D1: ${dup.length} duties for the man on ${tomorrow} (no double count)`);
      st = await stateOf(T);
      ok(st.guards[tomorrow][seatKey] === manPid, 'T seat still holds the same man');
    },
  );

  // ---------------------------------------------------------------- H
  await scenario(
    'H',
    'slots: stable numbers for the offices below T, also after a new office joins the tree',
    async (ok) => {
      const s0 = { ...(T.org().slots ?? {}) };
      const names = Object.fromEntries([...SUBTREE_T].map((k) => [idOf(O[k]), k]));
      const belowK = ['K1', 'K2', 'D1', 'F1'];
      ok(
        belowK.every((k) => (s0[idOf(O[k])] ?? 0) >= 100) && new Set(Object.values(s0)).size === Object.keys(s0).length,
        'T slots: ' +
          Object.entries(s0)
            .map(([id, n]) => (names[id] ?? id) + '=' + n)
            .join(', '),
      );
      // a new office F2 «Φυλάκιο Β» under K2
      F2 = new Office('post2');
      await F2.seed(8, 1, 'Ζ', 1);
      await retag(F2.data, '10');
      await up(F2);
      await api(F2, 'orgSet', { tier: 10, name: 'Φυλάκιο Β' });
      const file = path.join(FILES, 'Πρόσκληση Φυλάκιο Β.gil');
      await K2.dlg(file);
      const inv = await api(K2, 'orgInvite', 'Φυλάκιο Β', 'company', 10);
      await F2.dlg(null, file);
      const op = await api(F2, 'orgOpenInvite');
      ok(
        inv?.ok && op?.ok,
        'invitation K2 → F2: ' + (inv?.ok && op?.ok ? 'ok' : JSON.stringify([inv, op]).slice(0, 160)),
      );
      CHAIN.unshift([F2, K2]);
      let rounds = 0;
      for (; rounds < 5 && !T.org().below?.some((b) => b.name === 'Φυλάκιο Β'); ) {
        rounds++;
        await round('H' + rounds);
      }
      measures.roundsForNewOffice = rounds;
      ok(
        T.org().below?.some((b) => b.name === 'Φυλάκιο Β'),
        `T below has F2 after ${rounds} round(s)`,
      );
      const s1 = T.org().slots ?? {};
      ok(
        Object.entries(s0).every(([id, n]) => s1[id] === n),
        'the old numbers did not change',
      );
      const f2slot = s1[idOf(F2)];
      ok(typeof f2slot === 'number' && !Object.values(s0).includes(f2slot), 'F2 got a new number: ' + f2slot);
      const st = await stateOf(T);
      ok(st.guards[tomorrow][seatKey] === manPid, 'T stored seat is still ' + manPid);
      let pools = (await api(T, 'orgPool')).pools;
      let extra = 0;
      for (; extra < 3 && !fs.existsSync(copyDb(T, idOf(F2))); ) {
        extra++;
        await round('H-copy' + extra);
      }
      measures.roundsForNewOfficeCopy = rounds + extra;
      for (let i = 0; i < 20 && pools.length < 7; i++) {
        await wait(1000);
        pools = (await api(T, 'orgPool')).pools;
      }
      const d1 = pools.find((p) => p.name === '1η Διμοιρία');
      ok(
        d1?.people.some((p) => p.id === manPid),
        `the pool of D1 (slot ${d1?.index}) still names the man ${d1?.people.find((p) => p.id === manPid)?.last}`,
      );
      ok(
        pools.length === 7,
        'T pool has ' + pools.length + ' offices (copy of F2 at T after ' + (rounds + extra) + ' rounds)',
      );
      const e = await copyEqual('D1');
      ok(e.ok, 'M copy of D1 equal: ' + e.why);
    },
  );

  // ---------------------------------------------------------------- J
  await scenario(
    'J',
    'LN, a company alone: org.json byte-identical after a restart, no relay, no slots, no extDown',
    async (ok) => {
      const f = path.join(LN.data, 'org.json');
      const h = () => (fs.existsSync(f) ? crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') : 'none');
      ln0 = h();
      await LN.stop();
      await up(LN);
      await wait(2500);
      const h1 = h();
      ok(h1 === ln0, `org.json before/after restart: ${ln0.slice(0, 10)} / ${h1.slice(0, 10)}`);
      const org = LN.org() ?? {};
      ok(
        !org.below && !org.slots && !org.relay && !org.relayOn && !(org.children ?? []).length && !org.parent,
        'no below / slots / relay / children / parent: keys ' + Object.keys(org).join(','),
      );
      ok(!fs.existsSync(path.join(LN.data, 'orgs')), 'no data/orgs folder');
      ok(!(org.children ?? []).some((c) => c.extDown), 'no extDown');
      await LN.levelCard();
      ok(/Λόχος/.test(await tileWord(LN)), 'level card says ' + (await tileWord(LN)));
      for (const s of ['Σήμερα', 'Στρατιώτες', 'Στελέχη', 'Υπηρεσίες', 'Εξοδούχοι']) {
        await LN.nav(s);
        await wait(700);
      }
      const t = flat(await LN.text());
      ok(t.length > 20, 'screens open; last text ' + t.slice(0, 50));
      ok(h() === ln0, 'org.json still the same after the screens');
    },
  );

  // ---------------------------------------------------------------- K
  await scenario('K', 'measures: package sizes with and without relay items, M take time, heap of M', async (ok) => {
    const k1 = hopLog.filter((h) => h.from === 'comp1' && h.to === 'unit1');
    const withRelay = k1.filter((h) => h.relay.length);
    const without = k1.filter((h) => !h.relay.length);
    const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y.kb, 0) / a.length) * 10) / 10 : null);
    measures.k1ToU1Hops = k1.map((h) => `${h.tag} ${h.kind} ${h.kb}KB relay[${h.relay.join(',')}]`);
    measures.k1ToU1KbWithRelay = avg(withRelay);
    measures.k1ToU1KbWithoutRelay = avg(without);
    ok(
      k1.length > 0,
      `K1→U1: ${without.length} package(s) without relay (avg ${avg(without)} KB), ${withRelay.length} with relay (avg ${avg(withRelay)} KB; max ${Math.max(0, ...withRelay.map((h) => h.kb))} KB)`,
    );
    const tm = hopLog.filter((h) => h.from === 'brigT' && h.to === 'divM');
    measures.mTakeMs = tm.map((h) => `${h.tag} ${h.takeMs}ms ${h.kb}KB`);
    const big = tm.reduce((a, h) => (h.takeMs > a.takeMs ? h : a), tm[0]);
    ok(
      !!big,
      `M take of T packages: max ${big?.takeMs} ms (${big?.tag}, ${big?.kb} KB, relay ${big?.relay.length} items); all ${tm.map((h) => h.takeMs).join(',')} ms`,
    );
    const mem = await M.app.evaluate(() => {
      const m = process.memoryUsage();
      return { heapMB: Math.round(m.heapUsed / 1048576), rssMB: Math.round(m.rss / 1048576) };
    });
    measures.mHeap = mem;
    ok(true, `M main process heap ${mem.heapMB} MB, rss ${mem.rssMB} MB`);
    const sizes = fs
      .readdirSync(path.join(M.data, 'orgs'))
      .map((id) => Math.round(fs.statSync(path.join(M.data, 'orgs', id, 'ilh.db')).size / 1024));
    ok(true, `M copies: ${sizes.length} files, ${sizes.reduce((a, b) => a + b, 0)} KB`);
  });

  // ---------------------------------------------------------------- Z
  await scenario('Z', 'no page errors in any office', async (ok) => {
    for (const o of [...Object.values(O), F2, LN].filter(Boolean)) {
      const e = o.errors.filter((x) => !/Failed to load resource|DevTools/.test(x));
      ok(e.length === 0, `${o.name}: ${e.length} error(s)${e.length ? ': ' + e[0].slice(0, 160) : ''}`);
    }
  });
} catch (e) {
  console.error('script failed:', e);
  results.push({ id: 'X', title: 'script', pass: false, notes: ['FAIL ' + String(e.stack || e).slice(0, 600)] });
  for (const o of offices) await o.shot('fail-script-' + o.name).catch(() => {});
}

for (const o of offices) await o.stop();
fs.writeFileSync(
  path.join(OUT, 'results.json'),
  JSON.stringify({ results, measures, hops: hopLog, ms: Date.now() }, null, 1),
);
console.log('\nMeasures:', JSON.stringify(measures, null, 1));
console.log('\n' + results.map((r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.title}`).join('\n'));
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(results.every((r) => r.pass) ? 0 : 1);

// End-to-end test of Phase 4 (the unit's duties with soldiers of the companies below) in the BUILT Electron app.
// Dev only, not in CI. One unit «4η Μονάδα» U (main desk; later ONE desk «Υπηρεσίες» UD that owns the area `duty`), two companies
// (K1 «1ος Λόχος», K2 «2ος Λόχος») under it and one lone company LN. Fake data only. The Office class, the fake data and the
// scenario table are shared with bench/levels-e2e.mjs and bench/levels-desks-e2e.mjs (bench/levels-kit.mjs).
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/levels-unit-duty-e2e.mjs [--out <folder for screenshots>]
// Packages and answers go through FILES (the buttons «Σε αρχείο…» / «Φέρε από αρχείο…»), not a shared folder: the 5-minute poll
// of a shared folder would write answers by itself and the «before / after» checks of the scenarios would not be exact.
// The desk UD is made in scenario J (after the others): a desk that owns `duty` stops the main desk from filling seats.
// Prints a table and writes `<out>/results.json` (with the measures). Exit code 1 when a scenario fails.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import {
  FILES,
  OUT,
  Office,
  TMP,
  answerFile,
  gilasIn,
  jsonOf,
  offices,
  ownDb,
  require,
  results,
  retag,
  scenario,
  sendUp,
  snap,
  takeFile,
  until,
  wait,
} from './levels-kit.mjs';

const UM = new Office('unitM'),
  UD = new Office('deskD'),
  K1 = new Office('company1'),
  K2 = new Office('company2'),
  LN = new Office('lonely');
const measures = {};
const T0 = Date.now();
const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
const athens = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' });
const tomorrow = athens(Date.now() + 864e5);
const flat = (t) => t.replace(/\s+/g, ' ').trim();
const upper = (t) => String(t).toLocaleUpperCase('el-GR');
const kn = { K1: '1ος Λόχος', K2: '2ος Λόχος' };
const SLOT = 1_000_000; // `remapPid`: the soldier of child number i (from 0) has the id (i + 1) * SLOT + his own id
const slotOf = (pid) => (pid >= SLOT ? Math.floor(pid / SLOT) - 1 : null);
const shot = (o, n) => o.shot(n);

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
    if (v.theme === 'light' && v.density === 'normal') return false;
    localStorage.setItem(k, JSON.stringify({ ...v, theme: 'light', density: 'normal' }));
    return true;
  }, 'grafeio.prefs');
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
  return o;
}
const reload = async (o) => {
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
};
/** The live state of an office as main holds it (no pool laid over it). */
const stateOf = async (o) => {
  const b = await api(o, 'boot');
  return b.state ?? b;
};
const run = (o, cmd) => api(o, 'run', cmd);
const inviteOf = (name) => path.join(FILES, 'Πρόσκληση ' + name + '.gil');

// ---- Excel files: the text of every cell, and a hash of the parts that hold data (no document times) ----
const ExcelJS = require('exceljs');
const JSZip = require('jszip');
async function cellsOf(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  return wb.worksheets.map((ws) => ({
    name: ws.name,
    rows: ws
      .getSheetValues()
      .map((r) =>
        Array.from(r ?? [], (c) => c).map((v) =>
          flat(String(v?.result ?? v?.richText?.map((x) => x.text).join('') ?? v ?? '')),
        ),
      ),
  }));
}
async function partsHash(file) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const names = Object.keys(zip.files)
    .filter((n) => /^xl\/(worksheets\/|sharedStrings|styles)/.test(n) && !zip.files[n].dir)
    .sort();
  const h = crypto.createHash('sha1');
  for (const n of names) h.update(n).update(await zip.files[n].async('nodebuffer'));
  return h.digest('hex').slice(0, 12) + ' (' + names.length + ' parts)';
}
/** Export a paper to a copy with a given name (the next export of the day writes over the file). */
async function made(o, kind, date, tag) {
  const r = await api(o, 'exportFile', kind, date, { ack: true });
  if (!r?.ok) return { ok: false, error: r?.error, warnings: [] };
  const copy = path.join(TMP, `${o.name}-${kind}-${tag}.xlsx`);
  fs.copyFileSync(r.file, copy);
  return { ok: true, file: copy, warnings: r.warnings ?? [] };
}
const textOf = (sheets) => sheets.flatMap((s) => s.rows.flat()).join(' | ');

/** Guard screen of an office on tomorrow. */
async function guardTomorrow(o) {
  await o.nav('Υπηρεσίες');
  await wait(1200);
  const day = o.page.locator('.datebar button', { hasText: /αύριο/i }).first();
  if (await day.count()) await day.click();
  await wait(1200);
}
const seatsOf = (st, d) => Object.entries(st.guards?.[d] ?? {}).filter(([, pid]) => !!pid);
const heldBy = (st, d, slot) => seatsOf(st, d).filter(([, pid]) => slotOf(pid) === slot);
const xOf = (st, d) => (st.dutyLog?.[d] ?? []).filter((e) => e.x);

let lastsK1 = [];
let lastsK2 = [];
const ukey = {}; // the answers' files and states kept between scenarios
try {
  await UM.seed(12, 1, 'Μ');
  await UD.seed(2, 0, 'Χ');
  await K1.seed(9, 1, 'Α', 2);
  await K2.seed(8, 1, 'Β', 1);
  await retag(K1.data, '1');
  await retag(K2.data, '2');
  await LN.seed(6, 1, 'Λ', 1);
  for (const o of [UM, K1, K2, LN]) await up(o);
  lastsK1 = (await snap(ownDb(K1))).lasts;
  lastsK2 = (await snap(ownDb(K2))).lasts;
  await UM.setLevel('Μονάδα');
  await UM.page.fill('#ol-self-name', '4η Μονάδα');
  await UM.page.press('#ol-self-name', 'Enter');
  await wait(500);
  for (const [o, name] of [
    [K1, kn.K1],
    [K2, kn.K2],
  ]) {
    await UM.levelCard();
    await UM.dlg(inviteOf(name));
    await UM.click('Φτιάξε πρόσκληση…');
    await UM.page.fill('#ol-name', name);
    await UM.page.locator('[role=dialog]').getByRole('button', { name: 'Φτιάξε πρόσκληση' }).last().click();
    await wait(1000);
    await o.levelCard();
    await o.dlg(null, inviteOf(name));
    await o.click('Άνοιξε πρόσκληση…');
  }

  // ---------------------------------------------------------------- A
  await scenario('A', 'K1 and K2 send full packages, U takes them, `orgPool` lists 2 offices', async (ok) => {
    ok(
      UM.org()?.children?.length === 2 && !!K1.org()?.parent && !!K2.org()?.parent,
      'invitations opened: U has 2 children',
    );
    for (const [o, n] of [
      [K1, 'K1'],
      [K2, 'K2'],
    ]) {
      const f = await sendUp(o, 'file', FILES);
      ok(
        !!f,
        n + ' wrote a package: ' + (f ? path.basename(f) + ' ' + Math.round(fs.statSync(f).size / 1024) + ' KB' : '-'),
      );
      const t = await takeFile(UM, f);
      measures['take' + n + 'FirstMs'] = t.ms;
      ok(/διαβάστηκε|πήρα/.test(t.text), 'U takes ' + n + ' (' + t.ms + ' ms): ' + t.text.slice(0, 110));
    }
    const t0 = Date.now();
    let r = await api(UM, 'orgPool');
    const got = await until(async () => {
      r = await api(UM, 'orgPool');
      return r?.ok && r.pools.length === 2;
    }, 20000);
    ok(got, 'orgPool lists 2 offices');
    measures.orgPoolMs = Date.now() - t0;
    ok(
      r.pools.map((p) => p.people.length).join(',') === '9,8',
      'pool people per office: ' +
        r.pools.map((p) => p.name + ' ' + p.people.length).join(', ') +
        ' (at ' +
        r.at +
        ', ' +
        measures.orgPoolMs +
        ' ms)',
    );
    ok(
      r.pools.every((p) => p.people.every((x) => x.id >= SLOT)),
      'pool soldier ids are >= 1 000 000',
    );
  });

  // ---------------------------------------------------------------- B
  await scenario(
    'B',
    'U fills tomorrow: company soldiers in unit seats, «Από: …», «Έλεγχος», «Ρύθμιση»',
    async (ok) => {
      await reload(UM);
      const t0 = Date.now();
      const r = await run(UM, { t: 'autofill', date: tomorrow });
      measures.unitFillMs = Date.now() - t0;
      ok(
        r?.ok,
        'U fill of ' +
          tomorrow +
          ' (' +
          measures.unitFillMs +
          ' ms): ' +
          (r?.ok ? (r.text ?? 'ok').slice(0, 160) : JSON.stringify(r).slice(0, 200)),
      );
      let st = await stateOf(UM);
      // the fill does not have to give each office a seat: a missing one is put by hand, and the notes say so
      for (const slot of [0, 1]) {
        if (heldBy(st, tomorrow, slot).length) continue;
        const base = (slot + 1) * SLOT;
        const free = Object.keys(st.guards[tomorrow]).find((k) => !/^(ly|dy)/.test(k) && !st.guards[tomorrow][k]);
        const man = (await api(UM, 'orgPool')).pools[slot].people[0].id;
        const a = await run(UM, {
          t: 'assign',
          date: tomorrow,
          k: free ?? Object.keys(st.guards[tomorrow])[0],
          pid: man,
        });
        ok(
          a?.ok,
          'the fill gave office ' +
            (slot + 1) +
            ' no seat; by hand `assign` ' +
            man +
            ' (base ' +
            base +
            '): ' +
            (a?.ok ? 'ok' : JSON.stringify(a).slice(0, 120)),
        );
        st = await stateOf(UM);
      }
      const seats = seatsOf(st, tomorrow);
      const own = seats.filter(([, p]) => slotOf(p) === null).length;
      const k1 = heldBy(st, tomorrow, 0).length,
        k2 = heldBy(st, tomorrow, 1).length;
      ok(k1 + k2 > 0, 'unit seats of tomorrow: ' + seats.length + ' = own ' + own + ' + K1 ' + k1 + ' + K2 ' + k2);
      ukey.k1Seats = k1;
      await reload(UM);
      await wait(2500);
      await guardTomorrow(UM);
      await wait(1500);
      const t = flat(await UM.text());
      ok(
        /Από: /.test(t),
        'U «Θέσεις» shows the spread line: ' + (t.match(/Από: [^.]{0,80}/)?.[0] ?? '(none) text=' + t.slice(0, 300)),
      );
      ok(/1ος Λόχος/.test(t) || /2ος Λόχος/.test(t), 'the office names are on the screen');
      await shot(UM, 'B1-U-theseis-spread');
      const heldLasts = seats.filter(([, p]) => slotOf(p) !== null).map(([, p]) => p);
      const names = (await api(UM, 'orgPool')).pools.flatMap((p) => p.people).filter((p) => heldLasts.includes(p.id));
      // «Έλεγχος υπηρεσιών»
      await UM.page
        .getByRole('tab', { name: /Έλεγχος/ })
        .first()
        .click()
        .catch(async () => UM.click(/^Έλεγχος/));
      await wait(1800);
      const tc = flat(await UM.text());
      const seen = names.filter((p) => upper(tc).includes(upper(p.last)));
      ok(
        seen.length > 0,
        '«Έλεγχος» lists company men: ' + seen.length + ' of ' + names.length + ' men who hold a seat',
      );
      await shot(UM, 'B2-U-elegxos');
      // «Ρύθμιση» shows no company man
      await UM.page
        .getByRole('tab', { name: /Ρύθμιση/ })
        .first()
        .click()
        .catch(async () => UM.click(/^Ρύθμιση/));
      await wait(1500);
      const ts = upper(flat(await UM.text()));
      const leak = [...lastsK1, ...lastsK2].filter((l) => ts.includes(upper(l)));
      ok(leak.length === 0, '«Ρύθμιση» shows no company man' + (leak.length ? ': ' + leak.slice(0, 3) : ''));
    },
  );

  // ---------------------------------------------------------------- C
  await scenario('C', 'U ΦΡΟΥΡΑ and ΗΚΑΙ name company men (also on Λ/Υ or Δ/Υ)', async (ok) => {
    let st = await stateOf(UM);
    const pools = (await api(UM, 'orgPool')).pools.flatMap((p) => p.people);
    const nameOf = (pid) => pools.find((p) => p.id === pid)?.last;
    const lyDy = ['ly', 'dy'].filter((k) => slotOf(st.guards?.[tomorrow]?.[k]) !== null && st.guards?.[tomorrow]?.[k]);
    if (!lyDy.length) {
      const man = pools[0].id;
      const a = await run(UM, { t: 'assign', date: tomorrow, k: 'ly', pid: man });
      ok(
        a?.ok,
        'no company man on Λ/Υ or Δ/Υ after the fill; by hand `assign` ' +
          man +
          ' to ly: ' +
          (a?.ok ? 'ok' : JSON.stringify(a).slice(0, 140)),
      );
      st = await stateOf(UM);
    } else ok(true, 'the fill itself put a company man on ' + lyDy.join(', '));
    const fr = await made(UM, 'froura', tomorrow, 'a');
    ok(fr.ok, 'U ΦΡΟΥΡΑ written' + (fr.ok ? ' (' + fr.warnings.length + ' warnings)' : ': ' + fr.error));
    if (fr.ok) {
      const t = upper(textOf(await cellsOf(fr.file)));
      const held = seatsOf(st, tomorrow).filter(([, p]) => slotOf(p) !== null);
      const named = held.filter(([, p]) => nameOf(p) && t.includes(upper(nameOf(p))));
      ok(named.length === held.length, 'ΦΡΟΥΡΑ names ' + named.length + ' of ' + held.length + ' company men in seats');
    }
    const hk = await made(UM, 'hkai', tomorrow, 'a');
    ok(hk.ok, 'U ΗΚΑΙ written' + (hk.ok ? ' (' + hk.warnings.length + ' warnings)' : ': ' + hk.error));
    if (hk.ok) {
      const t = upper(textOf(await cellsOf(hk.file)));
      const keyed = ['ly', 'dy'].filter((k) => slotOf(st.guards[tomorrow][k]) !== null && st.guards[tomorrow][k]);
      for (const k of keyed) {
        const n = nameOf(st.guards[tomorrow][k]);
        ok(!!n && t.includes(upper(n)), 'ΗΚΑΙ names the company man on ' + k + ': ' + n);
      }
      ok(keyed.length > 0, 'a company man holds ' + keyed.join(', '));
    }
  });

  // ---------------------------------------------------------------- D
  await scenario('D', 'K1 takes the unit answer: `dutyLog` x entries, «Σήμερα» job, Θέσεις card', async (ok) => {
    // ΦΡΟΥΡΑ and ΗΚΑΙ of K1 before the unit seats come (for F)
    const before = {};
    for (const kind of ['froura', 'hkai']) before[kind] = await made(K1, kind, tomorrow, 'before');
    ukey.before = before;
    const stU = await stateOf(UM);
    const expect = heldBy(stU, tomorrow, 0).length;
    const f = await answerFile(UM, kn.K1, FILES);
    ok(!!f, 'U wrote the answer for K1: ' + (f ? path.basename(f) : '-'));
    const j = f ? jsonOf(f) : null;
    ok(
      Array.isArray(j?.ext?.rows),
      'the answer has `ext` with ' +
        (j?.ext?.rows?.length ?? '-') +
        ' rows (' +
        (j?.ext?.from ?? '') +
        ' … ' +
        (j?.ext?.to ?? '') +
        ')',
    );
    ukey.answer1 = f;
    const t = await takeFile(K1, f);
    measures.k1TakeAnswerMs = t.ms;
    ok(true, 'K1 takes the answer (' + t.ms + ' ms): ' + t.text.slice(0, 140));
    await reload(K1);
    const st = await stateOf(K1);
    const xs = xOf(st, tomorrow);
    ok(
      xs.length === expect,
      'K1 `dutyLog` has ' + xs.length + ' x entries of ' + tomorrow + '; U guards hold ' + expect + ' K1 men',
    );
    ok(
      xs.every((e) => e.x === UM.org()?.self.id),
      'every x is the unit id',
    );
    ukey.xBefore = xs.length;
    await K1.nav('Σήμερα');
    await wait(1500);
    const tt = flat(await K1.text());
    const want = new RegExp('Αύριο ' + new Set(xs.map((e) => e.pid)).size + ' (άτομο|άτομα) σε υπηρεσίες της Μονάδας');
    ok(want.test(tt), 'K1 «Σήμερα»: ' + (tt.match(/Αύριο \d+ [^ ]+ σε υπηρεσίες της Μονάδας/)?.[0] ?? '(job missing)'));
    await shot(K1, 'D1-K1-today-job');
    await guardTomorrow(K1);
    const tg = flat(await K1.text());
    ok(
      new RegExp('Από τη Μονάδα · ' + xs.length).test(tg),
      'K1 «Θέσεις» card: ' + (tg.match(/Από τη Μονάδα · \d+/)?.[0] ?? '(card missing)'),
    );
    await shot(K1, 'D2-K1-theseis-card');
    await reload(UM);
    await UM.nav('Ανταλλαγή');
    await wait(1500);
    const ex = flat(await UM.text());
    ok(
      /Υπηρεσίες/.test(ex) && /άτομα|άτομο/.test(ex),
      'U «Ανταλλαγή» has the column «Υπηρεσίες»: ' +
        (ex.match(/\d+ άτομ[οα] · [^|]{0,30}/)?.[0] ?? '(not found) text=' + ex.slice(0, 400)),
    );
    await shot(UM, 'D3-U-exchange-column');
  });

  // ---------------------------------------------------------------- F (made here: before the K1 fill of E)
  await scenario(
    'F',
    'K1 papers: check and month calendar carry the unit seat; ΦΡΟΥΡΑ and ΗΚΑΙ stay byte-equal',
    async (ok) => {
      const st = await stateOf(K1);
      const xs = xOf(st, tomorrow);
      const man = (await snap(ownDb(K1))).lasts; // names only
      const pid = xs[0]?.pid;
      const person = st.people.find((p) => p.id === pid);
      const lastU = upper(person?.last ?? '');
      ok(
        !!person,
        'a K1 man in a unit seat: ' + person?.last + ' (' + (xs[0]?.kind ?? '') + ', ' + (xs[0]?.l ?? '') + ')',
      );
      for (const kind of ['froura', 'hkai']) {
        const after = await made(K1, kind, tomorrow, 'after');
        const h0 = ukey.before[kind].ok ? await partsHash(ukey.before[kind].file) : 'n/a';
        const h1 = after.ok ? await partsHash(after.file) : 'n/a';
        ok(ukey.before[kind].ok && after.ok && h0 === h1, 'K1 ' + kind + ' before = after: ' + h0 + ' / ' + h1);
      }
      const chk = await made(K1, 'check', tomorrow, 'x');
      ok(chk.ok, 'K1 «Έλεγχος υπηρεσιών» Excel written' + (chk.ok ? '' : ': ' + chk.error));
      if (chk.ok) {
        const sheets = await cellsOf(chk.file);
        const row = sheets.flatMap((s) => s.rows).find((r) => r.some((c) => upper(c).includes(lastU)));
        const day = Number(tomorrow.slice(8));
        ok(
          !!row,
          'the check has the row of ' + person?.last + ': ' + (row ? row.filter(Boolean).join(' ').slice(0, 120) : '-'),
        );
        if (row)
          ok(
            row.some((c, i) => i > 3 && /^[Α-ΩA-Z]{1,4}\d?$/.test(c)),
            'the row has a kind code (day ' + day + ')',
          );
      }
      const ym = tomorrow.slice(0, 7);
      const cal = await api(K1, 'exportMonthCal', ym);
      ok(cal?.ok, '«Ημερολόγιο μήνα» Excel written' + (cal?.ok ? '' : ': ' + cal?.error));
      if (cal?.ok) {
        const sheets = await cellsOf(cal.file);
        const rows = sheets.flatMap((s) => s.rows);
        const head = rows.find((r) => r.filter((c) => /^\d{1,2} [Α-Ω]$/.test(c)).length > 20);
        const row = rows.find((r) => r.some((c) => upper(c).includes(lastU)));
        const col = head ? head.findIndex((c) => c.startsWith(Number(tomorrow.slice(8)) + ' ')) : -1;
        const cell = row && col >= 0 ? row[col] : '';
        if (!cell) measures.calDebug = { head: head?.slice(0, 40), col, rowHead: row?.slice(0, 12), n: rows.length };
        ok(!!cell && cell !== '-', 'calendar cell of ' + person?.last + ' on ' + tomorrow + ' = «' + cell + '»');
      }
      await guardTomorrow(K1);
      await K1.page
        .getByRole('tab', { name: /Έλεγχος/ })
        .first()
        .click()
        .catch(() => {});
      await wait(1800);
      await shot(K1, 'F1-K1-elegxos');
      void man;
    },
  );

  // ---------------------------------------------------------------- G
  await scenario('G', 'K1 cannot remove a unit seat', async (ok) => {
    const e = xOf(await stateOf(K1), tomorrow)[0];
    const r = await run(K1, { t: 'removeDutyLog', date: tomorrow, pid: e.pid, kind: e.kind });
    ok(
      !r?.ok && /Αυτή την υπηρεσία την αλλάζει η Μονάδα\./.test(r?.error ?? ''),
      'refused: ' + JSON.stringify(r).slice(0, 160),
    );
    ok(xOf(await stateOf(K1), tomorrow).length === ukey.xBefore, 'the x entries are the same: ' + ukey.xBefore);
  });

  // ---------------------------------------------------------------- E
  await scenario(
    'E',
    'K1 fills tomorrow: no man in a K1 seat and a unit seat; U fill again changes nothing',
    async (ok) => {
      const r = await run(K1, { t: 'autofill', date: tomorrow });
      ok(r?.ok, 'K1 fill: ' + (r?.ok ? (r.text ?? 'ok').slice(0, 120) : JSON.stringify(r).slice(0, 160)));
      const st = await stateOf(K1);
      const xp = new Set(xOf(st, tomorrow).map((e) => e.pid));
      const own = seatsOf(st, tomorrow).map(([, p]) => p);
      const both = own.filter((p) => xp.has(p));
      ok(
        both.length === 0,
        'K1 seats of tomorrow: ' + own.length + ', men in both a K1 seat and a unit seat: ' + both.length,
      );
      ok(own.length > 0, 'K1 has filled seats: ' + own.length);
      const f = await sendUp(K1, 'file', FILES);
      const t = await takeFile(UM, f);
      ok(/διαβάστηκε|πήρα/.test(t.text), 'K1 sends, U takes (' + t.ms + ' ms)');
      await until(async () => (await api(UM, 'orgPool'))?.ok, 10000);
      await wait(1500);
      const g0 = JSON.stringify((await stateOf(UM)).guards[tomorrow]);
      const r2 = await run(UM, { t: 'autofill', date: tomorrow });
      const g1 = JSON.stringify((await stateOf(UM)).guards[tomorrow]);
      ok(
        g0 === g1,
        'U fill again: guards of tomorrow ' +
          (g0 === g1 ? 'unchanged' : 'CHANGED') +
          ' (' +
          (r2?.ok ? (r2.text ?? 'ok').slice(0, 80) : String(r2?.error).slice(0, 100)) +
          ')',
      );
      const heldNow = heldBy(await stateOf(UM), tomorrow, 0).map(([, p]) => p - SLOT);
      ok(
        heldNow.every((p) => !own.includes(p)),
        'no K1 man holds a unit seat AND a K1 seat after the K1 package came',
      );
    },
  );

  // ---------------------------------------------------------------- H
  await scenario('H', 'U empties the seat of a K1 man: after the next answer K1 has one x entry less', async (ok) => {
    const st = await stateOf(UM);
    const [seat] = heldBy(st, tomorrow, 0)[0] ?? [];
    ok(!!seat, 'a K1 man holds the seat ' + seat);
    const n0 = xOf(await stateOf(K1), tomorrow).length;
    const a = await run(UM, { t: 'assign', date: tomorrow, k: seat, pid: null });
    ok(a?.ok, 'U empties the seat: ' + (a?.ok ? 'ok' : JSON.stringify(a).slice(0, 140)));
    const f = await answerFile(UM, kn.K1, FILES);
    ok(!!f, 'U writes the answer');
    await takeFile(K1, f);
    await reload(K1);
    const n1 = xOf(await stateOf(K1), tomorrow).length;
    ok(n1 === n0 - 1, 'K1 x entries of tomorrow: ' + n0 + ' -> ' + n1);
    await K1.nav('Σήμερα');
    await wait(1200);
    const tt = flat(await K1.text());
    const m = tt.match(/Αύριο (\d+) (άτομο|άτομα) σε υπηρεσίες της Μονάδας/);
    ok(
      n1 === 0 ? !m : !!m && Number(m[1]) === new Set(xOf(await stateOf(K1), tomorrow).map((e) => e.pid)).size,
      'K1 «Σήμερα» count follows: ' + (m?.[0] ?? '(no job)'),
    );
  });

  // ---------------------------------------------------------------- I
  await scenario(
    'I',
    'K2 leave for a man in a unit seat: the unit shows the seat as broken, «Ξαναγέμισε» refills',
    async (ok) => {
      // the banner of broken seats shows on a FULL day only: the seat that scenario H emptied is filled again first
      const fr = await run(UM, { t: 'autofill', date: tomorrow });
      ok(
        true,
        'U fill to make the day full again: ' +
          (fr?.ok ? (fr.text ?? 'ok').slice(0, 80) : String(fr?.error).slice(0, 80)),
      );
      let st = await stateOf(UM);
      let held = heldBy(st, tomorrow, 1);
      if (!held.length) {
        const man = (await api(UM, 'orgPool')).pools[1].people[0].id;
        const free = Object.keys(st.guards[tomorrow]).find((k) => !/^(ly|dy)/.test(k) && !st.guards[tomorrow][k]);
        await run(UM, { t: 'assign', date: tomorrow, k: free, pid: man });
        st = await stateOf(UM);
        held = heldBy(st, tomorrow, 1);
        ok(true, 'K2 had no unit seat; by hand `assign` ' + man);
      }
      if (!held.some(([k]) => !/^(ly|dy)$/.test(k))) {
        const cand = (await api(UM, 'orgPool')).pools[1].people.find((p) => !held.some(([, q]) => q === p.id));
        // no free seat is left: the man replaces an own man of the unit
        const free = seatsOf(st, tomorrow).find(([k, p]) => !/^(ly|dy)$/.test(k) && slotOf(p) === null)?.[0];
        const a = await run(UM, { t: 'assign', date: tomorrow, k: free, pid: cand.id });
        ok(
          true,
          'K2 man holds only Λ/Υ-Δ/Υ; by hand `assign` ' +
            cand.id +
            ' to seat ' +
            free +
            ': ' +
            (a?.ok ? 'ok' : JSON.stringify(a).slice(0, 100)),
        );
        st = await stateOf(UM);
        held = heldBy(st, tomorrow, 1);
      }
      const [seat, pid] = held.find(([k]) => !/^(ly|dy)$/.test(k)) ?? held[0];
      ukey.i = { seat, pid };
      const own = pid - 2 * SLOT;
      const r = await run(K2, { t: 'declare', cmd: { type: 'LEAVE', pids: [own], from: tomorrow, to: tomorrow } });
      ok(
        r?.ok,
        'K2 declares a leave for his man ' +
          own +
          ' (unit seat ' +
          seat +
          ') tomorrow: ' +
          (r?.ok ? 'ok' : JSON.stringify(r).slice(0, 140)),
      );
      const f = await sendUp(K2, 'file', FILES);
      const t = await takeFile(UM, f);
      ok(true, 'K2 sends, U takes (' + t.ms + ' ms)');
      await reload(UM);
      await wait(1500);
      const pl = (await api(UM, 'orgPool')).pools[1];
      ok(
        true,
        'pool K2 statuses: ' +
          pl.statuses.length +
          ' (' +
          pl.statuses.map((x) => x.type + ' pid ' + x.pid + ' ' + x.from + '..' + x.to).join('; ') +
          '); seat ' +
          seat +
          ' held by ' +
          pid,
      );
      await UM.nav('Υπηρεσίες');
      await wait(1200);
      const day = UM.page.locator('.datebar button', { hasText: /αύριο/i }).first();
      if (await day.count()) await day.click();
      await wait(1500);
      const tx = flat(await UM.text());
      ok(
        /σπάει|σπάνε/.test(tx),
        'U «Θέσεις» banner: ' + (tx.match(/[^.]{0,50}(σπάει|σπάνε)[^.]{0,60}/)?.[0] ?? tx.slice(0, 700)),
      );
      await shot(UM, 'I1-U-broken-banner');
      const btn = UM.page.getByRole('button', { name: /^Ξαναγέμισε αυτές/ }).first();
      ok((await btn.count()) === 1, 'the button «Ξαναγέμισε αυτές …» is there');
      if (await btn.count()) {
        await btn.click();
        await wait(2000);
        const after = (await stateOf(UM)).guards[tomorrow]?.[seat];
        ok(after !== pid, 'the seat ' + seat + ' has another man now: ' + pid + ' -> ' + after);
      }
    },
  );

  // ---------------------------------------------------------------- J
  await scenario('J', 'Desk UD «Υπηρεσίες» (owns `duty`): what it sees of the pool', async (ok) => {
    const gid = path.join(FILES, 'Γραφείο Υπηρεσίες.gid');
    await UM.levelCard();
    await UM.dlg(gid);
    await UM.click('Πρόσκληση γραφείου…');
    const dlg = UM.page.locator('[role=dialog]');
    await UM.page.fill('#dk-name', 'Υπηρεσίες');
    await dlg.locator('label.dk__area', { hasText: 'Υπηρεσίες' }).locator('input').check();
    await dlg.getByRole('button', { name: 'Αποθήκευση πρόσκλησης…' }).click();
    await wait(1500);
    ok(
      fs.existsSync(gid),
      'desk invitation written (' + (fs.existsSync(gid) ? Math.round(fs.statSync(gid).size / 1024) : 0) + ' KB)',
    );
    await up(UD);
    await UD.levelCard();
    await UD.dlg(null, gid);
    await UD.click('Άνοιξε πρόσκληση γραφείου (.gid)…');
    await UD.click('Γίνε αυτό το γραφείο', UD.page.locator('[role=dialog]'));
    await until(async () => !(await UD.app.evaluate(() => 1).catch(() => 0)), 15000);
    await UD.stop();
    await up(UD);
    ok(!!UD.org()?.desk && UD.org().desk !== 'main', 'UD is a desk: ' + UD.org()?.desk);
    // UM (main) now: the area `duty` belongs to UD
    const mr = await run(UM, { t: 'autofill', date: tomorrow });
    ok(
      true,
      'UM (main) fill with `duty` owned by UD: ' +
        (mr?.ok ? 'ok: ' + (mr.text ?? '').slice(0, 120) : 'REFUSED: ' + String(mr?.error).slice(0, 140)) +
        (mr?.proposeTo ? ' [proposeTo ' + mr.proposeTo.name + ']' : ''),
    );
    ukey.mainFill = mr;
    // L4.8: the main desk puts its pools in the shared folder of the desks (`<officeId> pool.gdp`); UD reads them there
    const SHARED = path.join(FILES, 'desk-shared');
    fs.mkdirSync(SHARED, { recursive: true });
    for (const o of [UM, UD]) {
      await o.nav('Ανταλλαγή');
      await o.dlg(null, SHARED);
      await o.click('Άλλαξε φάκελο…');
    }
    ok(UM.org()?.folder === SHARED && UD.org()?.folder === SHARED, 'UM and UD use the shared folder of the desks');
    for (const o of [UM, UD, UM, UD]) await api(o, 'orgDeskSync', 'folder');
    const gdp = fs.readdirSync(SHARED).filter((n) => n.endsWith('.gdp'));
    ok(gdp.length === 1, 'the shared folder has the pool file: ' + gdp.join(', '));
    // UD
    const pool = await api(UD, 'orgPool');
    ok(
      pool?.ok && pool.pools.length === 2,
      'UD `orgPool`: ' + (pool?.ok ? pool.pools.length + ' offices' : JSON.stringify(pool).slice(0, 100)),
    );
    const st = await stateOf(UD);
    const held = seatsOf(st, tomorrow).filter(([, p]) => slotOf(p) !== null);
    ok(
      true,
      'UD state: guards of tomorrow hold ' +
        held.length +
        ' company ids; people in state ' +
        st.people.length +
        ' (company ids known: ' +
        held.filter(([, p]) => st.people.some((x) => x.id === p)).length +
        ')',
    );
    await guardTomorrow(UD);
    const t = flat(await UD.text());
    ok(
      true,
      'UD «Θέσεις»: "Από:" line ' +
        (/Από: /.test(t) ? 'YES' : 'no') +
        ', broken-seat banner ' +
        (/σπάει|σπάνε/.test(t) ? 'YES' : 'no') +
        ', "?" names ' +
        (t.match(/\?/g)?.length ?? 0),
    );
    await shot(UD, 'J1-UD-theseis');
    // the main desk filled tomorrow before: the desk empties it first, so its own fill is what puts the company men
    const cr = await run(UD, { t: 'clearDay', date: tomorrow });
    ok(!!cr?.ok, 'UD empties tomorrow first: ' + (cr?.ok ? 'ok' : String(cr?.error).slice(0, 120)));
    const ur = await run(UD, { t: 'autofill', date: tomorrow });
    ok(
      true,
      'UD fill of tomorrow: ' +
        (ur?.ok ? 'ok: ' + (ur.text ?? '').slice(0, 140) : 'REFUSED: ' + String(ur?.error).slice(0, 140)),
    );
    const after = (await stateOf(UD)).guards?.[tomorrow] ?? {};
    ok(
      true,
      'UD guards after its fill: company ids ' +
        Object.values(after).filter((p) => slotOf(p) !== null).length +
        ' of ' +
        Object.values(after).filter(Boolean).length,
    );
    ok(
      Object.values(after).filter((p) => slotOf(p) !== null).length > 0,
      'UD fill puts company men (L4.8: it has the pools of the main desk)',
    );
    await guardTomorrow(UD);
    ok(/Από: /.test(flat(await UD.text())), 'UD «Θέσεις» shows the «Από:» line of the company men');
    await shot(UD, 'J3-UD-theseis-after-fill');
    // the guards reach UM by the desk round, and the answer for K1 carries them in `ext`
    for (const o of [UD, UM, UD]) await api(o, 'orgDeskSync', 'folder');
    const onUM = await stateOf(UM);
    ok(
      JSON.stringify(onUM.guards?.[tomorrow]) === JSON.stringify(after),
      'the guards of ' + tomorrow + ' reached UM by the desk round',
    );
    const wantK1 = heldBy(onUM, tomorrow, 0).length;
    const fj = await answerFile(UM, kn.K1, FILES);
    const jj = fj ? jsonOf(fj) : null;
    const extRowsK1 = (jj?.ext?.rows ?? []).filter((r) => r.d === tomorrow).length;
    ok(
      wantK1 > 0 && extRowsK1 === wantK1,
      'the answer for K1 has `ext` rows of ' + tomorrow + ': ' + extRowsK1 + ' of ' + wantK1,
    );
    if (fj) {
      await takeFile(K1, fj);
      await reload(K1);
      const xk = xOf(await stateOf(K1), tomorrow).length;
      ok(xk === wantK1, 'K1 `dutyLog` has ' + xk + ' x entries of ' + tomorrow + ' after the unit answer');
    }
    await UD.nav('Σήμερα');
    await wait(1000);
    await shot(UD, 'J2-UD-today');
  });

  // ---------------------------------------------------------------- K
  await scenario(
    'K',
    'LN (company alone): no card, no job, no x entries, no «Υπηρεσίες» column, screens open',
    async (ok) => {
      const st = await stateOf(LN);
      ok(
        Object.values(st.dutyLog ?? {})
          .flat()
          .every((e) => !e.x),
        'LN has no x entry in `dutyLog`',
      );
      const pool = await api(LN, 'orgPool');
      ok(true, 'LN `orgPool`: ' + (pool?.ok ? pool.pools.length + ' offices' : JSON.stringify(pool).slice(0, 80)));
      await guardTomorrow(LN);
      ok(!/Από τη Μονάδα/.test(flat(await LN.text())), 'LN «Θέσεις» has no card «Από τη Μονάδα»');
      await LN.nav('Σήμερα');
      await wait(1000);
      ok(!/σε υπηρεσίες της Μονάδας/.test(flat(await LN.text())), 'LN «Σήμερα» has no job');
      const labels = await LN.page.$$eval('.sidenav .navbtn', (e) => e.map((x) => x.textContent.trim()));
      ok(!labels.some((l) => /Ανταλλαγή/.test(l)), 'LN has no menu row «Ανταλλαγή» (no «Υπηρεσίες» column)');
      for (const l of labels) {
        await LN.nav(l).catch(() => {});
        await wait(500);
      }
      ok(
        LN.errors.filter((e) => !/DevTools|Autofill/.test(e)).length === 0,
        'LN opens ' + labels.length + ' screens with no error',
      );
      await LN.nav('Υπηρεσίες');
      await shot(LN, 'K1-LN-guard');
    },
  );

  // ---------------------------------------------------------------- L
  await scenario(
    'L',
    'Measures: the answer with and without `ext`; a package take with the pool reload',
    async (ok) => {
      const f = ukey.answer1;
      const j = jsonOf(f);
      const withExt = fs.statSync(f).size;
      const { ext, ...rest } = j;
      const without = zlib.gzipSync(JSON.stringify(rest)).length;
      measures.answerWithExtBytes = withExt;
      measures.answerWithoutExtBytes = without;
      measures.answerExtRows = ext?.rows?.length;
      ok(true, '.gila of K1: ' + withExt + ' B with ext (' + ext?.rows?.length + ' rows), ' + without + ' B without');
      const gl = gilasIn(FILES);
      ok(gl.length > 0, 'answers written: ' + gl.length);
      const f2 = await sendUp(K1, 'file', FILES);
      const t = await takeFile(UM, f2);
      measures.takeWithPoolMs = t.ms;
      const t0 = Date.now();
      await until(async () => (await api(UM, 'orgPool'))?.ok, 10000);
      measures.orgPoolAfterTakeMs = Date.now() - t0;
      ok(true, 'K1 package take on U: ' + t.ms + ' ms; `orgPool` after it: ' + measures.orgPoolAfterTakeMs + ' ms');
    },
  );

  const errs = [...new Set(offices.flatMap((o) => o.errors ?? []))].filter((e) => !/DevTools|Autofill/.test(e));
  await scenario('Z', 'No page errors in any office', async (ok) => {
    ok(
      errs.length === 0,
      'no console / page errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ').slice(0, 500) : ''),
    );
  });
} finally {
  for (const o of offices) await o.stop();
  measures.runSeconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, measures }, null, 2));
  console.log('[measures]', JSON.stringify(measures));
  console.log('screenshots:', OUT, '\ndata:', TMP);
}
process.exit(results.every((r) => r.pass) ? 0 : 1);

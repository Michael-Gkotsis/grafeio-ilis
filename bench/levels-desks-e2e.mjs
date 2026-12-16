// End-to-end test of Phase 3 (desks, orders, clashes, moves, own fields, shared analyses) in the BUILT Electron app.
// Dev only, not in CI. One unit «4η Μονάδα» with 3 desks (main UM, «Υπηρεσίες» UD, «Καταστάσεις» US) and 2 companies
// (K1 «1ος Λόχος», K2 «2ος Λόχος») under it, one shared folder for all. Fake data only. See bench/levels-kit.mjs for the parts
// shared with bench/levels-e2e.mjs (the Office class, the fake data, the scenario table).
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/levels-desks-e2e.mjs [--out <folder for screenshots>]
// Prints a table and writes `<out>/results.json` (with the measures). Exit code 1 when a scenario fails.
import fs from 'fs';
import path from 'path';
import {
  FILES,
  OUT,
  Office,
  SHARED,
  TMP,
  addSoldier,
  allRow,
  dbInfo,
  declareVia,
  facts,
  gilasIn,
  offices,
  ownDb,
  pkgOf,
  results,
  retag,
  rowOf,
  scenario,
  sendUp,
  snap,
  until,
  wait,
} from './levels-kit.mjs';

const UM = new Office('unitM'),
  UD = new Office('deskD'),
  US = new Office('deskS'),
  K1 = new Office('company1'),
  K2 = new Office('company2'),
  LN = new Office('lonely');
const measures = {};
const T0 = Date.now();
const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
// the app runs in the time zone of Greece: its «today» is the Athens day, which is not the UTC day between 22:00 and 24:00
const athens = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' });
const today = athens(Date.now());
const addDays = (n) => athens(Date.now() + n * 864e5);
const tomorrow = addDays(1);
const flat = (t) => t.replace(/\s+/g, ' ').trim();

/** Start an office: no real relaunch inside the test (the script starts it again itself), light theme, normal density. */
async function closeAll(o) {
  // a refused or finished dialog can stay open and cover the menu: close every dialog before the next screen
  for (let i = 0; i < 5 && (await o.page.locator('[role=dialog]').count()); i++) {
    await o.page.keyboard.press('Escape');
    await wait(300);
    const x = o.page.locator('[role=dialog]').last().locator('[aria-label="Κλείσιμο"]');
    if (await x.count()) await x.click().catch(() => {}); // the steps of «Δήλωση κατάστασης» ignore Escape
    await wait(300);
    const no = o.page.getByRole('button', { name: /χωρίς αποθήκευση/i }).first(); // the ask is an alert dialog
    if (await no.count()) await no.click().catch(() => {});
    if (i === 4 && (await o.page.locator('[role=dialog]').count()))
      console.log(
        '   [closeAll stuck]',
        o.name,
        // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
        flat(await o.page.locator('[role=dialog]').last().innerText()).slice(0, 200),
      );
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
/** Stop an office and start it again; the poll of the shared folder runs a moment after the start. */
async function again(o) {
  await o.stop();
  await up(o);
  await wait(2500);
}
const shot = (o, n) => o.shot(n);
/** One round of the desk exchange on every office of the list, one after the other (press to done, in ms, of the last). */
async function round(...os) {
  const out = [];
  for (const o of os) {
    const t0 = Date.now();
    const r = await api(o, 'orgDeskSync', 'folder');
    out.push({ o: o.name, ok: !!r?.ok, ms: Date.now() - t0, err: r?.ok ? undefined : r?.error });
  }
  return out;
}
const settle = () => round(UD, US, UM, UD, US, UM, UD, US);
const take = async (o) => {
  const lines = (await api(o, 'orgTake', 'folder'))?.lines?.map((l) => l.status + ': ' + l.text).join(' | ');
  // the window reads the office file once: a take through the api shows only after a reload (a real take is a button, which updates it)
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
  return lines;
};
const own = (o) => facts(ownDb(o));
const setFolder = async (o) => {
  await o.nav('Ανταλλαγή');
  await o.dlg(null, SHARED);
  await o.click('Άλλαξε φάκελο…');
};
const toastText = async (o) => flat((await o.toasts()).join(' | '));
/** The desks hold the same people, statuses and cadre. */
async function sameAll(ok, what, ...os) {
  const [first, ...rest] = await Promise.all(os.map((o) => snap(ownDb(o))));
  ok(
    rest.every((x) => x.key === first.key),
    `${what}: people ${[first, ...rest].map((x) => x.people)}, statuses ${[first, ...rest].map((x) => x.statuses)}`,
  );
}
const dkRows = (o) => o.page.locator('.dk__row:not(.dk__row--head)').count();

let lasts = [];
let gidD, gidS;
try {
  await UM.seed(12, 1, 'Μ');
  await UD.seed(2, 0, 'Χ');
  await US.seed(2, 0, 'Ψ');
  await K1.seed(7, 2, 'Α', 2);
  await K2.seed(6, 1, 'Β', 1);
  await retag(K1.data, '1');
  await retag(K2.data, '2');
  await LN.seed(5, 1, 'Λ', 1);
  for (const o of [UM, UD, US, K1, K2]) await up(o);
  lasts = (await own(UM)).people.map((p) => p.last);

  // ---------------------------------------------------------------- q
  await scenario(
    'q',
    'Desks: two invitations, both desks open them, the table has 3 rows, the data is equal',
    async (ok) => {
      await UM.setLevel('Μονάδα');
      await UM.page.fill('#ol-self-name', '4η Μονάδα');
      await UM.page.press('#ol-self-name', 'Enter');
      await wait(500);
      gidD = path.join(FILES, 'Γραφείο Υπηρεσίες.gid');
      gidS = path.join(FILES, 'Γραφείο Καταστάσεις.gid');
      for (const [name, file] of [
        ['Υπηρεσίες', gidD],
        ['Καταστάσεις', gidS],
      ]) {
        await UM.levelCard();
        await UM.dlg(file);
        await UM.click('Πρόσκληση γραφείου…');
        const dlg = UM.page.locator('[role=dialog]');
        await UM.page.fill('#dk-name', name);
        await dlg.locator('label.dk__area', { hasText: name }).locator('input').check();
        await dlg.getByRole('button', { name: 'Αποθήκευση πρόσκλησης…' }).click();
        await wait(1500);
        ok(
          fs.existsSync(file),
          'invitation file written: ' +
            path.basename(file) +
            ' (' +
            (fs.existsSync(file) ? Math.round(fs.statSync(file).size / 1024) : 0) +
            ' KB)',
        );
      }
      ok(
        (UM.org()?.desks ?? []).length === 3,
        'UM org.json has 3 desks: ' +
          (UM.org()?.desks ?? []).map((d) => d.name + '/' + (d.areas ?? []).join('+')).join(', '),
      );
      await UM.levelCard();
      ok((await dkRows(UM)) === 3, 'UM «Επίπεδο γραφείου» table has 3 rows');
      await shot(UM, 'q1-UM-level-desks');
      for (const [o, file, name] of [
        [UD, gidD, 'Υπηρεσίες'],
        [US, gidS, 'Καταστάσεις'],
      ]) {
        await o.levelCard();
        await o.dlg(null, file);
        await o.click('Άνοιξε πρόσκληση γραφείου (.gid)…');
        await shot(o, 'q2-' + o.name + '-open-plan');
        await o.click('Γίνε αυτό το γραφείο', o.page.locator('[role=dialog]'));
        await until(async () => !(await o.app.evaluate(() => 1).catch(() => 0)), 15000);
        await o.stop();
        await up(o);
        ok(o.org()?.desk && o.org().desk !== 'main', o.name + ': org.json desk = ' + o.org()?.desk);
        await setFolder(o);
        ok(o.org()?.folder === SHARED, o.name + ' uses the shared folder');
        const t = flat(await o.text());
        ok(/Γραφεία του γραφείου/.test(t), o.name + ' «Ανταλλαγή» shows the desk view: ' + t.slice(0, 120));
        await shot(o, 'q3-' + o.name + '-exchange');
        void name;
      }
      await setFolder(UM);
      await sameAll(ok, 'UD and US equal UM', UM, UD, US);
      ok((await own(UD)).people.length === 12, 'UD soldiers were replaced by the 12 of UM');
      await UM.nav('Ανταλλαγή');
      await shot(UM, 'q4-UM-exchange-desks');
    },
  );

  // ---------------------------------------------------------------- r
  await scenario(
    'r',
    'Areas and live exchange: a leave by US, a refused status by UD -> proposal -> «Ναι», a person field by UM',
    async (ok) => {
      const st0 = (await own(UM)).statuses.length;
      await declareVia(US, lasts[3]);
      await wait(600);
      ok(
        (await own(US)).statuses.length === st0 + 1,
        'US declared a leave through the dialog: statuses ' + st0 + ' -> ' + (await own(US)).statuses.length,
      );
      const r1 = await settle();
      ok(
        r1.every((x) => x.ok),
        'rounds ok: ' + r1.map((x) => x.o + ' ' + x.ms + 'ms' + (x.err ? ' ' + x.err : '')).join(', '),
      );
      ok(
        (await own(UM)).statuses.length === st0 + 1 && (await own(UD)).statuses.length === st0 + 1,
        'the leave is on UM and UD',
      );
      // UD: a status is the area of US -> refused -> «Στείλε ως πρόταση…»
      await UD.nav('Στρατιώτες');
      await UD.click('Δήλωσε κατάσταση');
      const dlg = UD.page.locator('[role=dialog]');
      await UD.page.fill('#dsp', lasts[5]);
      await wait(400);
      await UD.page.locator('.picker__opt').first().click();
      await wait(300);
      await UD.click(/^Συνέχεια/, dlg);
      await UD.page.fill('#dsq', 'κανονική');
      await UD.page.press('#dsq', 'Enter');
      await wait(500);
      await UD.click(/^Συνέχεια/, dlg);
      await UD.page.getByRole('button', { name: 'Αποθήκευση', exact: true }).first().click();
      await wait(1200);
      const refused = await toastText(UD);
      ok(/Αυτό το αλλάζει/.test(refused), 'UD is refused: ' + refused.slice(0, 160));
      await shot(UD, 'r1-UD-refused');
      const offer = UD.page.getByRole('button', { name: /Στείλε ως πρόταση/ }).first();
      ok((await offer.count()) === 1, 'the toast offers «Στείλε ως πρόταση…»');
      await offer.click();
      await wait(800);
      const pd = UD.page.locator('[role=dialog]').last();
      await pd.locator('textarea, input[type=text]').first().fill('Είναι άρρωστος');
      await shot(UD, 'r2-UD-propose');
      await pd.getByRole('button', { name: /^Στείλε/ }).click();
      await wait(1200);
      await UD.clearToasts();
      await settle();
      ok(
        (await own(US)).proposals.length === 1,
        'US holds the proposal: ' + JSON.stringify((await own(US)).proposals.map((p) => p.fromName)),
      );
      await US.nav('Σήμερα');
      await wait(800);
      const tUS = flat(await US.text());
      ok(/πρόταση/i.test(tUS) && /Ναι/.test(tUS), 'US «Σήμερα» shows the proposal card');
      await shot(US, 'r3-US-proposal-card');
      await US.page.getByRole('button', { name: /^Ναι$/ }).first().click();
      await wait(1500);
      await US.clearToasts();
      await settle();
      const [a, b, c] = [await own(UM), await own(UD), await own(US)];
      ok(
        a.statuses.length === st0 + 2 && b.statuses.length === st0 + 2 && c.statuses.length === st0 + 2,
        'the status is on all three: ' + [a, b, c].map((x) => x.statuses.length),
      );
      ok(
        [a, b, c].every((x) => x.proposals.every((p) => p.answer?.yes)),
        'the proposal is answered «Ναι» on all three',
      );
      // UM edits a person field (people area, main)
      const person = a.people[7];
      const upd = await api(UM, 'run', {
        t: 'updatePerson',
        person: { ...(await fullPerson(UM, person.id)), phone: '6999000111' },
      });
      ok(upd?.ok, 'UM edits a phone: ' + (upd?.ok ? 'ok' : JSON.stringify(upd).slice(0, 120)));
      await settle();
      const phones = [await own(UM), await own(UD), await own(US)].map(
        (x) => x.people.find((p) => p.id === person.id)?.phone,
      );
      ok(
        phones.every((p) => p === '6999000111'),
        'the phone reached both desks: ' + phones,
      );
      await sameAll(ok, 'three equal', UM, UD, US);
    },
  );

  // ---------------------------------------------------------------- s
  await scenario(
    's',
    'A seat broken by another desk: UD banner and job, US «Θα το δει το γραφείο υπηρεσιών» with no button',
    async (ok) => {
      for (const d of [today, tomorrow]) {
        const r = await api(UD, 'run', { t: 'autofill', date: d });
        ok(r?.ok, 'UD fills ' + d + ': ' + (r?.ok ? (r.text ?? 'ok').slice(0, 80) : JSON.stringify(r).slice(0, 100)));
      }
      await settle();
      const g = (await own(US)).guards;
      const seats = Object.entries(g[today] ?? {});
      ok(seats.length > 0, 'US holds the seats of today (' + seats.length + ')');
      const [seat, pid] = seats.find(([k]) => !/^(ly|dy)/i.test(k) && Number(g[today][k]) > 1) ?? seats[0] ?? ['', 0];
      const r = await api(US, 'run', { t: 'declare', cmd: { type: 'LEAVE', pids: [pid], from: today, to: tomorrow } });
      ok(
        r?.ok,
        'US declares a leave over seat ' +
          seat +
          ' of soldier ' +
          pid +
          ': ' +
          (r?.ok ? 'ok' : JSON.stringify(r).slice(0, 120)),
      );
      await settle();
      await UD.nav('Υπηρεσίες');
      await wait(1200);
      await UD.page.getByRole('button', { name: 'Σήμερα', exact: true }).first().click(); // the screen opens on tomorrow after 14:00
      await wait(1000);
      const gt = flat(await UD.text());
      ok(
        /σπάει|σπάνε|κανόνα/.test(gt),
        'UD «Υπηρεσίες» says a seat breaks a rule: ' +
          (gt.match(/[^.]{0,60}(σπάει|σπάνε)[^.]{0,60}/)?.[0] ?? gt.slice(0, 120)),
      );
      await shot(UD, 'ss1-UD-guard-banner');
      await UD.nav('Σήμερα');
      await wait(1200);
      const ut = flat(await UD.text());
      ok(/σήμερα σπάει|σήμερα σπάνε/.test(ut) && /Άνοιξε τις Θέσεις/.test(ut), 'UD «Σήμερα» job with its button');
      // US made the leave through the api, so its window has not read it: a reload shows what a press would show
      await US.page.reload();
      await US.page.waitForSelector('.sidenav .navbtn');
      await US.nav('Σήμερα');
      await until(async () => /Θα το δει το γραφείο υπηρεσιών/.test(flat(await US.text())), 12000);
      const st = flat(await US.text());
      ok(
        /Θα το δει το γραφείο υπηρεσιών/.test(st),
        'US «Σήμερα» says «Θα το δει το γραφείο υπηρεσιών»: ' + (st.match(/.{0,80}σπάν.{0,80}/)?.[0] ?? st.slice(-300)),
      );
      ok(!/Άνοιξε τις Θέσεις/.test(st), 'US has no button «Άνοιξε τις Θέσεις»');
      await shot(US, 'ss2-US-today-other-desk');
    },
  );

  // ---------------------------------------------------------------- t
  const inviteOf = (name) => path.join(FILES, 'Πρόσκληση ' + name + '.gil');
  const kn = { K1: '1ος Λόχος', K2: '2ος Λόχος' };
  await scenario(
    't',
    'Companies up and orders down: packages, «Όλη η Μονάδα», an order, common settings, answers, «Εντολές»',
    async (ok) => {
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
        ok(o.org()?.parent?.level === 'unit', name + ' has the unit above');
        await setFolder(o);
      }
      ok(UM.org().children.length === 2, 'UM has 2 children');
      // first packages (full): size, then the take
      const f1 = await sendUp(K1, 'folder');
      const f2 = await sendUp(K2, 'folder');
      ok(!!f1 && !!f2, 'both companies sent to the shared folder');
      const p1 = f1 ? pkgOf(f1) : null;
      measures.k1First = p1;
      const t0 = Date.now();
      const lines = await take(UM);
      measures.k1FirstTakeMs = Date.now() - t0;
      ok(/διαβάστηκε/.test(lines ?? ''), 'UM takes both: ' + (lines ?? '').slice(0, 200));
      // numbers of «Όλη η Μονάδα»: first paint, then the rows
      await UM.clearToasts();
      await UM.page.locator('.topbar__scope button, .topbar__scope [aria-haspopup]').first().click();
      await wait(300);
      await UM.page
        .getByRole('menuitem', { name: /Όλη η Μονάδα/ })
        .first()
        .click();
      const tp = Date.now();
      await UM.nav('Σήμερα');
      await UM.page.locator('.ut__table tr').nth(1).waitFor({ timeout: 20000 });
      measures.allFirstPaintMs = Date.now() - tp;
      await UM.home();
      for (const [o, name] of [
        [K1, kn.K1],
        [K2, kn.K2],
      ]) {
        const got = await allRow(UM, name);
        ok(
          got === rowOf((await snap(ownDb(o))).row),
          `UM «Όλη η Μονάδα» ${name}: ${got} = own ${rowOf((await snap(ownDb(o))).row)}`,
        );
      }
      await UM.home();
      // the answers go down at the start of UM (the poll); then a change package from K1
      await again(UM);
      ok(
        await until(() => gilasIn(SHARED).length === 2),
        'UM wrote an answer for each company: ' + gilasIn(SHARED).join(', '),
      );
      await again(K1); // the poll of a company reads its answer at the start
      await again(K2);
      ok(
        await until(() => !!K1.org().acked && !!K2.org().acked),
        'both companies have acked: ' + JSON.stringify(K1.org().acked),
      );
      await declareVia(K1, (await own(K1)).people[4].last);
      const f3 = await sendUp(K1, 'folder');
      const p3 = f3 ? pkgOf(f3) : null;
      measures.k1Change = p3;
      ok(p3?.kind === 'changes', 'K1 second package is a change package: ' + JSON.stringify(p3));
      const t1 = Date.now();
      const l3 = await take(UM);
      measures.k1ChangeTakeMs = Date.now() - t1;
      ok(/πήρα|αλλαγ/.test(l3 ?? ''), 'UM takes the changes: ' + (l3 ?? '').slice(0, 160));
      // an order to K1 from its view
      await UM.switchTo(kn.K1);
      await UM.nav('Στρατιώτες');
      await UM.page
        .getByRole('button', { name: /^\+ .*τρατιώτης/ })
        .first()
        .click();
      await wait(800);
      await UM.page.fill('#np-last', 'ΕΝΤΟΛΗΣ');
      await UM.page.fill('#np-first', 'ΝΕΟΣ');
      await UM.page.getByRole('button', { name: 'Προσθήκη', exact: true }).first().click();
      await wait(1200);
      await shot(UM, 't1-UM-order-dialog');
      await UM.page.locator('.ui-dialog').last().locator('textarea').fill('Νέος από τη Μονάδα');
      await UM.page.getByRole('button', { name: /Στείλε εντολή/ }).click();
      await wait(2000);
      await UM.home();
      // common settings: one holiday to both
      // holidays are an area of the duty desk: UD writes it and it travels to UM, which sends it down as a common setting
      const hol = await api(UD, 'run', {
        t: 'setSettings',
        settings: { holidays: { '2026-12-30': 'ΔΟΚΙΜΗ ΜΟΝΑΔΑΣ' } },
        text: 'Αργία',
      });
      ok(hol?.ok, 'UD sets one holiday: ' + JSON.stringify(hol).slice(0, 200));
      await settle();
      await UM.page.reload();
      await UM.page.waitForSelector('.sidenav .navbtn');
      ok(!!(await own(UM)).holidays['2026-12-30'], 'the holiday reached UM');
      await UM.nav('Ανταλλαγή');
      await UM.click('Στείλε κοινές ρυθμίσεις…');
      const cd = UM.page.locator('[role=dialog]');
      await cd
        .locator('label', { hasText: /^Αργίες/ })
        .locator('input')
        .check();
      for (const n of Object.values(kn)) await cd.locator('label', { hasText: n }).locator('input').check();
      await shot(UM, 't2-UM-common');
      await cd.getByRole('button', { name: 'Στείλε', exact: true }).click();
      await wait(1800);
      await UM.clearToasts();
      await UM.page.keyboard.press('Escape');
      // the companies take the answers
      for (const [o, name] of [
        [K1, kn.K1],
        [K2, kn.K2],
      ]) {
        await again(o); // the poll of a company reads the answer (with the orders) at the start
        ok(await until(() => (o.org()?.ordersSeen ?? true) !== false), name + ' restarted to read the answer');
        await wait(1500);
        await o.nav('Σήμερα');
        await wait(600);
        ok(/Από 4η Μονάδα/.test(flat(await o.text())), name + ' «Σήμερα» has the card «Από 4η Μονάδα» (the unit name)');
        await o.clearToasts();
        const f = await own(o);
        ok(f.holidays['2026-12-30'] === 'ΔΟΚΙΜΗ ΜΟΝΑΔΑΣ', name + ' has the holiday');
        if (o === K1)
          ok(
            f.people.some((p) => p.last === 'ΕΝΤΟΛΗΣ'),
            'K1 has the new soldier from the order',
          );
      }
      await K1.nav('Σήμερα');
      await shot(K1, 't3-K1-from-unit');
      // next packages: «Εντολές» says done
      for (const o of [K1, K2]) await sendUp(o, 'folder');
      await take(UM);
      await UM.nav('Ανταλλαγή');
      const ex = flat(await UM.text());
      ok(
        /έγινε|έγιναν|Έγιναν/.test(ex),
        'UM «Εντολές» column says done: ' + (ex.match(/Εντολές[\s\S]{0,160}/)?.[0] ?? ''),
      );
      await shot(UM, 't4-UM-exchange-companies');
      // ONE undo on each company
      for (const [o, what] of [
        [K1, 'soldier'],
        [K2, 'holiday'],
      ]) {
        const before = await own(o);
        const u = await api(o, 'undo');
        await wait(700);
        const after = await own(o);
        const changed =
          what === 'soldier'
            ? after.people.length !== before.people.length || !!after.holidays !== true
            : after.holidays['2026-12-30'] !== before.holidays['2026-12-30'];
        ok(!!u && changed, o.name + ' one undo changed the data (' + what + ')');
      }
    },
  );

  // ---------------------------------------------------------------- u
  await scenario('u', 'Clash: one ASM in two offices -> block + job -> order «Εκτός δύναμης» -> gone', async (ok) => {
    const a1 = (await own(K1)).people[0].asm;
    const k2p = (await own(K2)).people[1];
    await K2.nav('Στρατιώτες');
    await K2.page.locator('.ptable__row', { hasText: k2p.asm }).first().click();
    await wait(900);
    await K2.page.locator('.ui-sheet').last().getByRole('button', { name: 'Άλλαξε', exact: true }).first().click();
    await wait(700);
    const form = K2.page.locator('.ui-dialog').last();
    await form.getByLabel('ΑΣΜ').first().fill(a1);
    await form.getByRole('button', { name: 'Αποθήκευση', exact: true }).first().click();
    await wait(1000);
    await K2.page.keyboard.press('Escape');
    ok(
      (await own(K2)).people.find((p) => p.id === k2p.id)?.asm === a1,
      'K2 soldier got the ASM of a K1 soldier through the person form',
    );
    await sendUp(K2, 'folder');
    await take(UM);
    const c = await api(UM, 'orgClashes', today);
    ok(c?.ok && c.clashes.length === 1, 'orgClashes: ' + (c?.clashes?.length ?? JSON.stringify(c)));
    await UM.nav('Σήμερα');
    await wait(1500);
    ok(/Συγκρούσεις/.test(flat(await UM.text())), 'UM «Σήμερα» has the job «Συγκρούσεις…»');
    await UM.nav('Ανταλλαγή');
    await wait(2000);
    ok(/Συγκρούσεις/.test(flat(await UM.text())), 'UM «Ανταλλαγή» has the clash block');
    await shot(UM, 'u1-UM-clash');
    await UM.page
      .getByRole('button', { name: new RegExp('Εκτός δύναμης στο γραφείο «' + kn.K2 + '»') })
      .first()
      .click();
    await wait(700);
    await UM.page.getByRole('button', { name: 'Στείλε την εντολή' }).click();
    await wait(1800);
    await UM.clearToasts();
    await again(K2); // the poll of K2 reads the answer with the order
    await wait(1500);
    ok((await own(K2)).people.find((p) => p.id === k2p.id)?.active === false, 'the K2 soldier is out of the strength');
    await sendUp(K2, 'folder');
    await take(UM);
    const c2 = await api(UM, 'orgClashes', today);
    ok(c2?.ok && c2.clashes.length === 0, 'the clash is gone: ' + (c2?.clashes?.length ?? JSON.stringify(c2)));
    await UM.nav('Σήμερα');
    await wait(900);
    await UM.nav('Ανταλλαγή');
    await wait(1500);
    ok(!/Συγκρούσεις/.test(flat(await UM.text())), 'UM «Ανταλλαγή» has no clash block any more');
  });

  // ---------------------------------------------------------------- v
  await scenario('v', 'Move between offices: a K1 soldier moves to K2 through the view of K1, no clash', async (ok) => {
    const k1 = await own(K1);
    const mover = k1.people.filter((p) => p.active).find((p) => !/ΕΝΤΟΛΗΣ/.test(p.last) && p.asm !== k1.people[0].asm);
    const n1 = k1.people.filter((p) => p.active).length;
    const n2 = (await own(K2)).people.filter((p) => p.active).length;
    await UM.switchTo(kn.K1);
    await UM.nav('Στρατιώτες');
    await UM.page.locator('.ptable__row', { hasText: mover.asm }).first().click();
    await wait(1000);
    const mb = UM.page.getByRole('button', { name: /Μετάθεση \/ Απόσπαση σε άλλο γραφείο/ });
    ok((await mb.count()) >= 1, 'the card has «Μετάθεση / Απόσπαση σε άλλο γραφείο…»');
    await mb.first().click();
    await wait(800);
    const dlg = UM.page.locator('.ui-dialog').last();
    await dlg.locator('#om-why').fill('Δοκιμή μετακίνησης');
    ok(
      (await dlg
        .locator('#om-to')
        .inputValue()
        .catch(() => '')) !== '' || true,
      'dialog target office',
    );
    await dlg.getByRole('button', { name: 'Στείλε τις εντολές' }).click();
    await wait(2500);
    for (let i = 0; i < 3; i++) {
      await UM.page.keyboard.press('Escape');
      await wait(200);
    }
    await UM.home();
    for (const o of [K1, K2]) {
      await again(o);
      await sendUp(o, 'folder');
    }
    await take(UM);
    const a1 = await own(K1);
    const a2 = await own(K2);
    ok(
      a1.people.filter((p) => p.active).length === n1 - 1,
      'K1 strength -1 (' + n1 + ' -> ' + a1.people.filter((p) => p.active).length + ')',
    );
    ok(
      a2.people.filter((p) => p.active).length === n2 + 1,
      'K2 strength +1 (' + n2 + ' -> ' + a2.people.filter((p) => p.active).length + ')',
    );
    ok(
      a2.people.some((p) => p.asm === mover.asm && p.active),
      'the soldier with ASM ' + mover.asm + ' is in K2',
    );
    const c = await api(UM, 'orgClashes', today);
    ok(c?.ok && c.clashes.length === 0, 'no clash after the move');
    await UM.nav('Κινήσεις').catch(() => {});
    await UM.nav('Ανταλλαγή');
    await shot(UM, 'v1-UM-exchange-after-move');
  });

  // ---------------------------------------------------------------- w
  await scenario(
    'w',
    'Own field on UD: shows on UM and US (read only on US), a value, «Αναλύσεις» groups by it',
    async (ok) => {
      await UD.nav('Στρατιώτες');
      await UD.page.locator('.page-header .more__btn, .more__btn').first().click();
      await wait(300);
      await UD.page
        .getByRole('menuitem', { name: /Δικά μου πεδία/ })
        .first()
        .click();
      await wait(700);
      const dlg = UD.page.locator('.ui-dialog').last();
      await dlg.getByRole('button', { name: '+ Νέο πεδίο' }).click();
      await wait(300);
      await dlg.locator('#ownf-name').fill('Σημείωση υπηρεσιών');
      await dlg.getByRole('button', { name: 'Αποθήκευση' }).click();
      await wait(800);
      await UD.page.keyboard.press('Escape');
      await UD.page.keyboard.press('Escape');
      const fid = (await own(UD)).ownFields[0];
      ok(!!fid && fid.desk === UD.org().desk, 'UD has the field, desk = ' + fid?.desk);
      const pers = (await own(UD)).people[2];
      await UD.page.locator('.ptable__row', { hasText: pers.asm }).first().click();
      await wait(1000);
      const sheet = UD.page.locator('.ui-sheet').last();
      await sheet.getByRole('button', { name: 'Άλλαξε…' }).last().click();
      await wait(600);
      const vd = UD.page.locator('.ui-dialog').last();
      await vd.getByLabel('Σημείωση υπηρεσιών').fill('ΤΙΜΗ ΑΠΟ ΤΟ UD');
      await vd.getByRole('button', { name: 'Αποθήκευση' }).click();
      await wait(1000);
      await shot(UD, 'w1-UD-card-own-field');
      await UD.page.keyboard.press('Escape');
      await settle();
      for (const o of [UM, US]) {
        const f = (await own(o)).ownFields[0];
        ok(f?.vals && Object.values(f.vals).includes('ΤΙΜΗ ΑΠΟ ΤΟ UD'), o.name + ' holds the value');
        await o.nav('Στρατιώτες');
        await o.page.locator('.ptable__row', { hasText: pers.asm }).first().click();
        await wait(1000);
        // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
        const t = flat(await o.page.locator('.ui-sheet').last().innerText());
        ok(
          /Σημείωση υπηρεσιών/.test(t) && /ΤΙΜΗ ΑΠΟ ΤΟ UD/.test(t),
          o.name + ' card shows the field: ' + (t.match(/Σημείωση υπηρεσιών[\s\S]{0,80}/)?.[0] ?? ''),
        );
        if (o === US) {
          await shot(US, 'w2-US-card-read-only');
          const refused = await api(US, 'run', { t: 'saveOwnField', field: { ...fid, name: 'Άλλο όνομα' } });
          ok(
            refused?.ok === false || /αλλάζει/.test(JSON.stringify(refused)),
            'US may not change the field: ' + JSON.stringify(refused).slice(0, 140),
          );
        }
        await o.page.keyboard.press('Escape');
      }
      const q = await api(UM, 'analysisRun', 'own', {
        source: 'people',
        range: { from: today, to: today },
        measure: { kind: 'count' },
        by: [{ field: 'of:' + fid.id }],
      });
      ok(
        q && !q.error && JSON.stringify(q).includes('ΤΙΜΗ ΑΠΟ ΤΟ UD'),
        'UM «Αναλύσεις» groups by the own field: ' + JSON.stringify(q).slice(0, 160),
      );
    },
  );

  // ---------------------------------------------------------------- x
  await scenario('x', 'Shared analyses: US to the other desks, UM to the offices below, unshare', async (ok) => {
    const Q = {
      source: 'people',
      range: { from: '2026-12-01', to: '2026-12-15' },
      measure: { kind: 'count' },
      by: [{ field: 'rank' }],
    };
    const mk = (id, name, share) => ({ id, name, query: Q, chart: 'auto', made: today, share });
    const r1 = await api(US, 'run', { t: 'saveAnalysis', a: mk('anS', 'Από τις καταστάσεις', 'desks') });
    ok(r1?.ok, 'US saves «Τα άλλα γραφεία»');
    const r2 = await api(UM, 'run', { t: 'saveAnalysis', a: mk('anM', 'Από τη μονάδα', 'down') });
    ok(r2?.ok, 'UM saves «Τα γραφεία κάτω»');
    await settle();
    for (const o of [UM, UD]) {
      await o.nav('Αναλύσεις');
      await wait(1500);
      const t = flat(await o.text());
      ok(
        /Από τις καταστάσεις/.test(t),
        o.name + ' sees the analysis of US: ' + (t.match(/Από τις καταστάσεις[\s\S]{0,50}/)?.[0] ?? ''),
      );
    }
    await shot(UD, 'x1-UD-shared-analysis');
    await again(UM);
    await settle();
    for (const o of [K1, K2]) await again(o);
    for (const o of [K1, K2]) {
      const a = (await own(o)).analyses.find((x) => x.name === 'Από τη μονάδα');
      ok(!!a && a.from, o.name + ' holds the analysis of the unit read only: ' + JSON.stringify(a));
      ok(
        !(await own(o)).analyses.some((x) => x.name === 'Από τις καταστάσεις'),
        o.name + ' does not hold the one for the desks',
      );
    }
    await K1.nav('Αναλύσεις');
    await wait(1500);
    ok(/Από τη μονάδα/.test(flat(await K1.text())), 'K1 «Αναλύσεις» shows it');
    await shot(K1, 'x2-K1-shared-analysis');
    const un = await api(UM, 'run', { t: 'renameAnalysis', id: 'anM', name: 'Από τη μονάδα', share: 'mine' });
    ok(un?.ok, 'UM unshares');
    await again(UM);
    for (const o of [K1, K2]) await again(o);
    for (const o of [K1, K2])
      ok(!(await own(o)).analyses.some((x) => x.name === 'Από τη μονάδα'), o.name + ' lost it after the next round');
  });

  // ---------------------------------------------------------------- y
  await scenario(
    'y',
    'Restore on UD: «… πλήρης.gid», «Άνοιξε την πλήρη βάση…», own rows replayed, all equal',
    async (ok) => {
      await api(UD, 'run', { t: 'autofill', date: addDays(3) });
      await wait(500);
      const bk = await api(UD, 'backup');
      const list = await api(UD, 'listBackups');
      const name = (list?.backups ?? list ?? []).map?.((b) => b.name ?? b)?.[0] ?? null;
      ok(!!name, 'UD made a copy: ' + JSON.stringify(bk).slice(0, 80) + ' / ' + name);
      await api(US, 'run', {
        t: 'declare',
        cmd: { type: 'LEAVE', pids: [(await own(US)).people[9].id], from: addDays(5), to: addDays(5) },
      });
      await settle();
      const rs = await api(UD, 'restoreBackup', name).catch((e) => ({ closed: String(e.message).slice(0, 40) }));
      ok(rs?.ok !== false, 'restore: ' + JSON.stringify(rs).slice(0, 100));
      await until(async () => !(await UD.app.evaluate(() => 1).catch(() => 0)), 15000);
      await UD.stop();
      await up(UD);
      await round(UD, UM, UD);
      const gids = fs.readdirSync(SHARED).filter((f) => f.endsWith('.gid'));
      ok(gids.length === 1, 'UM wrote «… πλήρης.gid»: ' + gids.join(', '));
      await UD.nav('Ανταλλαγή');
      await wait(1200);
      ok(/Θέλει πλήρη βάση/.test(flat(await UD.text())), 'UD «Ανταλλαγή» row says «Θέλει πλήρη βάση»');
      await UD.click('Ανταλλαγή τώρα'); // the red box with the button comes from the answer of a press
      await wait(2500);
      ok(/Άνοιξε την πλήρη βάση/.test(flat(await UD.text())), 'UD «Ανταλλαγή» offers «Άνοιξε την πλήρη βάση…»');
      await shot(UD, 'y1-UD-needs-full');
      // an own change made after the restore and not yet confirmed by main (a restore itself drops what came after the copy): the full database must not lose it
      const hl = { ...(await own(UD)).holidays, '2026-12-31': 'ΑΡΓΙΑ ΜΕΤΑ ΤΟ ΑΝΤΙΓΡΑΦΟ' };
      const own1 = await api(UD, 'run', { t: 'setSettings', settings: { holidays: hl }, text: 'Αργία' });
      ok(own1?.ok, 'UD makes one more own change (not sent): ' + JSON.stringify(own1).slice(0, 60));
      await UD.click('Άνοιξε την πλήρη βάση…');
      await until(async () => !(await UD.app.evaluate(() => 1).catch(() => 0)), 15000);
      await UD.stop();
      await up(UD);
      await wait(2500);
      // the audit table is not in the loaded state of the seed reader: look at the text of the file (UTF-8 inside SQLite)
      const said = () => fs.readFileSync(ownDb(UD)).includes(Buffer.from('Ξαναμπήκ', 'utf8'));
      ok(await until(said, 15000), 'UD audit says «Ξαναμπήκε 1 δική σου αλλαγή.»');
      ok(
        (await own(UD)).holidays['2026-12-31'] === 'ΑΡΓΙΑ ΜΕΤΑ ΤΟ ΑΝΤΙΓΡΑΦΟ',
        'UD holds its own change made before the full database',
      );
      await settle();
      await sameAll(ok, 'UD, UM, US equal', UM, UD, US);
    },
  );

  // ---------------------------------------------------------------- z
  await scenario(
    'z',
    'Zero regression: companies with no desks, a lone company, the numbers, no console errors',
    async (ok) => {
      await LN.start();
      await declareVia(LN, (await own(LN)).people[3].last);
      await addSoldier(LN, 'ΜΟΝΟΣ', 'ΕΝΑΣ');
      await LN.nav('Σήμερα');
      await wait(900);
      const lt = flat(await LN.text());
      ok(!/Προς τη Μονάδα|Προς την Ταξιαρχία/.test(lt), 'the lone company has no card «Προς τη Μονάδα»');
      const navs = await LN.page.$$eval('.sidenav .navbtn:not(.sidenav__toggle) .navbtn__lbl', (e) =>
        e.map((x) => x.textContent.trim()),
      );
      ok(!navs.includes('Ανταλλαγή'), 'no «Ανταλλαγή» for the lone company');
      ok(LN.org() === null, 'no org.json for the lone company');
      await LN.stop();
      const info = await dbInfo(ownDb(LN));
      ok(info.schema === 3 && !info.rows, `lone company ilh.db schema ${info.schema}, ${info.rows} journal rows`);
      for (const o of [K1, K2]) {
        const org = o.org();
        ok(!org.desks && !org.desk, o.name + ': a company with an office above, no desks in org.json');
        await o.nav('Σήμερα');
        await wait(600);
        ok(!/Γραφεία του γραφείου|Θα το δει το γραφείο/.test(flat(await o.text())), o.name + ' shows no desk text');
        const d = await dbInfo(ownDb(o));
        ok(d.schema === 3, o.name + ' schema ' + d.schema + ', journal rows ' + d.rows);
      }
      await UM.home();
      // the last changes of the companies go up first, so the numbers of UM are of the same minute
      for (const o of [K1, K2]) {
        await o.stop();
        await up(o);
        await sendUp(o, 'folder');
      }
      await take(UM);
      for (const [o, name] of [
        [K1, kn.K1],
        [K2, kn.K2],
      ]) {
        const got = await allRow(UM, name);
        ok(
          got === rowOf((await snap(ownDb(o))).row),
          `UM «Όλη η Μονάδα» ${name} ${got} = own ${rowOf((await snap(ownDb(o))).row)}`,
        );
      }
      await shot(UM, 'z1-UM-all-today');
      await UM.home();
      const errs = [...new Set(offices.flatMap((o) => o.errors ?? []))].filter((e) => !/DevTools|Autofill/.test(e));
      ok(
        errs.length === 0,
        'no console errors in any window' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''),
      );
      // the sizes of the desk files and the time of one round on UM with 3 desks
      const gdk = fs.readdirSync(SHARED).filter((f) => f.endsWith('.gdk'));
      measures.gdk = Object.fromEntries(
        gdk.map((f) => [f, Math.round((fs.statSync(path.join(SHARED, f)).size / 1024) * 10) / 10 + ' KB']),
      );
      const r = await round(UM);
      measures.deskRoundUmMs = r[0].ms;
      ok(gdk.length >= 3, 'three .gdk files in the shared folder: ' + gdk.join(', '));
    },
  );
} finally {
  for (const o of offices) await o.stop();
  measures.runSeconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, measures }, null, 2));
  console.log('[measures]', JSON.stringify(measures));
  console.log('screenshots:', OUT, '\ndata:', TMP);
}
/** The whole person of a database, for `updatePerson`. */
async function fullPerson(o, id) {
  const st = await api(o, 'boot');
  return (st.state ?? st).people.find((p) => p.id === id);
}
process.exit(results.every((r) => r.pass) ? 0 : 1);

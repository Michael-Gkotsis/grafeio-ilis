// Test by use of «all data on a form» in the BUILT app, for a company alone. Dev only, not in CI. Made-up data only.
//   Run: npm run build && PLAYWRIGHT=<playwright> xvfb-run -a node bench/all-data-e2e.mjs --out <folder>
//   `ONLY="A C"` runs those scenarios only. Exit 1 on a FAIL.
// A: every kind of list through the form page, the made .xlsx against the app's state and the page of the data.
// B: «Πίνακας με αριθμούς» against Δύναμη, ΗΚΑΙ, Οπλισμός. C: a period column against «Αναλύσεις». D: the same list on
// a user's own file. G: a company with nothing below has no choice of offices. H: a closed function is not offered.
import { Office, offices, results, scenario, wait } from './levels-kit.mjs';
import * as kit from './all-data-kit.mjs';
import { LISTS, active, addDays, assetsOf, pageText, plain } from './all-data-lists.mjs';
import { analyses, grid, view } from './tableview-kit.mjs';

const ONLY = (process.env.ONLY || '').split(/\s+/).filter(Boolean);
const run = (id, title, fn) => (!ONLY.length || ONLY.includes(id) ? scenario(id, title, fn) : null);
const { api, stateOf, today, dataRows, allText } = kit;

const C = new Office('company');

// the names the choices really have on the screen (the script reads them; a name it does not know is reported)
async function offered() {
  await kit.newList(C);
  await wait(500);
  const read = (sel) => C.page.$$eval(sel + ' b', (e) => e.map((x) => x.textContent.trim()));
  return { '.repkind__thing': await read('.repkind__thing'), '.repkind__tile': await read('.repkind__tile') };
}

async function madeList(l) {
  await kit.newList(C);
  await C.page
    .locator(l.sel)
    .filter({ has: C.page.getByText(l.name, { exact: true }) })
    .first()
    .click();
  await C.click(/^Επόμενο: /);
  await wait(700);
  return kit.makeFromScreen(C);
}

// the number of rows «Αναλύσεις» has for the same records (the second witness)
const anaRows = async (of) => {
  const def = { v: 1, row: { by: 'thing', of }, cols: [], period: { k: of === 'end' ? 'ahead' : 'month', days: 30 } };
  const r = await api(C, 'tableRun', def, 'own');
  return r?.answer?.rows?.length ?? r?.rows?.length ?? null;
};
const ANA_OF = { 'Κινήσεις δύναμης': 'smove', Λήξεις: 'end', Κρεβάτια: 'bed', Φοριαμοί: 'locker' };

async function scenarioA(ok) {
  const s = await stateOf(C);
  const names = await offered();
  const all = [...names['.repkind__thing'], ...names['.repkind__tile']];
  ok(true, 'offered: ' + all.join(', '));
  const missed = all.filter((n) => n !== 'Κενός πίνακας' && !LISTS.some((l) => l.name === n));
  ok(!missed.length, 'every offered list is checked' + (missed.length ? ': not checked ' + missed.join(', ') : ''));
  const books = {};
  for (const l of LISTS) {
    if (!names[l.sel].includes(l.name)) {
      ok(false, `«${l.name}»: not offered, although the company has such records`);
      continue;
    }
    try {
      const made = await madeList(l);
      const rows = dataRows(made.book);
      books[l.name] = made;
      const text = plain(allText(made.book));
      const want = l.rows ? l.rows(s) : ANA_OF[l.name] ? await anaRows(ANA_OF[l.name]) : null;
      if (want === null)
        ok(rows.length > 0, `«${l.name}»: ${rows.length} rows (no independent count): ${rows[0]?.join(' | ') ?? ''}`);
      else
        ok(
          rows.length === want && want > 0,
          `«${l.name}»: ${rows.length} rows, expected ${want}; first: ${rows[0]?.join(' | ') ?? ''}`,
        );
      const lack = [...new Set(l.keys(s).filter(Boolean).map(plain))].filter((k) => !text.includes(k));
      if (l.keys(s).length)
        ok(
          !lack.length,
          `«${l.name}»: names / numbers of the data in the file${lack.length ? ': missing ' + lack.slice(0, 5).join(', ') : ''}`,
        );
      if (l.page) {
        const shown = await pageText(C, l.page.screen, l.page.presses);
        const not = l.page.has(s).filter((k) => k && !shown.includes(plain(k)));
        if (l.page.has(s).length)
          ok(
            !not.length,
            `«${l.name}»: the page «${l.page.screen}» shows the same${not.length ? ': not on the page ' + not.slice(0, 5).join(', ') : ''}`,
          );
      }
    } catch (e) {
      ok(false, `«${l.name}»: ${String(e.message).split('\n').slice(0, 3).join(' ').slice(0, 300)}`);
    }
  }
  const v = books['Οχήματα'];
  if (v) {
    const bad = assetsOf(s, 'vehicle').filter(
      (a) =>
        !dataRows(v.book).some((r) => r.includes(a.plate) || r.join(' ').includes(a.plate)) ||
        !dataRows(v.book)
          .find((r) => r.join(' ').includes(a.plate))
          ?.some((c) => c.replace(/\D/g, '') === String(a.km)),
    );
    ok(
      !bad.length,
      'vehicles: each row has the km of the vehicle' +
        (bad.length ? ': ' + bad.map((a) => a.plate + '=' + a.km).join(', ') : ''),
    );
  }
  if (books['Θάλαμοι']) await checkRooms(ok, books['Θάλαμοι'].book);
  for (const n of ['Οχήματα', 'Στρατιώτες', 'Θάλαμοι']) {
    if (books[n]) ok((await kit.soffice(books[n].file)) > 2000, `LibreOffice opens «${n}» and makes a PDF`);
  }
  await kit.newList(C);
  await C.shot('a-kinds');
}

/** Taken and beds of each drawn θάλαμος: the card of the page («14 / 20», «6 ελεύθερα») = the row of the file. */
async function checkRooms(ok, book) {
  const shown = await pageText(C, 'Θάλαμοι');
  for (let n = 1; n <= 3; n++) {
    const card = shown.match(new RegExp(`ΘΑΛΑΜΟΣ ${n} (\\d+) / (\\d+) (\\d+) ΕΛΕΥΘΕΡΑ`));
    const row = dataRows(book).find((r) => r[1] === 'ΘΑΛΑΜΟΣ ' + n);
    const got = row && [row[3], row[2], row[4]].join('/');
    const want = card?.slice(1, 4).join('/');
    ok(!!want && got === want, `Θάλαμος ${n}: file taken/beds/free ${got}, page ${want}`);
  }
}

// ---- B: six numbers of a value table against three pages ----
const VALS = [
  ['Δύναμη', 'str.total'],
  ['Παρόντες', 'str.present'],
  ['Απόντες', 'str.away'],
  ['ΗΚΑΙ δύναμη', 'hk.total'],
  ['ΗΚΑΙ διαθέσιμοι', 'hk.avail'],
  ['Όπλα εκτός', 'w.out'],
];
const kpis = async (screen) => {
  await C.reload();
  await C.nav(screen);
  await wait(900);
  const list = await C.page.$$eval('.ui-kpi', (e) =>
    e.map((x) => [
      x.querySelector('.ui-kpi__l')?.textContent.trim(),
      x.querySelector('.ui-kpi__n')?.textContent.trim(),
    ]),
  );
  await C.shot('b-' + (screen === 'ΗΚΑΙ' ? 'hkai' : 'strength'));
  return Object.fromEntries(list);
};
async function scenarioB(ok) {
  const strength = await kpis('Δύναμη');
  const hkai = await kpis('ΗΚΑΙ');
  await C.reload();
  await C.nav('Οπλισμός');
  await wait(900);
  const counts = await C.page.$$eval('.wcounts__f', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(
    true,
    'Δύναμη: ' + JSON.stringify(strength) + ' · ΗΚΑΙ: ' + JSON.stringify(hkai) + ' · Οπλισμός: ' + counts.join(', '),
  );
  const num = (o, re) =>
    Number(
      Object.entries(o)
        .find(([k]) => re.test(k))?.[1]
        ?.match(/\d+/)?.[0] ?? NaN,
    );
  const page = [
    num(strength, /^Δύναμη/),
    num(strength, /^Παρόντες/),
    num(strength, /^Απόντες/),
    num(hkai, /^Δύναμη/),
    num(hkai, /^Διαθέσιμοι/),
    Number(counts.find((c) => /Εκτός/.test(c))?.match(/\d+/)?.[0] ?? NaN),
  ];
  const made = await kit.makeByApi(
    C,
    { nopeople: true, vals: [{ id: 'v1' }], sig: 'none' },
    {
      kind: 'blank',
      vals: [{ id: 'v1', rows: VALS.map(([label, metric]) => ({ label, expr: [{ sign: '+', metric }] })) }],
      at: 'now',
    },
  );
  const rows = made.book[0].rows;
  VALS.forEach(([label], i) => {
    const row = rows.find((r) => r.some((c) => plain(c) === plain(label)));
    const got = Number(row?.filter((c) => c !== '').at(-1));
    ok(got === page[i], `${label}: file ${got}, page ${page[i]}`);
  });
}

// ---- C / D: «Μέρες παρών» of each soldier over 21 days, against «Αναλύσεις» and against the leaves of the state ----
const period = { k: 'range', from: addDays(today, -20), to: today };
let pageDays; // surname + name → the number on the page
async function fromPage(ok) {
  if (pageDays) return pageDays;
  const def = { v: 1, row: { by: 'person' }, cols: ['pd.present'], period };
  const saved = await api(C, 'run', {
    t: 'saveView',
    view: { id: 'vpd', name: 'Μέρες παρών δοκιμή', def, at: today, share: 'mine' },
  });
  ok(saved.ok !== false, 'the view is saved' + (saved.error ? ': ' + saved.error : ''));
  await C.reload();
  await analyses(C);
  await view(C, 'Μέρες παρών δοκιμή');
  await wait(900);
  const g = await grid(C);
  await C.shot('c-analyses');
  const at = g.heads.findIndex((h) => h.startsWith('Μέρες παρών'));
  pageDays = g.rows.map((r) => [plain(r.cells[0]), Number(r.cells[at])]);
  return pageDays;
}
// the independent witness: 21 days less the days of the absences the seed wrote
function checkByHand(ok, s, days) {
  for (const [k, away] of [
    [1, 4],
    [12, 4],
    [23, 3],
  ]) {
    const p = s.people[k];
    const got = days.find(([n]) => n.includes(plain(p.last + ' ' + p.first)))?.[1];
    ok(got === 21 - away, `${p.last} ${p.first}: ${got} days present, the state says ${21 - away}`);
  }
}
const diffs = (s, rows, days, cell) =>
  active(s).flatMap((p) => {
    const name = plain(p.last);
    const row = rows.find((r) => r.some((c) => plain(c) === name) && r.some((c) => plain(c) === plain(p.first)));
    const want = days.find(([n]) => n.includes(plain(p.last + ' ' + p.first)))?.[1];
    const got = row ? Number(cell(row)) : NaN;
    return got === want ? [] : [`${p.last}: file ${got}, page ${want}`];
  });

async function scenarioC(ok) {
  const s = await stateOf(C);
  const days = await fromPage(ok);
  ok(days.length === active(s).length, `«Αναλύσεις» has ${days.length} rows for ${active(s).length} soldiers`);
  checkByHand(ok, s, days);
  const made = await kit.makeByApi(
    C,
    {
      title: 'ΜΕΡΕΣ ΠΑΡΩΝ',
      cols: [
        { f: 'aa', h: 'Α/Α', w: 'narrow' },
        { f: 'last', h: 'ΕΠΩΝΥΜΟ', w: 'auto' },
        { f: 'first', h: 'ΟΝΟΜΑ', w: 'auto' },
        { f: 'x:pd.present', h: 'ΜΕΡΕΣ ΠΑΡΩΝ', w: 'auto', o: { per: period } },
      ],
    },
    { kind: 'people' },
  );
  const rows = dataRows(made.book);
  ok(rows.length === active(s).length, `file: ${rows.length} rows; warnings: ${made.warnings.join(' / ') || 'none'}`);
  const bad = diffs(s, rows, days, (r) => r[3]);
  ok(!bad.length, `each soldier: the number of the page${bad.length ? ': ' + bad.slice(0, 5).join('; ') : ''}`);
  ok((await kit.soffice(made.file)) > 2000, 'LibreOffice opens the list and makes a PDF');
}

async function scenarioD(ok) {
  const s = await stateOf(C);
  const days = await fromPage(ok);
  const made = await kit.makeOnOwnFile(C, await kit.ownFile(), {
    'Α/Α': { f: 'aa' },
    ΕΠΩΝΥΜΟ: { f: 'last' },
    ΟΝΟΜΑ: { f: 'first' },
    'ΜΕΡΕΣ ΠΑΡΩΝ': { f: 'x:pd.present', o: { per: period } },
  });
  const rows = made.book[0].rows;
  ok(allText(made.book).includes('ΔΙΚΟ ΜΟΥ ΧΑΡΤΙ'), 'the title of the own file stays');
  const got = dataRows(made.book);
  ok(got.length === active(s).length, `file: ${got.length} rows; warnings: ${made.warnings.join(' / ') || 'none'}`);
  const bad = diffs(s, got, days, (r) => r[3]);
  ok(!bad.length, `each soldier: the number of the page${bad.length ? ': ' + bad.slice(0, 5).join('; ') : ''}`);
  if (bad.length) ok(true, 'first rows: ' + JSON.stringify(rows.slice(0, 5)));
}

// ---- G: nothing below = no choice of offices on the form page ----
const officeWords = /από πολλά γραφεία|Από ποια γραφεία|Ένας για κάθε γραφείο/;
async function scenarioG(ok) {
  await kit.newList(C);
  ok(!officeWords.test(await C.text('body')), '«Ποιους αφορά»: no lists of many offices');
  await C.shot('g-kinds');
  for (const [sel, name] of [
    ['.repkind__thing', 'Οχήματα'],
    ['.repkind__tile', 'Στρατιώτες'],
  ]) {
    await kit.newList(C);
    await C.page
      .locator(sel)
      .filter({ has: C.page.getByText(name, { exact: true }) })
      .first()
      .click();
    for (const step of [/^Επόμενο: /, /^Επόμενο: /]) {
      await C.click(step);
      const text = await C.text('body');
      const n = await C.page.locator('.reprec__offices').count();
      ok(!n && !officeWords.test(text), `«${name}», next step: no choice of offices`);
    }
  }
}

// ---- H: «Οχήματα» closed: not offered (the data stays) ----
async function scenarioH(ok) {
  const hidden = (await stateOf(C)).settings.hide;
  const r = await api(C, 'run', { t: 'setSettings', text: 'δοκιμή', settings: { hide: ['@2', 'vehicles'] } });
  ok(r.ok !== false, 'Οχήματα closed');
  await C.reload();
  ok(!(await C.page.locator('.sidenav .navbtn', { hasText: 'Οχήματα' }).count()), 'the menu has no «Οχήματα»');
  const names = await offered();
  await C.shot('h-no-vehicles');
  ok(
    !names['.repkind__thing'].includes('Οχήματα'),
    '«Ποιους αφορά» does not offer «Οχήματα»: ' + names['.repkind__thing'].join(', '),
  );
  ok(names['.repkind__thing'].includes('Εξοδούχοι'), 'the other things stay');
  ok(assetsOf(await stateOf(C), 'vehicle').length === 5, 'the 5 vehicles stay in the data');
  await api(C, 'run', { t: 'setSettings', text: 'δοκιμή', settings: { hide: hidden } });
}

try {
  console.log('seed', JSON.stringify(await kit.seedCompany(C.data)));
  await C.start({ width: 1024, height: 768 });
  await run('A', 'every list on a form = the data of the app', scenarioA);
  await run('B', 'six numbers of a value table = the pages', scenarioB);
  await run('C', 'a period column of soldiers = «Αναλύσεις»', scenarioC);
  await run('D', 'the same list on a user’s own file', scenarioD);
  await run('G', 'nothing below: no choice of offices', scenarioG);
  await run('H', 'a closed function is not offered', scenarioH);
  const errors = offices.flatMap((o) => o.errors || []);
  if (errors.length) console.log('page errors:', errors.slice(0, 5));
} finally {
  for (const o of offices) await o.stop();
}
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length}/${results.length} scenarios PASS`);
process.exit(failed.length ? 1 : 0);

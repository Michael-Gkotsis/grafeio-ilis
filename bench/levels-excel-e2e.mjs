// End-to-end test of Phase 6 (an office with no app: the Excel form, the numbers up the tree, the Excel carrier) in the BUILT app.
// Dev only, not in CI. Fake data only. The Office class, the fake data and the scenario table are shared with the other level
// scripts (bench/levels-kit.mjs).
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/levels-excel-e2e.mjs [--out <folder for screenshots>]
// Needs python3 with openpyxl (fills the forms like a clerk) and LibreOffice (`soffice`, re-saves every file like real Excel would).
// The tree: T «Ταξιαρχία Χ» (50) < U «501 Τάγμα» (40) < K «1ος Λόχος» (30, has the app) and N «3ος Λόχος» (an office with NO app,
// added at U with `orgAddNoApp`; it has no process, only the Excel form). Plus one lone company L.
// Packages, answers and forms go through FILES (api calls with stubbed dialogs), not a shared folder.
// Prints a table and writes `<out>/results.json` (with the measures). Exit code 1 when a scenario fails.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { FILES, OUT, Office, TMP, jsonOf, offices, results, retag, scenario, wait } from './levels-kit.mjs';

const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
const athens = (ms) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' });
const dayAgo = (n) => athens(Date.now() - n * 864e5);
const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const todayD = dayAgo(0);
const flat = (t) => t.replace(/\s+/g, ' ').trim();
const sizeKb = (f) => Math.round((fs.statSync(f).size / 1024) * 10) / 10;
const measures = {};
const LO_PROFILE = 'file:///tmp/lo-prof-l65';
const PYTHON = `
import sys, json, openpyxl
cmd = sys.argv[1]
if cmd == 'state':
    wb = openpyxl.load_workbook(sys.argv[2])
    print(json.dumps({ws.title: ws.sheet_state for ws in wb.worksheets}))
elif cmd == 'fill':
    # args: in out json({"dd/mm/yyyy": [total, apo, kol, svc]})
    wb = openpyxl.load_workbook(sys.argv[2])
    ws = wb['ΔΥΝΑΜΗ']
    spec = json.loads(sys.argv[4])
    n = 0
    for row in ws.iter_rows(min_row=1):
        a = row[0].value
        key = a.strftime('%d/%m/%Y') if hasattr(a, 'strftime') else str(a).strip()
        if key in spec:
            for col, v in zip((2, 3, 4, 6), spec[key]):
                ws.cell(row=row[0].row, column=col).value = v
            n += 1
    wb.save(sys.argv[3])
    print(n)
elif cmd == 'meta':
    # args: in out key value  (the hidden sheet _ΓΛ: key in column A, value in column B)
    wb = openpyxl.load_workbook(sys.argv[2])
    ws = wb['_ΓΛ']
    for row in ws.iter_rows():
        if row[0].value == sys.argv[4]:
            row[1].value = sys.argv[5]
    wb.save(sys.argv[3])
elif cmd == 'list':
    # args: in out json([[asm, rank, last, first, state], ...])  (the sheet ΣΤΡΑΤΙΩΤΕΣ, soldiers from row 4)
    wb = openpyxl.load_workbook(sys.argv[2])
    ws = wb['ΣΤΡΑΤΙΩΤΕΣ']
    for i, r in enumerate(json.loads(sys.argv[4])):
        for c, v in enumerate(r):
            ws.cell(row=4 + i, column=c + 1).value = v
    wb.save(sys.argv[3])
elif cmd == 'text':
    wb = openpyxl.load_workbook(sys.argv[2], data_only=True)
    out = {}
    for ws in wb.worksheets:
        out[ws.title] = [[('' if c is None else str(c)) for c in r] for r in ws.iter_rows(values_only=True)]
    print(json.dumps(out, ensure_ascii=False))
`;
const pyFile = path.join(TMP, 'xl.py');
fs.writeFileSync(pyFile, PYTHON);
const py = (...a) => execFileSync('python3', ['-I', pyFile, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
const sheetStates = (f) => JSON.parse(py('state', f));
const textOf = (f) => JSON.parse(py('text', f));
function fillForm(inFile, outFile, spec) {
  return Number(py('fill', inFile, outFile, JSON.stringify(spec)));
}
let resaves = 0;
/** Re-saves a file through LibreOffice (as real Excel would write it); returns the new path and the time. */
function resave(file) {
  const dir = path.join(FILES, 'lo' + ++resaves);
  fs.mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  execFileSync(
    'soffice',
    ['--headless', `-env:UserInstallation=${LO_PROFILE}`, '--convert-to', 'xlsx', '--outdir', dir, file],
    {
      env: { ...process.env, HOME: path.join(TMP, 'lohome') },
      stdio: 'pipe',
      timeout: 180000,
    },
  );
  return { file: path.join(dir, path.basename(file)), ms: Date.now() - t0 };
}

const T = new Office('brigT');
const U = new Office('unitU');
const K = new Office('compK');
const L = new Office('lonelyL');
const N_NAME = '3ος Λόχος';
const sumsOf = (o, id) => {
  const f = path.join(o.data, 'orgs', id, 'sums.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const nIdAtU = () => U.org().children.find((c) => c.name === N_NAME)?.id;
const nIdAtT = () => T.org().below?.find((c) => c.name === N_NAME)?.id;
const daysOf = (s) => Object.keys(s?.days ?? {}).sort();

async function up(o) {
  await o.start();
  await o.app.evaluate(({ app }) => {
    app.relaunch = () => {};
  });
  await o.page.evaluate((k) => {
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    localStorage.setItem(k, JSON.stringify({ ...v, theme: 'light', density: 'normal' }));
  }, 'grafeio.prefs');
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
}
async function reload(o) {
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
}
async function take(o, file) {
  await o.home();
  await o.dlg(null, file);
  const t0 = Date.now();
  const r = await api(o, 'orgTake', 'file');
  const ms = Date.now() - t0;
  return {
    ms,
    ok: !!r?.ok,
    error: r?.error,
    text: (r?.lines ?? []).map((l) => l.text).join(' / '),
    sums: (r?.lines ?? []).map((l) => l.facts?.sums ?? 0).reduce((a, b) => a + b, 0),
    raw: r,
  };
}
/** One hop with an app: send up as a package, take, answer down, take the answer. */
async function hop(ch, pa, asExcel = false) {
  const d = path.join(FILES, ch.name + '-' + pa.name);
  fs.mkdirSync(path.join(d, 'ans'), { recursive: true });
  await ch.dlg(null, d);
  const s = await api(ch, 'orgSend', 'file', asExcel);
  if (!s?.ok) return { ok: false, error: 'send: ' + JSON.stringify(s).slice(0, 200) };
  const rec = { file: s.file, kb: sizeKb(s.file) };
  const t = await take(pa, s.file);
  Object.assign(rec, { take: t.text, takeMs: t.ms, takeOk: t.ok, takeError: t.error, sums: t.sums, raw: t.raw });
  if (!t.ok) return { ...rec, ok: false, error: 'take: ' + t.error };
  const cid = pa.org().children.find((c) => c.name === ch.org().self.name)?.id;
  await pa.dlg(null, path.join(d, 'ans'));
  const a = await api(pa, 'orgAnswer', cid, 'file');
  if (!a?.ok) return { ...rec, ok: false, error: 'answer: ' + JSON.stringify(a).slice(0, 200) };
  const t2 = await take(ch, a.file);
  return { ...rec, ok: t2.ok, error: t2.error, ansText: t2.text };
}
/** The form of N for the last `n` days at U. */
async function makeForm(name, n = 7) {
  const id = nIdAtU();
  const f = path.join(FILES, name + '.xlsx');
  await U.dlg(f);
  const t0 = Date.now();
  const r = await api(U, 'orgFormMake', id, dayAgo(n - 1), todayD);
  return { r, file: f, ms: Date.now() - t0 };
}
async function allRows(o) {
  await wait(600);
  return o.page.$$eval('.officetable__table tr', (rs) => rs.map((r) => [...r.children].map((x) => x.textContent.trim())));
}
const heads = (o) => o.page.$$eval('.officetable__table thead th', (e) => e.map((x) => x.textContent.trim()));
const numsOf = (hs, r) =>
  ['Δύναμη', 'Απόντες', 'Κωλυόμενοι', 'Διαθέσιμοι'].map((h) => r?.[hs.findIndex((x) => x.startsWith(h))]).join(',');
async function scopeTo(o, label) {
  await o.clearToasts();
  await o.page.locator('.topbar__scope button, .topbar__scope [aria-haspopup]').first().click();
  await wait(300);
  const items = o.page.getByRole('menuitem');
  const n = await items.count();
  for (let i = 0; i < n; i++) {
    // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
    if ((await items.nth(i).innerText()).split('\n')[0].trim() === label) {
      await items.nth(i).click();
      await wait(1800);
      return;
    }
  }
  throw new Error('no menu row «' + label + '»');
}
async function menuLabels(o) {
  await o.clearToasts();
  await o.page.locator('.topbar__scope button, .topbar__scope [aria-haspopup]').first().click();
  await wait(300);
  // biome-ignore lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
  const labels = await o.page.getByRole('menuitem').evaluateAll((e) => e.map((x) => x.innerText.split('\n')[0].trim()));
  await o.page.keyboard.press('Escape');
  await wait(300);
  return labels;
}

let formA;
let bDays; // the days B filled
try {
  // ---------------------------------------------------------------- set-up
  await T.seed(10, 1, 'Τ', 1);
  await U.seed(12, 1, 'Υ', 1);
  await K.seed(12, 1, 'Κ', 1);
  await L.seed(8, 1, 'Λ', 1);
  let i = 0;
  for (const o of [T, U, K, L]) await retag(o.data, String(++i));
  for (const o of [T, U, K, L]) await up(o);
  const named = [
    [T, 'Ταξιαρχία Χ', 50],
    [U, '501 Τάγμα', 40],
    [K, '1ος Λόχος', 30],
  ];
  for (const [o, name, tier] of named) {
    const r = await api(o, 'orgSet', { tier, name });
    if (!r?.ok) throw new Error('orgSet ' + name + ': ' + JSON.stringify(r));
  }
  await api(L, 'orgSet', { name: 'Λόχος μόνος' });
  for (const [ch, pa, level, tier] of [
    [U, T, 'unit', 40],
    [K, U, 'company', 30],
  ]) {
    const file = path.join(FILES, 'Πρόσκληση ' + ch.org().self.name + '.gil');
    await pa.dlg(file);
    const inv = await api(pa, 'orgInvite', ch.org().self.name, level, tier);
    if (!inv?.ok) throw new Error('orgInvite: ' + JSON.stringify(inv).slice(0, 200));
    await ch.dlg(null, file);
    const op = await api(ch, 'orgOpenInvite');
    if (!op?.ok) throw new Error('orgOpenInvite: ' + JSON.stringify(op).slice(0, 200));
  }
  const add = await api(U, 'orgAddNoApp', N_NAME);
  if (!add?.ok) throw new Error('orgAddNoApp: ' + JSON.stringify(add).slice(0, 200));
  for (const o of [T, U, K]) {
    await o.page.reload();
    await o.page.waitForSelector('.sidenav .navbtn');
    await wait(900);
  }

  // ---------------------------------------------------------------- A
  await scenario('A', 'U makes the 7-day form for N: size, time, sheets', async (ok) => {
    formA = await makeForm('formA');
    ok(formA.r?.ok, 'orgFormMake ok' + (formA.r?.ok ? '' : ': ' + JSON.stringify(formA.r).slice(0, 160)));
    ok(fs.existsSync(formA.file), 'file exists');
    const kb = sizeKb(formA.file);
    measures.formKb = kb;
    measures.formMakeMs = formA.ms;
    ok(true, `form ${kb} KB, made in ${formA.ms} ms`);
    const st = sheetStates(formA.file);
    ok(st['ΔΥΝΑΜΗ'] === 'visible', 'sheet ΔΥΝΑΜΗ is ' + st['ΔΥΝΑΜΗ']);
    ok(st['_ΓΛ'] === 'veryHidden', 'sheet _ΓΛ is ' + st['_ΓΛ']);
    const rows = textOf(formA.file)['ΔΥΝΑΜΗ'].filter((r) => /^\d\d\/\d\d\/\d{4}$/.test(r[0]));
    ok(rows.length === 7, 'the form has ' + rows.length + ' day rows: ' + rows.map((r) => r[0]).join(' '));
  });

  // ---------------------------------------------------------------- B
  await scenario('B', 'fill 3 days, re-save through LibreOffice, take at U', async (ok) => {
    bDays = [dayAgo(2), dayAgo(1), todayD];
    const spec = {
      [dmy(bDays[0])]: [40, 3, 2, 5],
      [dmy(bDays[1])]: [41, 4, 1, 6],
      [dmy(bDays[2])]: [40, 3, 2, 5],
    };
    ok(fillForm(formA.file, path.join(FILES, 'formA-filled.xlsx'), spec) === 3, '3 rows filled with openpyxl');
    const lo = resave(path.join(FILES, 'formA-filled.xlsx'));
    measures.loResaveMs = lo.ms;
    ok(fs.existsSync(lo.file), `re-saved by LibreOffice in ${lo.ms} ms, ${sizeKb(lo.file)} KB`);
    const t = await take(U, lo.file);
    measures.takeFormMs = t.ms;
    ok(t.ok, 'take ok in ' + t.ms + ' ms: ' + (t.error ?? t.text));
    ok(/3 ημερών/.test(t.text), 'the line says 3 days: ' + t.text);
    const s = sumsOf(U, nIdAtU());
    ok(JSON.stringify(daysOf(s)) === JSON.stringify([...bDays].sort()), 'sums.json days: ' + daysOf(s).join(','));
    const d = s?.days?.[todayD];
    ok(d && d.total === 40 && d.apo === 3 && d.kol === 2 && d.avail === 37, 'today row ' + JSON.stringify(d));
  });

  // ---------------------------------------------------------------- C
  await scenario('C', 'bad rows are named and not taken, good days go in', async (ok) => {
    const f = await makeForm('formC');
    ok(f.r?.ok, 'second form made');
    const good1 = dayAgo(6);
    const bad = dayAgo(5);
    const good2 = dayAgo(4);
    fillForm(f.file, path.join(FILES, 'formC-filled.xlsx'), {
      [dmy(good1)]: [30, 1, 1, 2],
      [dmy(bad)]: [10, 8, 5, 1],
      [dmy(good2)]: [31, 0, 0, 3],
    });
    const lo = resave(path.join(FILES, 'formC-filled.xlsx'));
    const t = await take(U, lo.file);
    ok(t.ok, 'take ok: ' + (t.error ?? t.text));
    ok(t.text.includes(dmy(bad)) && /δεν μπήκε|δεν μπήκαν/.test(t.text), 'the bad day is named: ' + t.text);
    ok(/2 ημερών/.test(t.text), 'the line says 2 days');
    const days = daysOf(sumsOf(U, nIdAtU()));
    ok(days.includes(good1) && days.includes(good2) && !days.includes(bad), 'sums.json days: ' + days.join(','));
    ok(days.length === 5, 'the 3 days of B are still there: ' + days.length + ' days');
  });

  // ---------------------------------------------------------------- D
  await scenario('D', 'a form for another office is refused, nothing written', async (ok) => {
    const f = await makeForm('formD');
    const filled = path.join(FILES, 'formD-filled.xlsx');
    fillForm(f.file, filled, { [dmy(dayAgo(3))]: [20, 1, 1, 1] });
    const other = path.join(FILES, 'formD-other.xlsx');
    py('meta', filled, other, 'to', 'ffffffff-0000-4000-8000-000000000000');
    const lo = resave(other);
    const before = fs.readFileSync(path.join(U.data, 'orgs', nIdAtU(), 'sums.json'), 'utf8');
    const t = await take(U, lo.file);
    const line = t.raw?.lines?.[0];
    ok(!t.ok || line?.status === 'refused', 'take refused: status ' + (t.ok ? line?.status : 'error'));
    ok(/[Ά-ώ]/.test(line?.text ?? t.error ?? ''), 'Greek reason: ' + (line?.text ?? t.error));
    const after = fs.readFileSync(path.join(U.data, 'orgs', nIdAtU(), 'sums.json'), 'utf8');
    ok(before === after, 'sums.json not changed');
  });

  // ---------------------------------------------------------------- E
  await scenario('E', 'U «Όλη η Μονάδα» shows 3ος Λόχος, no way to open it', async (ok) => {
    await reload(U); // the window reads the org file once: takes done through the api are seen after a reload
    await scopeTo(U, 'Όλη η Μονάδα');
    await U.nav('Σήμερα');
    await wait(2000);
    const hs = await heads(U);
    const rs = await allRows(U);
    const r = rs.find((x) => x[0].includes(N_NAME));
    ok(!!r, 'row «3ος Λόχος»: ' + (r ?? rs.map((x) => x[0]).join(' / ')).toString().slice(0, 100));
    ok(numsOf(hs, r) === '40,3,2,37', 'numbers of today ' + numsOf(hs, r) + ' (want 40,3,2,37)');
    const btn = await U.page
      .locator('.officetable__table tr', { hasText: N_NAME })
      .locator('.officetable__name')
      .count();
    ok(btn === 0, 'the name of the row opens nothing (' + btn + ')');
    const kRow = await U.page
      .locator('.officetable__table tr', { hasText: '1ος Λόχος' })
      .locator('.officetable__name')
      .count();
    ok(kRow === 1, 'control: the name of 1ος Λόχος opens it');
    await U.shot('E1-U-today-all');
    const labels = await menuLabels(U);
    ok(!labels.some((l) => l.includes(N_NAME)), 'the switch has no row for it: ' + labels.join(' | '));
    await U.home();
  });

  // ---------------------------------------------------------------- F
  await scenario('F', 'relay up by package: the numbers reach T, no copy', async (ok) => {
    const h1 = await hop(K, U);
    ok(h1.ok, `K→U ${h1.kb} KB: ${h1.error ?? h1.take}`);
    const h2 = await hop(U, T);
    ok(h2.ok, `U→T ${h2.kb} KB, take ${h2.takeMs} ms: ${h2.error ?? h2.take}`);
    measures.pkgUtoT = { kb: h2.kb, takeMs: h2.takeMs };
    ok(h2.sums === 1, 'T take line carries sums facts = ' + h2.sums + ': ' + h2.take);
    const j = jsonOf(h2.file);
    ok(Array.isArray(j.sums) && j.sums.length === 1, 'the package has 1 sums item');
    const b = T.org().below?.find((x) => x.name === N_NAME);
    ok(!!b && b.noApp === true, 'T below has N with noApp');
    ok(b?.last?.form === true, 'T below N last.form = ' + b?.last?.form);
    const id = nIdAtT();
    const s = sumsOf(T, id);
    ok(daysOf(s).length === 5, 'T sums.json has ' + daysOf(s).length + ' days');
    ok(!fs.existsSync(path.join(T.data, 'orgs', id, 'ilh.db')), 'T has NO ilh.db for N');
    await reload(T);
    await scopeTo(T, 'Όλη η Ταξιαρχία');
    await T.nav('Σήμερα');
    await wait(2000);
    await T.page.getByRole('button', { name: /Τα γραφεία κάτω από: 501 Τάγμα/ }).click();
    await wait(700);
    const hs = await heads(T);
    const rs = await allRows(T);
    const r = rs.find((x) => x[0].includes(N_NAME));
    ok(!!r && numsOf(hs, r).startsWith('40,'), 'T unfolded: row 3ος Λόχος ' + numsOf(hs, r));
    await T.shot('F1-T-today-all-open');
    await T.home();
    const h3 = await hop(U, T);
    ok(h3.ok, 'second package taken: ' + (h3.error ?? h3.take));
    ok(!h3.sums, 'no numbers fact on the second package (sums ' + h3.sums + '): ' + h3.take);
  });

  // ---------------------------------------------------------------- G
  await scenario('G', 'Excel carrier from U to T (T with no app); a new day of N goes with it', async (ok) => {
    const f = await makeForm('formG');
    const nd = dayAgo(3);
    fillForm(f.file, path.join(FILES, 'formG-filled.xlsx'), { [dmy(nd)]: [44, 2, 2, 4] });
    const t0 = await take(U, resave(path.join(FILES, 'formG-filled.xlsx')).file);
    ok(t0.ok && /1 μέρας/.test(t0.text), 'U took the new day: ' + (t0.error ?? t0.text));
    const idT = nIdAtT();
    const before = daysOf(sumsOf(T, idT));
    const d = path.join(FILES, 'carrier');
    fs.mkdirSync(d, { recursive: true });
    await U.dlg(null, d);
    const s = await api(U, 'orgSend', 'file', true);
    ok(s?.ok && s.file.endsWith('.xlsx'), 'carrier written: ' + (s?.file ?? JSON.stringify(s)));
    const kb = sizeKb(s.file);
    measures.carrierKb = kb;
    ok(true, `carrier ${kb} KB`);
    const tx = textOf(s.file);
    ok(
      Object.keys(tx).includes('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ') && Object.keys(tx).includes('ΗΜΕΡΕΣ'),
      'sheets: ' + Object.keys(tx).join(', '),
    );
    const all = JSON.stringify(tx);
    ok(all.includes('501 ΤΑΓΜΑ'), 'the unit name is in the readable sheets');
    const days = (tx['ΗΜΕΡΕΣ'] ?? []).filter((r) => r.some((c) => c.includes(dmy(todayD))));
    ok(days.length > 0, 'ΗΜΕΡΕΣ has a row of today: ' + JSON.stringify(days[0]));
    const st = sheetStates(s.file);
    ok(st['_ΓΛ'] === 'veryHidden', '_ΓΛ is ' + st['_ΓΛ']);
    const lo = resave(s.file);
    ok(fs.existsSync(lo.file), `re-saved through LibreOffice ${lo.ms} ms, ${sizeKb(lo.file)} KB`);
    const t = await take(T, lo.file);
    measures.carrierTakeMs = t.ms;
    ok(t.ok, `T took the re-saved carrier in ${t.ms} ms: ${t.error ?? t.text}`);
    const after = daysOf(sumsOf(T, idT));
    ok(
      after.includes(nd) && !before.includes(nd),
      `T sums.json got the new day ${nd} (${before.length} → ${after.length} days)`,
    );
    ok(t.sums === 1, 'the take line carries the numbers fact (' + t.sums + '): ' + t.text);
  });

  // ---------------------------------------------------------------- H
  await scenario('H', 'zero regression of a company', async (ok) => {
    const d = path.join(FILES, 'L-pkg');
    fs.mkdirSync(d, { recursive: true });
    // L is lone: it has no office above, so it sends nothing; K is the company with an office above
    const dk = path.join(FILES, 'K-pkg');
    fs.mkdirSync(dk, { recursive: true });
    await K.dlg(null, dk);
    const s = await api(K, 'orgSend', 'file');
    ok(s?.ok, 'K package written');
    const j = jsonOf(s.file);
    ok(!('sums' in j), 'K package has no `sums` field');
    ok(
      !(K.org().below ?? []).some((b) => b.noApp) && !(K.org().children ?? []).some((c) => c.noApp),
      'K tree has no noApp',
    );
    const h = await hop(K, U);
    ok(h.ok, 'K takes the answer of U without error: ' + (h.error ?? h.ansText));
    await L.nav('Σήμερα');
    await wait(800);
    ok(flat(await L.text()).length > 20, 'L «Σήμερα» opens');
    const labels = await L.page.$$eval('.sidenav .navbtn', (e) => e.map((x) => x.textContent.trim()));
    ok(!labels.some((l) => /Ανταλλαγή/.test(l)), 'L menu: ' + labels.join(' | '));
    const lo = L.org();
    ok(
      !lo?.parent && !(lo?.children ?? []).length && !(lo?.below ?? []).length,
      'L is still a lone company with no tree',
    );
  });

  // ---------------------------------------------------------------- I
  await scenario(
    'I',
    'L6.6: numbers and a soldier list: form, take, ΑΣΜ check, Δυναμολόγιο, choice kept',
    async (ok) => {
      const id = nIdAtU();
      const f1 = path.join(FILES, 'formI.xlsx');
      await U.dlg(f1);
      const r = await api(U, 'orgFormMake', id, dayAgo(6), todayD, true);
      ok(r?.ok, 'orgFormMake with the list ok' + (r?.ok ? '' : ': ' + JSON.stringify(r).slice(0, 160)));
      measures.formListKb = sizeKb(f1);
      const st = sheetStates(f1);
      ok(st['ΣΤΡΑΤΙΩΤΕΣ'] === 'visible' && st['ΔΥΝΑΜΗ'] === 'visible', 'sheets: ' + JSON.stringify(st));
      ok(U.org().children.find((c) => c.id === id)?.list === true, 'the choice is kept in org.json');
      const kId = U.org().children.find((c) => c.name === '1ος Λόχος')?.id;
      const m = await api(U, 'orgMirror', kId);
      const kAsm = (m?.state?.people ?? []).find((p) => p.active && p.asm)?.asm;
      ok(!!kAsm, 'a soldier of 1ος Λόχος has ΑΣΜ ' + kAsm);
      const f2 = path.join(FILES, 'formI-num.xlsx');
      fillForm(f1, f2, { [dmy(todayD)]: [3, 1, 1, 0] });
      const f3 = path.join(FILES, 'formI-filled.xlsx');
      py(
        'list',
        f2,
        f3,
        JSON.stringify([
          [kAsm, 'ΣΤΡ', 'ΔΙΠΛΟΣ', 'ΑΣΜ', 'ΠΑΡΩΝ'],
          ['0090001', 'ΣΤΡ', 'Δεύτερος', 'Δύο', 'ΑΠΩΝ'],
          ['0090002', 'ΔΕΑ', 'ΤΡΙΤΟΣ', 'ΤΡΙΑ', 'ΚΩΛΥΟΜΕΝΟΣ'],
          ['', 'ΣΤΡ', 'ΧΩΡΙΣ', 'ΑΣΜ', ''],
        ]),
      );
      const lo = resave(f3);
      const t = await take(U, lo.file);
      ok(t.ok, 'take ok in ' + t.ms + ' ms: ' + (t.error ?? t.text));
      ok(
        /Λίστα: 3 στρατιώτες/.test(t.text) && /λείπει το ΑΣΜ/.test(t.text),
        'the line names the list and the bad row: ' + t.text,
      );
      const pf = path.join(U.data, 'orgs', id, 'people.json');
      const people = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : null;
      ok(people?.rows?.length === 3, 'people.json has ' + people?.rows?.length + ' rows');
      ok(
        people?.rows?.[1]?.asm === '0090001',
        'ΑΣΜ keeps its leading zeros after LibreOffice: ' + people?.rows?.[1]?.asm,
      );
      ok(people?.rows?.[1]?.last === 'ΔΕΥΤΕΡΟΣ', 'names in capitals: ' + people?.rows?.[1]?.last);
      const c = await api(U, 'orgClashes', todayD);
      const hit = (c?.clashes ?? []).find((x) => x.rows.some((w) => w.officeName === N_NAME));
      ok(!!hit, 'orgClashes finds ΑΣΜ ' + kAsm + ' in ' + (hit?.rows ?? []).map((w) => w.officeName).join(' + '));
      await reload(U);
      await U.nav('Ανταλλαγή');
      await wait(1500);
      const tx = flat(await U.text());
      ok(/λίστα 3/.test(tx), 'the row of ' + N_NAME + ' says «λίστα 3»');
      ok(/Γραφείο χωρίς εφαρμογή: διόρθωσέ το στο επόμενο Excel/.test(tx), 'the clash row says how to fix it');
      await U.shot('I1-U-exchange-list');
      const f4 = path.join(FILES, 'formI2.xlsx');
      await U.dlg(f4);
      const r2 = await api(U, 'orgFormMake', id, dayAgo(6), todayD);
      ok(r2?.ok, 'the next form with the kept choice');
      const rows2 = (textOf(f4)['ΣΤΡΑΤΙΩΤΕΣ'] ?? []).map((x) => x[0]);
      ok(rows2.includes('0090001') && rows2.includes(kAsm), 'the next form starts with the kept list');
      const re = await api(U, 'exportRosterEach', todayD, [id]);
      ok(
        re?.ok && re.files.length === 1,
        'Δυναμολόγιο ανά λόχο for the office with no app: ' + JSON.stringify(re).slice(0, 200),
      );
      const book = re?.files?.[0] ? JSON.stringify(textOf(re.files[0])) : '';
      ok(/ΔΕΥΤΕΡΟΣ/.test(book) && /ΤΡΙΤΟΣ/.test(book), 'its Δυναμολόγιο lists the soldiers of the list');
      const f5 = path.join(FILES, 'formI3.xlsx');
      await U.dlg(f5);
      const r3 = await api(U, 'orgFormMake', id, dayAgo(6), todayD, false);
      ok(r3?.ok && !('ΣΤΡΑΤΙΩΤΕΣ' in sheetStates(f5)), 'numbers only again: no list sheet');
      ok(U.org().children.find((c2) => c2.id === id)?.list === undefined, 'the choice «Μόνο νούμερα» is kept');
    },
  );

  // ---------------------------------------------------------------- Z
  await scenario('Z', 'no page errors in any office', async (ok) => {
    for (const o of [T, U, K, L]) {
      const e = o.errors.filter((x) => !/Failed to load resource|DevTools/.test(x));
      ok(
        e.length === 0,
        `${o.name}: ${e.length} error(s)${e.length ? ': ' + e.map((x) => x.slice(0, 160)).join(' || ') : ''}`,
      );
    }
  });
} catch (e) {
  console.error('script failed:', e);
  results.push({ id: 'X', title: 'script', pass: false, notes: ['FAIL ' + String(e.stack || e).slice(0, 600)] });
  for (const o of offices) await o.shot('fail-script-' + o.name).catch(() => {});
}

for (const o of offices) await o.stop();
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, measures, ms: Date.now() }, null, 1));
console.log('\nMeasures:', JSON.stringify(measures, null, 1));
console.log('\n' + results.map((r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.title}`).join('\n'));
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(results.every((r) => r.pass) ? 0 : 1);

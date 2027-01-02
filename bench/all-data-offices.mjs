// Test by use of «all data on a form» in the BUILT app, for offices with offices below. Dev only, not in CI.
//   Run: npm run build && PLAYWRIGHT=<playwright> xvfb-run -a node bench/all-data-offices.mjs --out <folder>
// E: a unit with two companies: one table, one sheet for each office, the rows against the state of EACH company, an
// office with an old package is named. F: a brigade above the unit: a company two steps down is counted once.
// Made-up data only. Exit 1 on a FAIL.
import fs from 'fs';
import path from 'path';
import { FILES, Office, TMP, norm, offices, results, scenario, wait } from './levels-kit.mjs';
import * as kit from './all-data-kit.mjs';
import { plain } from './all-data-lists.mjs';

const { api, stateOf, today } = kit;
const BR = new Office('brigade');
const U = new Office('unit');
const A = new Office('companyA');
const B = new Office('companyB');

const addVehicles = async (o, plates) => {
  for (const p of plates) {
    const asset = { cat: 'troxofora', type: 'Φορτηγό', no: p, plate: p, state: 'ok' };
    const r = await api(o, 'run', { t: 'saveAsset', asset, date: today });
    if (!r.ok) throw new Error('vehicle: ' + r.error);
  }
};
let packs = 0;
/** `o` sends a package to a file and `above` takes it. */
async function send(o, above) {
  const dir = path.join(TMP, 'send-' + ++packs);
  fs.mkdirSync(dir);
  await o.dlg(null, dir);
  await api(o, 'orgSend', 'file');
  const pack = fs.readdirSync(dir).find((f) => f.endsWith('.gil'));
  if (!pack) throw new Error(o.name + ': no package');
  await above.dlg(null, path.join(dir, pack));
  await api(above, 'orgTake', 'file');
  await above.reload();
}
async function join(above, o, name, level) {
  const invite = path.join(FILES, name + '.gil');
  await above.dlg(invite);
  await api(above, 'orgInvite', name, level);
  await o.dlg(null, invite);
  await api(o, 'orgOpenInvite');
  await o.reload();
}

/** What an office holds, read from its own app. */
async function holds(o, name) {
  const s = await stateOf(o);
  return {
    name,
    plates: (s.assets || []).filter((a) => a.plate && !a.gone).map((a) => a.plate),
    men: s.people.filter((p) => p.active).map((p) => p.last),
  };
}

/** The form page: a list of many offices with the chosen offices ticked; `each` = one sheet for each. */
async function madeList(o, tile, each, ownOnly) {
  await kit.newList(o);
  const p = o.page;
  await p
    .locator(tile.sel)
    .filter({ has: p.getByText(tile.name, { exact: true }) })
    .first()
    .click();
  await o.click(/^Επόμενο: /);
  await wait(1000);
  // every office ticked, whatever the list starts with
  const boxes = p.locator('.reprec__offices input[type=checkbox]');
  for (let i = 0; i < (await boxes.count()); i++)
    if (!(await boxes.nth(i).isChecked())) {
      await boxes.nth(i).click();
      await wait(300);
    }
  // the boxes after «Όλα» stand in the order of the offices, the own one first
  if (ownOnly)
    for (let i = (await boxes.count()) - 1; i > 1; i--) {
      await boxes.nth(i).click();
      await wait(300);
    }
  await wait(700);
  if (each) await p.getByText('Ένας για κάθε γραφείο', { exact: true }).click();
  await wait(700);
  const made = await kit.makeFromScreen(o);
  made.toasts = norm((await o.toasts()).join(' | '));
  return made;
}
const VEHICLES = { sel: '.repkind__thing', name: 'Οχήματα' };
const SOLDIERS = { sel: '.repkind__thing', name: 'Στρατιώτες από πολλά γραφεία' };

const numbered = (sheet) => sheet.rows.filter((r) => /^\d+$/.test(r[0]) && r.slice(1).some((x) => x !== ''));
/** The rows of the file hold each item of each office exactly once, next to the name of its office. */
function onceEach(ok, what, book, all, pick, noName) {
  const rows = book.flatMap((s) => numbered(s).map((r) => ({ sheet: s.sheet, cells: r.map(plain) })));
  const total = all.reduce((n, x) => n + pick(x).length, 0);
  ok(
    rows.length === total,
    `${what}: ${rows.length} rows, the offices hold ${all.map((x) => pick(x).length).join(' + ')} = ${total}`,
  );
  const bad = all.flatMap((office) =>
    pick(office).flatMap((item) => {
      // why: a list of many offices writes «surname name» in one cell
      const hit = rows.filter((r) => r.cells.some((c) => c === plain(item) || c.startsWith(plain(item) + ' ')));
      // a list of the own office alone has no column «Γραφείο»
      const named = hit.filter(
        // why: an office two steps down is written with the one above it, «1ος ΛΟΧΟΣ (ΜΟΝΑΔΑ …)»
        (r) =>
          noName ||
          r.cells.some((c) => c === plain(office.name) || c.startsWith(plain(office.name) + ' (')) ||
          plain(r.sheet).includes(plain(office.name)),
      );
      return hit.length === 1 && named.length === 1
        ? []
        : [`${item} (${office.name}): ${hit.length} rows, ${named.length} with the office`];
    }),
  );
  ok(
    !bad.length,
    `${what}: each one once, with its office${bad.length ? ': ' + bad.slice(0, 4).join('; ') + '; first row ' + rows[0]?.cells.join(' | ') : ''}`,
  );
}

let below; // [unit, company A, company B] as their own apps have them

async function scenarioE(ok) {
  await join(U, A, '1ος Λόχος', 'company');
  await join(U, B, '2ος Λόχος', 'company');
  await send(A, U);
  await send(B, U);
  below = [await holds(U, 'Μονάδα Δοκιμής'), await holds(A, '1ος Λόχος'), await holds(B, '2ος Λόχος')];
  const veh = await madeList(U, VEHICLES);
  onceEach(ok, 'vehicles together', veh.book, below, (x) => x.plates);
  await U.shot('e-vehicles');
  const men = await madeList(U, SOLDIERS);
  onceEach(ok, 'soldiers together', men.book, below, (x) => x.men);
  const own = await madeList(U, SOLDIERS, false, true);
  onceEach(ok, 'soldiers of the own office only', own.book, below.slice(0, 1), (x) => x.men, true);
  const each = await madeList(U, VEHICLES, true);
  ok(each.book.length === 3, `one sheet for each office: ${each.book.map((s) => s.sheet).join(', ')}`);
  onceEach(ok, 'vehicles by sheet', each.book, below, (x) => x.plates);

  // the package of the 2nd company grows old: its date in the list of the unit goes back 5 days
  await U.stop();
  const file = path.join(U.data, 'org.json');
  const org = JSON.parse(fs.readFileSync(file, 'utf8'));
  const child = org.children.find((c) => c.name === '2ος Λόχος');
  const old = new Date(Date.parse(today + 'T12:00:00Z') - 5 * 86400000).toISOString().slice(0, 10);
  child.last.at = old + child.last.at.slice(10);
  fs.writeFileSync(file, JSON.stringify(org));
  await U.start();
  const late = await madeList(U, VEHICLES);
  const dm = old.slice(8) + '/' + old.slice(5, 7);
  const line = new RegExp('2ο[νς]? Λόχο.*' + dm);
  ok(line.test(late.toasts), 'the office with the old package is named: ' + late.toasts.slice(0, 300));
  onceEach(ok, 'vehicles with an old package', late.book, below, (x) => x.plates);
}

async function scenarioF(ok) {
  await api(BR, 'orgSet', { level: 'brigade', name: 'Ταξιαρχία Δοκιμής' });
  await BR.reload();
  await join(BR, U, 'Μονάδα Δοκιμής', 'unit');
  await send(U, BR);
  // the companies send again and the unit passes them on a second time: still one of each
  await send(A, U);
  await send(U, BR);
  const all = [await holds(BR, 'Ταξιαρχία Δοκιμής'), ...below];
  const veh = await madeList(BR, VEHICLES);
  await BR.shot('f-brigade');
  ok(
    true,
    'rows: ' +
      veh.book
        .flatMap(numbered)
        .map((r) => r.join('/'))
        .slice(0, 12)
        .join('; '),
  );
  onceEach(ok, 'brigade, vehicles of the whole tree', veh.book, all, (x) => x.plates);
  const men = await madeList(BR, SOLDIERS);
  onceEach(ok, 'brigade, soldiers of the whole tree', men.book, all, (x) => x.men);
}

try {
  await BR.seed(3, 0, 'Τ', 1);
  await U.seed(6, 0, 'Μ', 2);
  await A.seed(5, 0, 'Α', 1);
  await B.seed(4, 0, 'Β', 1);
  for (const o of [BR, U, A, B]) await o.start();
  await addVehicles(BR, ['ΕΣ-900']);
  await addVehicles(U, ['ΕΣ-100', 'ΕΣ-101']);
  await addVehicles(A, ['ΕΣ-200', 'ΕΣ-201', 'ΕΣ-202']);
  await addVehicles(B, ['ΕΣ-300', 'ΕΣ-301', 'ΕΣ-302', 'ΕΣ-303']);
  await api(U, 'orgSet', { level: 'unit', name: 'Μονάδα Δοκιμής' });
  await U.reload();
  await scenario('E', 'a unit with two companies: together, by sheet, sum, old package', scenarioE);
  if (process.env.ONLY !== 'E') await scenario('F', 'a brigade: a company two steps down is counted once', scenarioF);
  const errors = offices.flatMap((o) => o.errors || []);
  if (errors.length) console.log('page errors:', errors.slice(0, 5));
} finally {
  for (const o of offices) await o.stop();
}
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length}/${results.length} scenarios PASS`);
process.exit(failed.length ? 1 : 0);

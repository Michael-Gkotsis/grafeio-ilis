// Scenarios F and G of bench/rooms-levels-e2e.mjs: one office on «Αναλύσεις» and «Έντυπα». Dev only.
import path from 'path';
import { scenario, until, wait } from './levels-kit.mjs';
import { closePanel, grid, newest, openTool, panel, rowKind, xlsx } from './tableview-kit.mjs';
import { caps, dialog, disk, flat, main, office, press, rooms, tableRows } from './rooms-levels-kit.mjs';

const pick = (g, name) => g.heads.findIndex((h) => caps(h).startsWith(caps(name)));

async function coverNumbers(o) {
  await rooms(o, 'Πίνακας');
  await o.shot('F-cover');
  const [heads, ...rows] = await tableRows(o, '.cover__table');
  const of = (r, name) => r[heads.indexOf(name)];
  return new Map(rows.filter((r) => r.length > 2).map((r) => [r[0], (name) => of(r, name)]));
}
/** The screen «Θάλαμοι» against the table of the θάλαμοι, then the beds and the lockers, then the Excel of the beds. */
async function analysesF(o, note) {
  const cover = await coverNumbers(o);
  await press(o, 'Άνοιξέ το στις Αναλύσεις', main(o));
  await o.page.waitForSelector('table.tv__t');
  await wait(800);
  await o.shot('F-tv-rooms');
  const g = await grid(o);
  const pairs = [
    ['Κρεβάτια', 'Κρεβάτια'],
    ['Πιασμένα', 'Πιασμένα'],
    ['Ελεύθερα', 'Ελεύθερα'],
    ['Χωρίς κρεβάτι', 'Χωρίς κρεβάτι'],
    ['Χωρίς φορ.', 'Χωρίς φοριαμό'],
  ];
  const lines = [...g.rows.map((r) => r.cells), ['Σύνολο', ...g.end[0].slice(1)]];
  for (const line of lines) {
    const screen = cover.get(line[0]);
    const here = pairs.map(([, t]) => line[pick(g, t)]);
    const there = pairs.map(([s]) => screen?.(s));
    note(here.join() === there.join(), `${line[0]}: table ${here.join('/')} screen ${there.join('/')}`);
  }
  const total = cover.get('Σύνολο');
  const seen = {};
  for (const [kind, all, taken, word] of [
    ['bed', 'Κρεβάτια', 'Πιασμένα', 'Πιασμένο'],
    ['locker', 'Φοριαμοί', null, 'Με άτομο'],
  ]) {
    await rowKind(o, kind);
    await closePanel(o);
    await o.shot(`F-tv-${kind}`);
    const t = await grid(o);
    seen[kind] = t;
    const used = t.rows.filter((r) => r.cells[pick(t, 'Κατάσταση')] === word).length;
    note(t.rows.length === +total(all), `${kind}: ${t.rows.length} lines, screen ${total(all)}`);
    if (taken) note(used === +total(taken), `${kind}: ${used} with a man, screen ${total(taken)}`);
    else note(used > 0, `${kind}: ${used} with a man`);
  }
  await rowKind(o, 'bed');
  await closePanel(o);
  const since = Date.now() - 1000;
  await press(o, 'Αποθήκευση σε Excel');
  note(await until(() => newest(o, since), 20000), 'Excel written: ' + path.basename(newest(o, since) ?? ''));
  const sheet = xlsx(newest(o, since))[0];
  const text = sheet.rows.map((r) => r.join(' | '));
  const head = text.findIndex((r) => r.includes('ΚΡΕΒΑΤΙ') && r.includes('ΠΟΙΟΣ'));
  note(head >= 0, 'heads: ' + text[head]);
  const body = sheet.rows.slice(head + 1, head + 1 + seen.bed.rows.length);
  const want = seen.bed.rows.map((r) => r.cells.slice(0, 5).map(caps).join('|'));
  const got = body.map((r) => r.slice(0, 5).map(flat).join('|'));
  const diff = want.findIndex((w, i) => w !== got[i]);
  note(
    diff < 0,
    `${got.length} beds, CAPITALS and equal to the screen${diff < 0 ? '' : `: ${want[diff]} / ${got[diff]}`}`,
  );
}

/** «Αποθήκευση και Βγάλε» of the form page, then the new Excel. */
async function buildForm(o) {
  const since = Date.now() - 1000;
  await press(o, 'Αποθήκευση και Βγάλε');
  await wait(1500);
  const ask = o.page.locator('[role=dialog]');
  if (await ask.count()) {
    await o.shot('G-run-dialog');
    await ask
      .getByRole('button', { name: /^Βγάλε/ })
      .last()
      .click();
  }
  await until(() => newest(o, since), 20000);
  await wait(800);
  return newest(o, since);
}
/** The table of the file under the row that holds all of `heads`: `count` rows, as the columns of `heads`. */
function under(file, heads, count) {
  const rows = xlsx(file)[0].rows.map((r) => r.map(flat));
  const at = rows.findIndex((r) => heads.every((h) => r.includes(h)));
  const cols = heads.map((h) => rows[at]?.indexOf(h));
  return { at, rows: rows.slice(at + 1, at + 1 + count).map((r) => cols.map((c) => r[c] ?? '')) };
}
/** A list of beds (from «Αναλύσεις») and a list of soldiers with bed and φοριαμός (the builder of «Έντυπα»). */
/** With no saved view the page is empty: the link of «Θάλαμοι» › «Πίνακας» opens a table. */
async function openTable(o) {
  await rooms(o, 'Πίνακας');
  await press(o, 'Άνοιξέ το στις Αναλύσεις', main(o));
  await o.page.waitForSelector('table.tv__t');
}
async function formsG(o, note) {
  await openTable(o);
  await rowKind(o, 'bed');
  await closePanel(o);
  const t = await grid(o);
  await press(o, "Βάλ' το σε έντυπο…");
  await wait(600);
  await o.shot('G-to-form');
  await press(o, "Βάλ' το στο έντυπο", dialog(o));
  await wait(2000);
  await o.shot('G-beds-check');
  const beds = await buildForm(o);
  note(!!beds, 'beds form written: ' + path.basename(beds ?? ''));
  const heads = ['ΘΑΛΑΜΟΣ', 'ΚΑΤΑΣΤΑΣΗ', 'ΠΟΙΟΣ'];
  const got = under(beds, heads, t.rows.length);
  const want = t.rows.map((r) => heads.map((h) => caps(r.cells[pick(t, h)] ?? '')));
  const diff = want.findIndex((w, i) => w.join() !== got.rows[i]?.join());
  note(
    got.at >= 0 && diff < 0,
    `beds form: ${got.rows.length} lines as on the screen${diff < 0 ? '' : ` (line ${diff}: ${want[diff]} / ${got.rows[diff]})`}`,
  );
  const order = got.rows.map((r) => r[0]);
  note(
    order.join() === [...order].sort((a, b) => a.localeCompare(b, 'el', { numeric: true })).join() ||
      order.at(-1) === caps('Στελέχη Α'),
    `grouped by θάλαμος: ${[...new Set(order)].join(', ')}`,
  );

  // the soldiers: rows and columns from «Αναλύσεις», then «Βάλ' το σε έντυπο…» (the column list of «Έντυπα» has no bed yet)
  await openTable(o);
  await rowKind(o, 'Στρατιώτες');
  await openTool(o, 'cols');
  for (const name of ['Κρεβάτι', 'Φοριαμός']) {
    await panel(o).getByLabel('Βρες στήλη').fill(name);
    await wait(500);
    await panel(o)
      .locator('.tv__tick')
      .filter({ hasText: new RegExp('^' + name + '$') })
      .first()
      .locator('input')
      .check();
    await wait(600);
  }
  await o.shot('G-cols');
  await closePanel(o);
  const table = await grid(o);
  note(pick(table, 'Κρεβάτι') >= 0 && pick(table, 'Φοριαμός') >= 0, 'soldiers table heads: ' + table.heads.join(', '));
  await press(o, "Βάλ' το σε έντυπο…");
  await wait(600);
  await press(o, "Βάλ' το στο έντυπο", dialog(o));
  await wait(2000);
  await o.shot('G-men-check');
  const men = await buildForm(o);
  note(!!men, 'soldiers form written: ' + path.basename(men ?? ''));
  const d = await disk(o);
  const active = d.people.filter((p) => p.active);
  const found = under(men, ['ΚΡΕΒΑΤΙ', 'ΦΟΡΙΑΜΟΣ'], active.length);
  // a table from «Αναλύσεις» on a form writes the texts of the page: «—» for no bed
  const rows = { ...found, rows: found.rows.map((r) => r.map((c) => (c === '—' ? '' : c))) };
  const sorted = (l) => [...l].sort().join('|');
  const words = active.map((p) => d.words[p.id]);
  note(rows.at >= 0, 'heads ΚΡΕΒΑΤΙ, ΦΟΡΙΑΜΟΣ');
  note(
    sorted(rows.rows.map((r) => r[0])) === sorted(words.map((w) => caps(w.bed))),
    `${active.length} beds as «Θάλαμοι» holds them, e.g. ${rows.rows[0]?.join(' / ')}`,
  );
  note(
    sorted(rows.rows.map((r) => r[1])) === sorted(words.map((w) => caps(w.lockers))),
    'φοριαμοί as «Θάλαμοι» holds them',
  );
  const none = words.filter((w) => !w.bed).length;
  const empty = rows.rows.filter((r) => !r[0]).length;
  note(none > 0 && empty === none, `${none} with no bed, ${empty} cells with «—» and no number`);
}

export async function officePages(want) {
  let o;
  if (want('F') || want('G')) o = await office('one', {});
  if (want('F'))
    await scenario('F', '«Αναλύσεις»: θάλαμοι, κρεβάτια, φοριαμοί = «Θάλαμοι» › «Πίνακας»; Excel', (note) =>
      analysesF(o, note),
    );
  if (want('G'))
    await scenario('G', '«Έντυπα»: a list of beds by θάλαμος, soldiers with bed and φοριαμός', (note) =>
      formsG(o, note),
    );
}

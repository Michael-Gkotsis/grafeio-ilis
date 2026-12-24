// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// Shared parts of the «flex» scenarios of bench/tableview-e2e.mjs (own rows, percentages, time, charts, «Σήμερα», levels).
// Fake data only. Dev only.
import fs from 'fs';
import path from 'path';
import { OUT, wait } from './levels-kit.mjs';
import {
  api,
  caps,
  clean,
  closePanel,
  colOf,
  flat,
  grid,
  num,
  openTool,
  panel,
  pick,
  view,
  xlsx,
} from './tableview-kit.mjs';

/** One row of the menu by its exact words (`headMenu` takes the first that holds them). */
export async function menuItem(o, id, item, rowName = false) {
  const attr = rowName ? 'data-rowhead' : 'data-head';
  if (!(await o.page.locator('[role=menu]').count())) await o.page.locator(`table.tv__t [${attr}="${id}"]`).click();
  await wait(300);
  await o.page
    .locator('[role=menu] .tv__mi')
    .filter({ has: o.page.getByText(item, { exact: true }) })
    .first()
    .click();
  await wait(700);
}
export async function esc(o) {
  await o.page.keyboard.press('Escape');
  await wait(300);
}
/** The number of a cell as the page writes it, «—» = null; «12 (20,0%)» gives both numbers. */
export const nums = (t) =>
  (flat(t).match(/[+−-]?\d[\d.]*(,\d+)?/g) ?? []).map((x) =>
    Number(x.replace(/\./g, '').replace(',', '.').replace('−', '-')),
  );
export const row = (g, name) => g.rows.find((r) => r.cells[0] === name || r.cells[0].startsWith(name + ' '));
export const cell = (g, r, name) => r?.cells[colOf(g, name)];
export const endLine = (g, start = 'Σύνολο') => g.end.find((e) => e[0].startsWith(start));
/** The own rows of a table that is not turned: the lines of the class «mine». */
export const mine = (g) => g.rows.filter((r) => r.cls.includes('--mine'));
export const plain = (g) => g.rows.filter((r) => !r.cls.includes('--mine') && !r.cls.includes('--group'));

/** «+ Γραμμή» (or «+ Στήλη» of a turned table): name, kind, rows; saved. */
export async function ownRow(o, name, kind, picks) {
  await o.page.locator('table.tv__t [data-plusrow]').first().click();
  await wait(500);
  const p = panel(o);
  await p.locator('.tv__own-name').fill(name);
  await p
    .locator('.tv__own-kind')
    .filter({ has: o.page.getByText(kind, { exact: true }) })
    .click();
  await wait(300);
  if (kind === 'Διαφορά' || kind === 'Ποσοστό') {
    const word = (await p.locator('.tv__lbl', { hasText: 'Από ποιες' }).innerText()).includes('στήλες')
      ? 'στήλη'
      : 'γραμμή';
    await pick(o, 'Πρώτη ' + word, picks[0], p);
    await pick(o, 'Δεύτερη ' + word, picks[1], p);
  } else {
    for (const label of picks)
      await p
        .locator('.tv__rowticks label')
        .filter({ has: o.page.getByText(label, { exact: true }) })
        .click();
  }
  await wait(900);
}
export async function saveOwn(o, what = 'γραμμής') {
  await panel(o)
    .getByRole('button', { name: 'Αποθήκευση ' + what })
    .click();
  await wait(900);
}
/** «Δικός μου υπολογισμός»: the name, «Ποσοστό» when asked, «Βάλ' το στον πίνακα», close. */
export async function saveCalc(o, name, pct = false) {
  await wait(500);
  if (pct) await panel(o).locator('.tv__own-as').getByText('Ποσοστό', { exact: true }).click();
  await panel(o).locator('.tv__own-name').fill(name);
  await wait(900);
  await panel(o).getByRole('button', { name: "Βάλ' το στον πίνακα" }).click();
  await wait(900);
  await closePanel(o);
}
/** A calculation of two data with one sign (the first line of «+» is kept when no `op`). */
export async function newCalc(o, name, x, y, { op, pct } = {}) {
  await openTool(o, 'cols');
  await panel(o).getByRole('button', { name: '+ Δικός μου υπολογισμός' }).click();
  await wait(500);
  await pick(o, 'Στήλη 1', x, panel(o));
  await pick(o, 'Στήλη 2', y, panel(o));
  if (op) await pick(o, 'Πράξη 2', op, panel(o));
  await saveCalc(o, name, pct);
}
/**
 * The app makes no new own row any more: a saved view of `from` with rows as an older version stored them.
 * `rows` = [name, kind, names of two rows of the table of `from`]; `kind` 'sum' or 'diff'.
 */
export async function rowsView(o, from, name, rows) {
  await view(o, from);
  const g = await grid(o);
  const plainName = (r) => r.cells[0].replace(/\s*(σήμερα|αργία)$/, '').replace(/^([^\d\s]+)(\d)/, '$1 $2');
  const key = (n) => {
    const hit = g.rows.find((r) => [r.cells[0], plainName(r), r.cells[0].split(' Στρατ')[0]].includes(n));
    if (!hit) throw new Error('no row «' + n + '» in «' + from + '»: ' + g.rows.map((r) => r.cells[0]).join(', '));
    return hit.key;
  };
  const ownRows = rows.map(([label, kind, [x, y]], i) => ({
    id: 'row:e2e' + String(Date.now()).slice(-6) + i,
    name: label,
    kind,
    f: { t: 'op', op: kind === 'diff' ? 'minus' : 'plus', a: { t: 'col', id: key(x) }, b: { t: 'col', id: key(y) } },
  }));
  const boot = await api(o, 'boot');
  const views = (boot.state ?? boot).tableViews;
  const base = views.find((v) => v.name === from);
  done(
    await api(o, 'run', {
      t: 'saveView',
      view: { id: 'v-e2e-' + Date.now(), name, def: { ...base.def, ownRows }, at: base.at, share: 'mine' },
    }),
    'saveView',
  );
  await o.page.reload();
  await o.page.waitForSelector('.sidenav .navbtn');
  await wait(900);
  await o.nav('Αναλύσεις');
  await wait(900);
  await view(o, name);
}
/** «Άλλαξε» of an own row, in the folded «Στο τέλος του πίνακα» of the tab «Ποιους». */
export async function editRow(o, name) {
  await openTool(o, 'rows');
  const more = panel(o).locator('details.tv__more');
  if (!(await more.evaluate((d) => d.open))) await more.locator('summary').click();
  await panel(o)
    .getByRole('button', { name: 'Άλλαξε: ' + name })
    .click();
  await wait(700);
}
export async function saveRow(o, what = 'γραμμής') {
  await panel(o)
    .getByRole('button', { name: 'Αποθήκευση ' + what })
    .click();
  await wait(900);
  await closePanel(o);
}
export async function saveView(o, name) {
  await o.clearToasts();
  await o.page.locator('.tv__head').getByRole('button', { name: 'Αποθήκευση ως…' }).click();
  await wait(500);
  const dlg = o.page.locator('[role=dialog]');
  await dlg.locator('input[type=text], input:not([type])').first().fill(name);
  await dlg
    .getByRole('button', { name: /^Αποθήκευση/ })
    .last()
    .click();
  await wait(1000);
}
/** «Αποθήκευση σε Excel» of the page: the file, or null. */
export async function excel(o, keep) {
  await o.clearToasts();
  const since = Date.now() - 1000;
  await o.page.locator('.tv__dock').getByRole('button', { name: 'Αποθήκευση σε Excel' }).click();
  await wait(2500);
  // the file of before is kept beside as «… @ 154712.xlsx»: the new one has the plain name
  const f = newest(o, since);
  if (f && keep) fs.copyFileSync(f, path.join(OUT, keep));
  return f;
}
const clean1 = (t) => caps(t).replace(/▸|▾/g, '').trim();
/**
 * Every row, closing line and heading of the page is in the first sheet of the file (a row by its numbers, in order).
 * @returns the lines of the page that are not found
 */
export function missingIn(file, g) {
  const sheet = xlsx(file)[0].rows.map((r) => clean1(r.filter((x) => x !== '').join(' ')));
  const lines = [...g.rows, ...g.end.map((c) => ({ cells: c }))];
  const has = (text, bits) => {
    let at = 0;
    return bits.every((b) => {
      at = text.indexOf(b, at);
      if (at < 0) return false;
      at += b.length;
      return true;
    });
  };
  const lost = lines.flatMap((r) => {
    const want = r.cells
      .slice(1)
      .filter((x) => x !== '')
      .map(clean1);
    // «12 (20,0%)» is two cells of the file
    const bits = want.join(' ').replace(/[()]/g, '').split(' ').filter(Boolean);
    // a turned table and a comparison write the percentages on their own line «ΟΝΟΜΑ %»
    const pc = bits.filter((b) => b.endsWith('%') || b === 'ΜΟΝ.');
    const hit =
      sheet.some((t) => has(t, bits)) ||
      (pc.length > 0 &&
        sheet.some((t) =>
          has(
            t,
            bits.filter((b, i) => !pc.includes(b) && bits[i + 1] !== 'ΜΟΝ.'),
          ),
        ) &&
        sheet.some(
          (t) =>
            // the label of that line: «ΟΝΟΜΑ %», or the column's own name («ΠΟΣΟΣΤΟ ΠΑΡΟΝΤΩΝ»)
            /^ΠΟΣΟΣΤΟ | % /.test(t) &&
            has(
              t,
              pc.map((b) => b.replace('%', '')),
            ),
        ));
    return hit ? [] : [r.cells.join(' ')];
  });
  const heads = g.heads.filter(Boolean).filter((h) => !sheet.some((t) => t.includes(clean1(h))));
  return [...lost, ...heads.map((h) => 'heading ' + h)];
}
export const sameExcel = async (o, ok, what, keep) => {
  const g = await grid(o);
  const f = await excel(o, keep);
  const lost = f ? missingIn(f, g) : ['no file'];
  ok(
    !lost.length,
    `${what}: the Excel has every line and heading of the screen${lost.length ? '; missing ' + lost.slice(0, 3).join(' | ') : ''}`,
  );
  return f;
};
export const done = (r, what) => {
  if (!r?.ok) throw new Error(what + ': ' + JSON.stringify(r).slice(0, 200));
  return r;
};
export const declare = async (o, cmd) =>
  done(await api(o, 'run', { t: 'declare', cmd: { force: true, unlockPast: true, ...cmd } }), 'declare');
export function newest(o, since) {
  const all = fs
    .readdirSync(path.join(o.root, 'home'), { recursive: true })
    .map((f) => path.join(o.root, 'home', String(f)));
  const made = all.filter((f) => f.endsWith('.xlsx') && !f.includes(' @ ') && fs.statSync(f).mtimeMs >= since);
  return made.sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0] ?? null;
}
export { api, clean, flat, num };
/** «Εκτύπωση» of the dock: the text of the print window; the window is closed again. */
export async function printText(o, shot) {
  await o.clearToasts();
  const opened = o.app.waitForEvent('window', { timeout: 15000 });
  await o.page.locator('.tv__dock').getByRole('button', { name: 'Εκτύπωση' }).click();
  const win = await opened;
  await wait(3000);
  const text = await win.evaluate(() =>
    [document, ...[...document.querySelectorAll('iframe')].map((f) => f.contentDocument)]
      .map((d) => d?.body.innerText ?? '')
      .join(' '),
  );
  if (shot) await win.screenshot({ path: path.join(OUT, shot) });
  await o.app.evaluate(({ BrowserWindow }) => {
    for (const w of BrowserWindow.getAllWindows()
      .slice()
      .sort((x, y) => y.id - x.id)
      .slice(0, -1))
      w.close();
  });
  await wait(1500);
  return text;
}
/** «Από – Έως» of the tab «Περίοδος». */
export async function range(o, from, to) {
  await openTool(o, 'period');
  for (const [id, v] of [
    ['#dr-from', from],
    ['#dr-to', to],
  ]) {
    await panel(o).locator(id).fill(v);
    await panel(o).locator(id).press('Tab');
    await wait(600);
  }
}
/** «Χώρισε τον χρόνο» of the open tab: «Όχι», «Ανά μέρα» … */
export async function step(o, label) {
  await openTool(o, 'period');
  await panel(o).getByRole('button', { name: label, exact: true }).click();
  await wait(1100);
}

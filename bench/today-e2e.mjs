// biome-ignore-all lint/performance/useDomNodeTextContent: innerText = the visible text, as the user reads it
// End-to-end test of «Σήμερα» as widgets in the BUILT app: the tab Ρυθμίσεις › Σήμερα and the page it makes.
// Dev only, not in CI. Fake data only. The Office class is bench/levels-kit.mjs, the fake office bench/tableview-kit.mjs.
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/today-e2e.mjs [--out <folder for screenshots>]
// Exit code 1 when a scenario fails.
import { Office, offices, ownDb, require, results, scenario, wait } from './levels-kit.mjs';
import { flat, seedBig } from './tableview-kit.mjs';
import fs from 'fs';

const a = new Office('a');
const WIDE = { width: 1366, height: 768 };
const SMALL = { width: 1024, height: 768 };

/** `settings.todayPage` of the file on the disk. */
async function stored() {
  const SQL = await require('sql.js')();
  const db = new SQL.Database(fs.readFileSync(ownDb(a)));
  const [row] = db.exec("SELECT value FROM kv WHERE key = 'settings'")[0].values;
  db.close();
  return JSON.parse(row[0]).todayPage;
}
const body = async () => flat(await a.page.locator('main').innerText());
const openPage = async () => {
  await a.nav('Σήμερα');
  await wait(1200);
};
const openTab = async () => {
  await openPage();
  await a.page.locator('main').getByRole('button', { name: 'Περισσότερα', exact: true }).first().click();
  await wait(300);
  await a.page.locator('[role=menu]').getByText('Διάλεξε τι δείχνει…', { exact: true }).click();
  await a.page.locator('.twset').waitFor();
};
const tile = (id) => a.page.locator(`[data-widget="${id}"]`);
const order = () => a.page.locator('[data-widget]').evaluateAll((l) => l.map((x) => x.dataset.widget));
const inPanel = (name) => a.page.locator('.twset__panel').getByRole('button', { name, exact: true });
const press = async (l) => {
  await l.click();
  await wait(350);
};
const tick = (label) => press(a.page.locator('.twset__tick', { hasText: label }));
const wide = () => a.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

try {
  await seedBig(a.data);
  await a.start(WIDE);

  await scenario('A', 'nothing chosen: the page of always, and nothing is stored', async (ok) => {
    await openPage();
    ok((await a.page.locator('.tw').count()) === 0, 'the old page is drawn');
    await a.shot('a-page');
    await openTab();
    ok((await stored()) === undefined, 'opening the tab stores nothing');
    const ids = await order();
    ok(ids.includes('do') && ids.includes('now') && ids.includes('jobs'), ids.join(' '));
    await a.shot('a-tab');
  });

  await scenario('B', 'add, size, order and remove reach the page', async (ok) => {
    await press(a.page.getByRole('button', { name: '+ Πρόσθεσε', exact: true }));
    await press(a.page.getByRole('button', { name: 'Βάλ’ το: Υπηρεσίες σήμερα', exact: true }));
    await press(inPanel('Μεγάλο'));
    for (let k = 0; k < 20 && !(await inPanel('▲ Πιο πριν').isDisabled()); k++) await press(inPanel('▲ Πιο πριν'));
    ok((await order())[0] === 'duties', 'the new widget is first: ' + (await order()).join(' '));
    await press(tile('backs'));
    await press(inPanel('Βγάλ’ το'));
    ok(!(await order()).includes('backs'), '«Ποιοι γυρίζουν και πότε» is out of the board');
    await openPage();
    const first = flat(await a.page.locator('.tw__w').first().innerText());
    ok(/^Υπηρεσίες σήμερα/i.test(first), 'first on the page: ' + first.slice(0, 90));
    ok(!(await body()).includes('Ποιοι γυρίζουν και πότε'), 'the removed one is not on the page');
    await a.shot('b-page');
  });

  await scenario('C', 'each number and each button goes and moves by itself', async (ok) => {
    await openTab();
    await press(tile('now'));
    await tick('Κωλυόμενοι');
    await press(a.page.getByRole('button', { name: 'Πιο πριν: Απόντες', exact: true }));
    await press(tile('do'));
    const count = await a.page.locator('.twset__tick input').count();
    for (let k = 0; k < count; k++) {
      const box = a.page.locator('.twset__tick input').nth(k);
      if (!(await box.isChecked())) await press(box);
    }
    await a.shot('c-tab');
    const page = await stored();
    const now = page.w.find((w) => w.id === 'now').tiles;
    ok(!now.includes('kol') && now.indexOf('away') < now.indexOf('present'), 'numbers: ' + now.join(' '));
    ok(page.w.find((w) => w.id === 'do').tiles.length > 4, 'more than four buttons are stored');
    await openPage();
    const nowText = flat(await a.page.locator('.tw__w--tiles', { hasText: 'Παρόντες' }).innerText());
    ok(!nowText.includes('ΚΩΛΥΟΜΕΝΟΙ') && / ΑΠΟΝΤΕΣ .* ΠΑΡΟΝΤΕΣ /.test(nowText), nowText.slice(0, 120));
    ok((await wide()) <= 0, 'no scroll to the side');
    await a.shot('c-page');
  });

  await scenario('D', 'a hidden job that is urgent still shows, as one line', async (ok) => {
    await openPage();
    const before = await a.page.locator('.tw').innerText();
    await openTab();
    await press(tile('jobs'));
    const count = await a.page.locator('.twset__tick input').count();
    for (let k = 0; k < count; k++) await press(a.page.locator('.twset__tick input').nth(k));
    ok((await stored()).offJobs.length === count, `${count} kinds of jobs are off`);
    await openPage();
    const top = flat(await a.page.locator('.tw__top').innerText());
    const had = /\b(κεν|ΗΚΑΙ|Υπηρεσ)/i.test(before);
    ok(!had || top.length > 0, 'the line at the top: ' + (top || '(no urgent job today)'));
    await a.shot('d-page');
  });

  await scenario('E', 'one press of «Αναίρεση» takes back one press; a restart keeps the page', async (ok) => {
    await openTab();
    const was = await order();
    await press(tile('away'));
    await press(inPanel('Βγάλ’ το'));
    await a.page.keyboard.press('Control+z');
    await wait(700);
    ok((await order()).join() === was.join(), 'the order is the one of before');
    await wait(1500);
    await a.stop();
    await a.start(SMALL);
    await openTab();
    ok((await order()).join() === was.join(), 'the same after a restart');
    await press(tile('now'));
    ok((await a.page.locator('.twset__in .twset__panel').count()) === 1, 'at 1024 the panel is under the widget');
    ok((await wide()) <= 0, 'no scroll to the side in the tab');
    await a.shot('e-tab-1024');
    await openPage();
    ok((await wide()) <= 0, 'no scroll to the side on the page');
    await a.shot('e-page-1024');
  });

  await scenario('F', '«Όπως τα έφερε η εφαρμογή» brings the page of always', async (ok) => {
    await openTab();
    await press(a.page.getByRole('button', { name: 'Όπως τα έφερε η εφαρμογή', exact: true }));
    await wait(1500);
    ok((await stored()) === undefined, 'nothing is stored any more');
    await openPage();
    ok((await a.page.locator('.tw').count()) === 0, 'the old page is drawn');
    ok(a.errors.length === 0, 'no errors in the window ' + a.errors.slice(0, 3).join(' | '));
  });
} finally {
  for (const o of offices) await o.stop();
}
process.exitCode = results.some((r) => !r.pass) ? 1 : 0;

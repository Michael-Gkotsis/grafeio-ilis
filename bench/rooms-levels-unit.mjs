// Scenarios H and I of bench/rooms-levels-e2e.mjs: a unit and two λόχοι with their own drawings; the total, the κάτοψη of a
// λόχος read only, its papers, and the «Εντολή» that gives a bed. Dev only.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { OUT, copyDb, scenario, until, wait } from './levels-kit.mjs';
import {
  answerDown,
  api,
  bedsOf,
  childId,
  dialog,
  disk,
  flat,
  invite,
  main,
  office,
  openRoom,
  press,
  rooms,
  sendUpFile,
  tableRows,
} from './rooms-levels-kit.mjs';

export const NAMES = { u: '501 Τάγμα', k1: '1ος Λόχος', k2: '2ος Λόχος' };
export const tree = {};

/** The three offices, with the packages of the λόχοι already taken by the unit. */
export async function buildTree() {
  const u = await office('unit', { n: 12, prefix: 'Μ', cadre: 2, plans: false });
  const k1 = await office('comp1', { n: 45, prefix: 'Α' });
  const k2 = await office('comp2', { n: 33, prefix: 'Β', cadre: 4 });
  await api(u, 'orgSet', { tier: 40, name: NAMES.u });
  await u.reload();
  await invite(u, k1, NAMES.k1);
  await invite(u, k2, NAMES.k2);
  for (const k of [k1, k2]) await sendUpFile(k, u);
  await u.reload();
  Object.assign(tree, { u, k1, k2 });
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
const KEYS = ['beds', 'taken', 'free', 'noBed', 'lockers', 'shared', 'noLocker'];
const HEADS = ['Κρεβάτια', 'Πιασμένα', 'Ελεύθερα', 'Χωρίς κρεβάτι', 'Φοριαμοί', 'Κοινοί', 'Χωρίς φορ.'];

async function totalH(note) {
  const { u, k1, k2 } = tree;
  const own = { [NAMES.k1]: await disk(k1), [NAMES.k2]: await disk(k2) };
  await u.switchTo('Όλη η Μονάδα');
  await rooms(u, 'Πίνακας');
  await u.shot('H-total');
  let [heads, ...rows] = await tableRows(u, '.cover__table');
  const line = (name) => rows.find((r) => r[0].replace(/^[▸▾]\s*/, '').startsWith(name));
  const at = (r, h) => +r?.[heads.indexOf(h)];
  for (const [name, d] of Object.entries(own)) {
    const here = HEADS.map((h) => at(line(name), h));
    const there = KEYS.map((k) => d.cover.total.all[k]);
    note(here.join() === there.join(), `${name}: total ${here.join('/')}, the office itself ${there.join('/')}`);
  }
  const both = KEYS.map((k) => sum(Object.values(own).map((d) => d.cover.total.all[k])));
  const total = HEADS.map((h) => at(line('Σύνολο'), h));
  note(total.join() === both.join(), `Σύνολο ${total.join('/')} = the sum of the two ${both.join('/')}`);
  // ▸ of a λόχος: one line for each θάλαμος, with the numbers of the λόχος
  await main(u)
    .getByRole('button', { name: 'Οι θάλαμοι: ' + NAMES.k1 })
    .click();
  await wait(600);
  await u.shot('H-total-open');
  [heads, ...rows] = await tableRows(u, '.cover__table');
  for (const r of own[NAMES.k1].cover.rows) {
    const got = HEADS.map((h) => at(line(r.name), h));
    note(got.join() === KEYS.map((k) => r[k]).join(), `${r.name}: ${got.join('/')}`);
  }
}

async function openH(note) {
  const { u, k1 } = tree;
  const before = fs.statSync(copyDb(u, childId(u, k1))).mtimeMs;
  await main(u).locator('.cover__table .rooms__link', { hasText: 'Θάλαμος 1' }).first().click();
  await wait(1200);
  await u.shot('H-room');
  const text = flat(await u.text());
  note(
    /Θάλαμος 1/.test(text) && (await main(u).locator('[data-plan-place]').count()) > 10,
    'the κάτοψη of θάλαμος 1 shows',
  );
  // «Μοίρασε όσους λείπουν» stays: from the view of one office below it goes as an «Εντολή» (step 7 C)
  for (const b of ['Σχεδίαση', 'Περισσότερα'])
    note(!(await main(u).getByRole('button', { name: b }).count()), `read only: no «${b}»`);
  const d = await disk(k1);
  const man = d.people.find((p) => d.words[p.id].bed);
  note(text.includes(man.last), `the names are those of ${NAMES.k1}: ${man.last}`);
  // the papers of that θάλαμος
  await press(u, 'Εκτύπωση…');
  await wait(2500);
  await u.shot('H-print-room');
  const pdf = path.join(OUT, 'H-room.pdf');
  fs.rmSync(pdf, { force: true });
  await u.dlg(pdf);
  await press(u, 'PDF');
  note(await until(() => fs.existsSync(pdf) && fs.statSync(pdf).size > 1000, 20000), 'PDF of the λόχος θάλαμος');
  const words = fs.existsSync(pdf) ? execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' }) : '';
  note(words.includes(man.last.toUpperCase()), `the PDF names ${man.last}`);
  const since = Date.now() - 1000;
  await press(u, 'Excel');
  const books = () =>
    execFileSync('find', [path.join(u.root, 'home'), '-name', '*.xlsx', '-newermt', '@' + since / 1000], {
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  note(
    await until(() => books().length, 20000),
    'Excel: ' +
      books()
        .map((f) => path.basename(f))
        .join(', '),
  );
  await u.page.keyboard.press('Escape');
  await wait(500);
  note(fs.statSync(copyDb(u, childId(u, k1))).mtimeMs === before, 'the copy of the λόχος was not written');
}

// ── I ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The free beds of a θάλαμος of the drawing, as {item, slot, key}. */
const freeBeds = (d, room) =>
  d.plans
    .filter((p) => p.kind === 's' && p.room === room)
    .flatMap((p) =>
      p.items
        .filter((i) => !i.k.startsWith('lock'))
        .flatMap((i) =>
          (i.slots ?? []).flatMap((x, k) =>
            x.who?.length || x.st ? [] : [{ item: i.id, slot: k, key: `${p.id}:${i.id}:${k}` }],
          ),
        ),
    );

/** Presses the place on the drawing and picks the man in the side column. */
async function giveOnScreen(o, bed, man) {
  await main(o).locator(`[data-plan-item="${bed.item}"] [data-plan-place="${bed.slot}"]`).first().click();
  await wait(500);
  await main(o).locator(`.rooms__pick .rooms__person[data-who="p:${man.id}"]`).first().click();
  await wait(800);
}
/** The unit, in the view of the λόχος, gives the bed as an «Εντολή». */
async function orderBed(bed, man, why, note) {
  const { u } = tree;
  await u.switchTo(NAMES.k1);
  await rooms(u);
  await openRoom(u, 'Θάλαμος 1');
  await giveOnScreen(u, bed, man);
  const win = dialog(u);
  note((await win.locator('#od-why').count()) === 1, `«Εντολή» window opens for ${man.last}`);
  await win.locator('#od-why').fill(why);
  await u.shot('I-order-' + why.length);
  await press(u, 'Στείλε εντολή', win);
  await wait(1200);
  // packages and answers are the own office's work: back from the view of the λόχος
  await u.switchTo('\\(εδώ\\)');
}

async function orderI(note) {
  const { u, k1 } = tree;
  const start = await disk(k1);
  const loose = start.people.filter((p) => !start.words[p.id].bed);
  const [a, b, c] = loose;
  const [bedA, bedB] = freeBeds(start, 1);
  const before = fs.statSync(copyDb(u, childId(u, k1))).mtimeMs;
  await orderBed(bedA, a, 'Να κοιμάται στον 1', note);
  note(fs.statSync(copyDb(u, childId(u, k1))).mtimeMs === before, 'the copy in the unit did not change');
  note((await disk(u)).ordersOut.length === 1, 'the unit keeps 1 order');
  const took = await answerDown(u, k1);
  await k1.reload();
  let d = await disk(k1);
  note(bedsOf(d).get('p:' + a.id) === bedA.key, `${a.last} lies on the ordered bed (${took})`);
  await k1.nav('Σήμερα');
  await wait(800);
  await k1.shot('I-today');
  // one undo takes the whole order back
  await k1.clearToasts();
  await k1.page.keyboard.press('Control+z');
  await wait(800);
  d = await disk(k1);
  note(!bedsOf(d).get('p:' + a.id) && !d.ordersIn.length, `one undo: ${a.last} has no bed again`);

  // a second order whose bed the λόχος gives to another man before the answer arrives
  await orderBed(bedB, b, 'Να κοιμάται εκεί', note);
  await rooms(k1);
  await openRoom(k1, 'Θάλαμος 1');
  await giveOnScreen(k1, bedB, c);
  d = await disk(k1);
  note(bedsOf(d).get('p:' + c.id) === bedB.key, `the λόχος gives that bed to ${c.last}`);
  await answerDown(u, k1);
  await k1.reload();
  d = await disk(k1);
  const line = d.ordersIn.find((l) => !l.ok);
  note(!!line?.why && /[Α-ω]/.test(line.why), `not done, says why: ${line?.why}`);
  note(
    bedsOf(d).get('p:' + c.id) === bedB.key && !bedsOf(d).get('p:' + b.id),
    `${c.last} keeps the bed, ${b.last} has none`,
  );
  console.log(`  (${a.last} after the undo: ${bedsOf(d).get('p:' + a.id) ? 'on the bed again' : 'no bed'})`);
  await k1.nav('Σήμερα');
  await wait(800);
  await k1.shot('I-today-failed');
  note(flat(await k1.text()).includes('Δεν έγινε'), '«Σήμερα» says «Δεν έγινε»');
}

export async function unitScenarios(want) {
  if (!want('H') && !want('I')) return;
  await buildTree();
  await scenario(
    'H',
    'unit of two λόχοι: total coverage = the sum; κάτοψη of a λόχος read only; its papers',
    async (note) => {
      await totalH(note);
      await openH(note);
    },
  );
  if (want('I'))
    await scenario('I', 'a bed given from the unit goes as «Εντολή»; one undo; one that cannot be done', orderI);
}

// Test by use of the θάλαμοι in the BUILT Electron app. Dev only, not in CI, made-up data only.
//   Run: npm run build && PLAYWRIGHT=/opt/node-tools/node_modules/playwright xvfb-run -a node bench/rooms-e2e.mjs [--out <folder>]
// One office (45 soldiers in 3 θάλαμοι, 6 στελέχη) with the drawings of the browser mode; everything else goes through the screen.
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';
import { Office, OUT, TMP, require, results, scenario, until, wait } from './levels-kit.mjs';

const seedJs = path.join(TMP, 'seed-rooms.cjs');
await build({
  stdin: {
    contents: `
      import { Store } from './src/main/db';
      import { emptyState } from './src/shared/domain';
      import { fakePeople } from './test/fixtures';
      import { mockRoomPlans, withMockPeople } from './src/renderer/shared/api/roomPlansMock';
      const WASM = require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm');
      const open = async (dir) => { const s = new Store(dir, WASM); await s.open(); return s; };
      export async function seedRooms(dir) {
        const s = await open(dir);
        const st = emptyState();
        st.people = fakePeople(45).map((p, i) => ({ ...p, room: (i % 3) + 1 }));
        st.settings = { ...st.settings, mode: 'unit', rooms: { n: 4, per: 2 } };
        st.cadreList = Array.from({ length: 6 }, (_, i) => ({ id: 'c' + i, rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΣΤΕΛΕΧΟΣ' + 'ΑΒΓΔΕΖ'[i], first: 'Α', active: true }));
        st.roomPlans = withMockPeople(mockRoomPlans(st), st);
        s.commit(st); s.flush(); s.close();
      }
      export async function plansOf(dir) {
        const s = await open(dir);
        const { roomPlans, cadreList, people } = s.state;
        s.close();
        return { roomPlans, cadreList, people };
      }`,
    resolveDir: path.resolve('.'),
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: seedJs,
  logLevel: 'error',
  external: ['electron'],
});
const { seedRooms, plansOf } = require(seedJs);
const o = new Office('rooms');
await seedRooms(o.data);
await o.start({ width: 1366, height: 698 });
const pg = o.page;
const press = async (name, root = pg) => {
  await root.getByRole('button', { name, exact: true }).first().click();
  await wait(500);
};
const books = () =>
  execFileSync('find', [o.root, '-name', '*.xlsx', '-not', '-path', '*/templates/*'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
/** What is on the disk now (a copy is read, the app writes after a moment). */
const disk = async () => {
  await wait(1500);
  const dir = fs.mkdtempSync(path.join(TMP, 'look-'));
  fs.copyFileSync(path.join(o.data, 'ilh.db'), path.join(dir, 'ilh.db'));
  return plansOf(dir);
};
const whoOn = (d) =>
  (d.roomPlans ?? []).flatMap((p) =>
    p.items.flatMap((i) => (i.slots ?? []).flatMap((x) => (x.who ?? []).map((w) => ({ plan: p, item: i, w })))),
  );

await scenario('A', 'papers: each kind as Excel and PDF', async (note) => {
  await o.nav('Θάλαμοι');
  for (const [kind, tab] of [
    ['plan', 'Κάτοψη'],
    ['cover', 'Κάλυψη'],
    ['labels', 'Καρτελάκια'],
  ]) {
    await press('Εκτύπωση…');
    await press(tab);
    await wait(2500);
    await o.shot('print-' + kind);
    const file = path.join(OUT, `${kind}.pdf`);
    fs.rmSync(file, { force: true });
    await o.dlg(file);
    await press('PDF');
    note(await until(() => fs.existsSync(file) && fs.statSync(file).size > 1000, 20000), `${kind}.pdf`);
    // the Excel goes to the folder of the papers, with no question
    const before = books().length;
    await press('Excel');
    note(await until(() => books().length > before, 20000), 'Excel: ' + path.basename(books().at(-1) ?? ''));
    await pg.keyboard.press('Escape');
    await wait(400);
  }
  const text = execFileSync('pdftotext', ['-layout', path.join(OUT, 'cover.pdf'), '-'], { encoding: 'utf8' });
  note(/ΣΥΝΟΛΟ/.test(text), 'the coverage PDF has its total');
});

const main = pg.locator('.main');
const dialog = pg.locator('[role=dialog]');
const bedsOf = (d, who) =>
  whoOn(d)
    .filter((x) => x.w === who && !x.item.k.startsWith('lock'))
    .map((x) => x.plan.name ?? String(x.plan.room));
const freeBed = () => main.locator('[data-plan-place]').filter({ hasText: 'ελεύθερο' }).first();

/** Opens the list «Σε άλλον θάλαμο…» and gives its rows. */
const otherRooms = async () => {
  await main.getByLabel('Σε άλλον θάλαμο').click();
  await wait(300);
  return pg.getByRole('option');
};

await scenario('B', 'a new θάλαμος of στελέχη: name, ready layout, save', async (note) => {
  await o.clearToasts();
  await o.nav('Θάλαμοι');
  await press('Στελέχη', main);
  await press('+ Νέος θάλαμος στελεχών', main);
  await press('Σχεδίασέ τον', dialog);
  // a new empty θάλαμος opens with the ready layouts
  await press("Βάλ' την", dialog);
  await o.shot('cadre-draw');
  await press('Αποθήκευση', main);
  await wait(600);
  await o.shot('cadre-room');
  const d = await disk();
  const plan = d.roomPlans.find((p) => p.kind === 'c');
  note(!!plan && plan.items.length > 2, `saved: ${plan?.name}, ${plan?.items.length} pieces`);
});

await scenario('C', 'a στέλεχος gets a bed, moves, takes a φοριαμός of the soldiers, undo', async (note) => {
  await freeBed().click();
  await wait(400);
  await o.shot('cadre-bed');
  await main.locator('[data-who^="c:"]').first().click();
  await wait(600);
  let d = await disk();
  const first = whoOn(d).find((x) => x.w.startsWith('c:'));
  note(!!first && first.plan.kind === 'c', `bed of ${first?.w}: ${first?.item.no}`);
  await o.shot('cadre-in-bed');
  const who = first.w;
  await press('Φοριαμοί…', main);
  const rooms = (await otherRooms()).filter({ hasText: /\(/ });
  const names = await rooms.allInnerTexts();
  note(names.length === 3, 'rooms to go: ' + names.join(' | '));
  await rooms.first().click();
  await wait(700);
  await o.shot('cadre-lock-mode');
  await main.locator('[data-plan-place]').filter({ hasText: /^Φ/ }).last().click();
  await wait(600);
  d = await disk();
  const lock = whoOn(d).find((x) => x.w === who && x.plan.kind !== 'c');
  note(!!lock, `φοριαμός in the θάλαμος ${lock?.plan.room}`);
  await o.shot('cadre-lock');
  note(bedsOf(d, who).length === 1, 'his bed stays');
  await pg.keyboard.press('Control+z');
  await wait(600);
  d = await disk();
  note(!whoOn(d).some((x) => x.w === who && x.plan.kind !== 'c'), 'undo takes only the φοριαμός back');
});

await scenario('D', 'a soldier cannot take a bed of the στελέχη', async (note) => {
  const d0 = await disk();
  const sold = whoOn(d0).find((x) => x.w.startsWith('p:'));
  await o.nav('Θάλαμοι');
  await press('Στρατιώτες', main);
  await main.getByText('Θάλαμος 1', { exact: false }).first().click();
  await wait(700);
  const mark = main.locator('[data-plan-place]').filter({ hasNotText: 'ελεύθερο' }).first();
  await mark.click();
  await wait(400);
  await o.shot('soldier');
  await press('Άλλο κρεβάτι…', main);
  const opts = await (await otherRooms()).filter({ hasText: /\(/ }).allInnerTexts();
  note(opts.length > 0 && !opts.some((t) => /στελ/i.test(t)), 'rooms to go: ' + opts.join(' | '));
  note(!!sold, 'soldiers keep their beds');
});

await scenario('E', '«Βρες κρεβάτι» for a στέλεχος and the copy between kinds', async (note) => {
  await o.nav('Θάλαμοι');
  await press('Στελέχη', main);
  await main.locator('button').filter({ hasText: 'Στελέχη Α' }).first().click();
  await wait(700);
  await main.locator('summary').filter({ hasText: 'Μένουν έξω' }).click();
  await main.locator('.rooms__out .rooms__person').first().click();
  await wait(400);
  await o.shot('cadre-outside');
  await press('Κρεβάτι…', main);
  await freeBed().click();
  await wait(600);
  let d = await disk();
  note(whoOn(d).filter((x) => x.w.startsWith('c:')).length === 2, 'two στελέχη have a bed');
  await press('Περισσότερα', main).catch(() =>
    main
      .getByRole('button', { name: /Περισσότερα/ })
      .first()
      .click(),
  );
  await wait(300);
  await pg.getByText('Αντιγραφή σε άλλους…').click();
  await wait(400);
  await o.shot('copy');
  await dialog.locator('label, [role=checkbox]').filter({ hasText: 'Θάλαμος 4' }).first().click();
  await press('Αντιγραφή', dialog);
  await wait(600);
  d = await disk();
  const four = d.roomPlans.find((p) => p.room === 4);
  note(
    !!four && four.kind !== 'c' && !whoOn(d).some((x) => x.plan.id === four.id),
    `θάλαμος 4: ${four?.items.length} pieces, nobody in it`,
  );
});

// the Excel of each paper as the user gets it, next to the PDF
for (const f of books())
  if (/ΘΑΛΑΜ/.test(f)) fs.copyFileSync(f, path.join(OUT, path.basename(f).split(' ')[0] + '.xlsx'));
await o.stop();
if (o.errors.length) console.log('errors', o.errors.slice(0, 5));
process.exit(results.every((r) => r.pass) ? 0 : 1);

// Shared parts of bench/camp-e2e.mjs: the made-up offices (written with the app's own `Store`), the presses of the tab
// «Στρατόπεδο», a look into the database and a search for plain text in every file of an office. Dev only.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { build } from 'esbuild';
import { Office, TMP, require, until, wait } from './levels-kit.mjs';

const seedJs = path.join(TMP, 'seed-camp.cjs');
await build({
  stdin: {
    contents: `
      import { Store } from './src/main/db';
      import { emptyState } from './src/shared/domain';
      import { fakePeople } from './test/fixtures';
      import { apply } from './src/shared/commands';
      import { today, addDays } from './src/shared/dates';
      import { postsOn, twoSpans } from './src/core/duty/posts';
      import { blocksOf } from './src/core/model/settingsAccess';
      const WASM = require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm');
      const open = async (dir) => { const s = new Store(dir, WASM); await s.open(); return s; };
      const A = ['Αλ', 'Βε', 'Γι', 'Δο', 'Κα', 'Μι'];
      const B = ['ράκης', 'λίδης', 'νάκος', 'τζής', 'μόπουλος', 'βάνης', 'κούλας', 'φάκης', 'ρούτσος', 'σέλης'];
      const LAST = A.flatMap((a) => B.map((b) => a + b));
      const CD = ['Ανθστης', 'Λγος', 'ΛΧΙΑΣ'];
      /** opts: n soldiers, prefix of names, ids of own services, name of the own service, duties of the days -1..+2 */
      export async function seedCamp(dir, o = {}) {
        const { n = 48, tag = 'x', gate = 'Σκοπιά Πύλης', cadreIds = 'cd', unit = false, fill = true, offset = 0 } = o;
        const s = await open(dir);
        let st = emptyState();
        st.people = fakePeople(n).map((p, i) => ({ ...p, last: LAST[(i + offset) % LAST.length], asm: tag + p.asm, room: (i % 3) + 1 }));
        st.settings = { ...st.settings, unitKind: 'lochos', unitSaved: true, setupDone: today(), ...(unit ? { mode: 'unit' } : {}) };
        const cad = (id, name, short) => ({ id: cadreIds + id, name, short, perDay: 1, h24: true, hkCol: 'yp' });
        st.settings.cadreDuty = { groups: [{ id: 'g', name: 'Αξιωματικοί', services: [cad('a', 'ΑΥΔΜ', 'ΑΥΔΜ'), cad('b', 'Αξιωματικός Περιπόλου', 'ΑΞΠ')] }] };
        st.cadreList = CD.map((rank, i) => ({ id: 'c' + i, rank, hk: 'Λοχίες', last: ['Ζαφείρης', 'Ηλιόπουλος', 'Θεοδώρου'][i], first: 'Α', active: true }));
        let k = 0;
        const run = (cmd) => { st = apply(st, cmd, { today: today(), newId: () => tag + 'id' + ++k }).state; };
        run({ t: 'addBlock', phase: st.settings.phase, name: gate, armed: false, n: 3, hrs: '08:00-14:00' });
        run({ t: 'addPhase', name: 'Άσκηση', from: st.settings.phase });
        const ex = st.settings.phases.at(-1).id;
        run({ t: 'addBlock', phase: ex, name: 'Βάρδια Άσκησης', armed: false, n: 2, hrs: '24ωρο' });
        if (fill) for (const d of [-1, 0, 1, 2]) {
          const date = addDays(today(), d);
          run({ t: 'autofill', date });
          st.cadreDuties = [...(st.cadreDuties ?? []), { id: tag + 'cda' + d, date, svc: cadreIds + 'a', cid: 'c' + ((d + 3) % 3) }];
        }
        s.commit(st); s.flush(); s.close();
      }
      /** The database as it is: the seats, the men and, for each day, the hours of each seat. */
      export async function look(dir) {
        const s = await open(dir);
        const st = s.state; s.close();
        const days = [-1, 0, 1, 2, 3, 4].map((d) => addDays(today(), d));
        return {
          today: today(), guards: st.guards, people: st.people.map((p) => ({ id: p.id, last: p.last })), cadre: st.cadreList,
          cadreDuties: st.cadreDuties ?? [], dutyStart: st.settings.dutyStart, phase: st.settings.phase,
          posts: Object.fromEntries(days.map((d) => [d, postsOn(st.settings, d).map((p) => ({ k: p.k, block: p.of ?? p.block, label: p.short, spans: twoSpans(p) ?? [] }))])),
          blocks: Object.fromEntries(blocksOf(st.settings).map((b) => [b.name, b.id])),
        };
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
export const { seedCamp, look } = require(seedJs);

export const SIZE = { width: 1366, height: 698 };
export const CODE = 'Vigla-8841-kryfo';
export const CODE2 = 'Pyrgos-5522-neos';
export const flat = (t) => String(t).replace(/\s+/g, ' ').trim();
export const up = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('el-GR');
export const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
/** The database of the office (a copy, after the app wrote it). */
export async function disk(o) {
  await wait(1500);
  const dir = fs.mkdtempSync(path.join(TMP, 'look-'));
  fs.copyFileSync(path.join(o.data, 'ilh.db'), path.join(dir, 'ilh.db'));
  const r = await look(dir);
  fs.rmSync(dir, { recursive: true, force: true });
  return r;
}

/** Start an office; its temp files go to its own folder, so the search for leftovers sees them. */
export async function startAt(o, size = SIZE) {
  const tmp = path.join(o.root, 'tmp');
  fs.mkdirSync(tmp, { recursive: true });
  const before = process.env.TMPDIR;
  process.env.TMPDIR = tmp;
  try {
    await o.start(size);
  } finally {
    if (before === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = before;
  }
  await o.app.evaluate(({ app }) => {
    app.relaunch = () => {};
  });
  return o;
}
export async function office(name, opts) {
  const o = new Office(name);
  await seedCamp(o.data, opts);
  return startAt(o);
}

export const main = (o) => o.page.locator('.main');
export const dialog = (o) => o.page.locator('[role=dialog], [role=alertdialog]').last();
export const press = async (o, name, root = o.page) => {
  await root.getByRole('button', { name, exact: true }).first().click();
  await wait(500);
};
/** Υπηρεσίες › Στρατόπεδο. */
export async function campTab(o) {
  await o.clearToasts();
  await o.nav('Υπηρεσίες');
  await main(o).getByRole('tab', { name: 'Στρατόπεδο' }).click();
  await wait(1200);
}
export const campText = async (o) => flat(await o.text());
/** One row of the «Περισσότερα» menu of the tab (the buttons that fit are in the head). */
export async function more(o, label) {
  await main(o)
    .getByRole('button', { name: /Περισσότερα/ })
    .first()
    .click();
  await wait(400);
  await o.page.getByRole('menuitem', { name: label }).first().click();
  await wait(700);
}
export const campState = (o) => api(o, 'campState');
/** The places of the open sketch, by name. */
export async function plansOf(o) {
  const r = await campState(o);
  return r.plans ?? [];
}

// ---- drawing ----
export const items = (o) => o.page.locator('.planed__canvas [data-plan-item]');
const canvas = (o) => o.page.locator('.planed__canvas svg').first();
/** Drag a piece from the list to a point given as fractions of the fence. */
export async function dragPiece(o, name, fx, fy) {
  const from = await o.page.locator('.planed__piece', { hasText: name }).first().boundingBox();
  const box = await canvas(o).boundingBox();
  await o.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await o.page.mouse.down();
  await o.page.mouse.move(box.x + box.width * fx, box.y + box.height * fy, { steps: 8 });
  await o.page.mouse.up();
  await wait(500);
}
/** Pull a handle of the drawing tool up or down by `dy` pixels. */
export async function dragBy(o, handle, dy) {
  const box = await handle.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await o.page.mouse.move(x, y);
  await o.page.mouse.down();
  await o.page.mouse.move(x, y + dy, { steps: 6 });
  await o.page.mouse.up();
  await wait(500);
}

export async function nameSelected(o, name) {
  const f = o.page.locator('[data-plan-field="label"]').first();
  await f.fill(name);
  await f.press('Enter');
  await wait(300);
}
/** Tick a service in the right column of the chosen place. */
export async function tick(o, name) {
  await o.page.locator('.campdraw__svc', { hasText: name }).first().locator('input').check();
  await wait(300);
}

// ---- day view ----
/** «Ανά ώρα»: for each piece of the strip, {place name: [names]}. */
export async function hours(o) {
  const out = [];
  const cuts = o.page.locator('.campday__hour');
  const n = await cuts.count();
  for (let i = 0; i < n; i++) {
    await cuts.nth(i).click();
    await wait(250);
    const time = flat(await cuts.nth(i).locator('.campday__htime').textContent());
    const rows = await o.page.$$eval('.campday__side .campday__at', (e) =>
      e.map((b) => ({
        name: b.querySelector('.campday__atname').textContent.trim(),
        men: [...b.querySelectorAll('.campday__val')].map((v) => v.textContent.trim()),
      })),
    );
    out.push({ time, places: Object.fromEntries(rows.map((r) => [r.name, r.men])) });
  }
  return out;
}
/** Press a place on the picture. */
export async function pressPlace(o, name) {
  await o.page.locator('.campday__pl', { hasText: name }).first().click();
  await wait(500);
}

// ---- the disk ----
/** Every file under `dir` except the links to the app and the templates. */
export function filesUnder(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}
const variants = (word) => {
  const json = JSON.stringify(word).slice(1, -1);
  const esc = [...word]
    .map((c) => (c.charCodeAt(0) > 127 ? '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0') : c))
    .join('');
  return [...new Set([word, json, esc, word.toLocaleUpperCase('el-GR')])].flatMap((w) => [
    Buffer.from(w, 'utf8'),
    Buffer.from(w, 'utf16le'),
  ]);
};
/** The bytes of a file and, when it is a gzip or holds a base64 database, of what is inside. */
export function layers(file) {
  const raw = fs.readFileSync(file);
  const out = [raw];
  if (raw[0] === 0x1f && raw[1] === 0x8b) {
    const inside = zlib.gunzipSync(raw);
    out.push(inside);
    try {
      const j = JSON.parse(inside.toString('utf8'));
      if (typeof j.db === 'string') out.push(Buffer.from(j.db, 'base64'));
    } catch {}
  }
  return out;
}
/** «word in file» for each of the words found in the files. */
export function plainIn(files, words) {
  const found = [];
  const marks = words.map((w) => [w, variants(w)]);
  for (const f of files) {
    const all = layers(f);
    for (const [word, vs] of marks)
      if (all.some((b) => vs.some((v) => b.includes(v)))) found.push(`«${word}» in ${path.relative(TMP, f)}`);
  }
  return found;
}
export { Office, TMP, require, until, wait };

/** The day and the drawing mode in the small window (1024×768): pictures C3, C4 and, back at 1366, C5. */
export async function smallWindow(o) {
  const resize = async (width, height) => {
    await o.page.setViewportSize({ width, height });
    await wait(900);
  };
  await resize(1024, 768);
  await o.shot('C3-day-1024');
  // under 1200 px «Σχεδίαση» is in the menu
  await main(o).getByRole('button', { name: 'Περισσότερα' }).click();
  await o.page.getByText('Σχεδίαση', { exact: true }).last().click();
  await o.page.locator('.campdraw').waitFor();
  await o.page.locator('[data-plan-item]', { hasText: 'Λεβάντα' }).first().click();
  await wait(500);
  await o.shot('C4-draw-1024');
  await resize(SIZE.width, SIZE.height);
  await o.shot('C5-draw-1366');
  await press(o, 'Άκυρο', o.page.locator('.campdraw'));
  await o.page.locator('.campday').waitFor();
}

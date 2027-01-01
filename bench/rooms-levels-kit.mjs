// Shared parts of bench/rooms-levels-e2e.mjs: the made-up offices (written with the app's own `Store` and the drawings of the
// browser mode), the look into a database file, and a few presses on the screens. Dev only.
import fs from 'fs';
import path from 'path';
import { build } from 'esbuild';
import { FILES, Office, TMP, require, wait } from './levels-kit.mjs';

const seedJs = path.join(TMP, 'seed-rl.cjs');
await build({
  stdin: {
    contents: `
      import { Store } from './src/main/db';
      import { emptyState } from './src/shared/domain';
      import { fakePeople } from './test/fixtures';
      import { mockRoomPlans, mockRooms, withMockPeople } from './src/renderer/shared/api/roomPlansMock';
      import { coverageOf } from './src/core/rooms/coverage';
      import { placeWords } from './src/core/rooms/placeText';
      import { today } from './src/shared/dates';
      const WASM = require('path').resolve('node_modules/sql.js/dist/sql-wasm.wasm');
      const open = async (dir) => { const s = new Store(dir, WASM); await s.open(); return s; };
      const LET = 'ΑΒΓΔΕΖΗΘΙΚ';
      export async function seedOffice(dir, { n = 45, prefix = '', cadre = 6, plans = true } = {}) {
        const s = await open(dir);
        const st = emptyState();
        st.people = fakePeople(n).map((p, i) => ({ ...p, last: prefix + p.last, asm: prefix + p.asm, room: (i % 3) + 1 }));
        st.settings = { ...st.settings, mode: 'unit', rooms: { n: 4, per: 2 } };
        st.cadreList = Array.from({ length: cadre }, (_, i) => ({ id: 'c' + i, rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: prefix + 'ΣΤΕΛΕΧΟΣ' + LET[i], first: 'Α', active: true }));
        if (plans) {
          const mock = mockRooms(st);
          st.cadreList = st.cadreList.map((c, i) => ({ ...c, livesIn: mock.cadreList[i]?.livesIn }));
          st.roomPlans = mock.roomPlans;
        }
        s.commit(st); s.flush(); s.close();
      }
      /** What the file holds: the state and the numbers of «Θάλαμοι». */
      export async function look(file) {
        const fs = require('fs'), os = require('os'), path = require('path');
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-rl-'));
        try {
          fs.copyFileSync(file, path.join(tmp, 'ilh.db'));
          const s = await open(tmp); const st = s.state; s.close();
          const cover = st.roomPlans?.length ? coverageOf(st) : null;
          return {
            today: today(), people: st.people, cadre: st.cadreList, plans: st.roomPlans ?? [], cover,
            words: Object.fromEntries(st.people.map((p) => [p.id, placeWords(st, 'p:' + p.id)])),
            ordersIn: st.ordersIn ?? [], ordersOut: st.ordersOut ?? [],
          };
        } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
      }
      /** Change the file behind the app's back (scenarios K and L). */
      export async function edit(dir, what) {
        const s = await open(dir);
        const st = s.state;
        if (what.room) s.commit({ ...st, people: st.people.map((p) => (p.id === what.room[0] ? { ...p, room: what.room[1] } : p)) });
        if (what.noPlans) s.commit({ ...st, roomPlans: [] });
        s.flush(); s.close();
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
export const { seedOffice, look, edit } = require(seedJs);

export const SIZE = { width: 1366, height: 768 };
export const flat = (t) => String(t).replace(/\s+/g, ' ').trim();
export const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
/** The database as it is on the disk now (the app writes a moment after a change). */
export const disk = async (o, file) => {
  await wait(1500);
  return look(file ?? path.join(o.data, 'ilh.db'));
};
/** Who lies on which bed: «p:3» → «planId:itemId:i». */
export const bedsOf = (d) =>
  new Map(
    d.plans.flatMap((p) =>
      p.items
        .filter((i) => !i.k.startsWith('lock'))
        .flatMap((i) => (i.slots ?? []).flatMap((x, k) => (x.who ?? []).map((w) => [w, `${p.id}:${i.id}:${k}`]))),
    ),
  );

async function closeAll(o) {
  for (let i = 0; i < 3 && (await o.page.locator('[role=dialog], [role=alertdialog]').count()); i++) {
    await o.page.keyboard.press('Escape');
    await wait(300);
  }
}
/** Starts the app with the light look, and a `nav` that closes an open window first. */
export async function up(o) {
  await o.start(SIZE);
  if (!o.wrapped) {
    const nav0 = o.nav.bind(o);
    o.nav = async (label) => {
      await closeAll(o);
      await o.clearToasts();
      await nav0(label);
    };
    o.wrapped = true;
  }
  await o.app.evaluate(({ app }) => {
    app.relaunch = () => {};
  });
  await o.page.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('grafeio.prefs') || '{}');
    localStorage.setItem('grafeio.prefs', JSON.stringify({ ...v, theme: 'light', density: 'normal' }));
  });
  await o.reload();
  return o;
}
export async function office(name, seed) {
  const o = new Office(name);
  if (seed) await seedOffice(o.data, seed);
  return up(o);
}
export const press = async (o, name, root = o.page) => {
  await root.getByRole('button', { name, exact: true }).first().click();
  await wait(500);
};
export const main = (o) => o.page.locator('.main');
export const dialog = (o) => o.page.locator('[role=dialog]').last();
/** «Θάλαμοι» › one of the three tabs. */
export async function rooms(o, tab) {
  await o.nav('Θάλαμοι');
  await o.clearToasts();
  await main(o)
    .getByRole('tab', { name: new RegExp('^' + (tab ?? 'Σχέδιο')) })
    .first()
    .click();
  await wait(600);
}
/** The card of a θάλαμος of the overview, by the start of its name. */
export async function openRoom(o, name) {
  await main(o).locator('.roomcard__open, .roomcard button').filter({ hasText: name }).first().click();
  await wait(800);
}
/** The rows of an HTML table as texts. */
export const tableRows = (o, css) =>
  o.page.$$eval(`${css} tr`, (rs) =>
    rs.map((r) => [...r.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim())),
  );

/** One hop of the tree: `child` sends up by file, `parent` takes it. */
export async function sendUpFile(child, parent) {
  const d = path.join(FILES, `${child.name}-up`);
  fs.mkdirSync(d, { recursive: true });
  await child.dlg(null, d);
  const s = await api(child, 'orgSend', 'file');
  await parent.dlg(null, s.file);
  await api(parent, 'orgTake', 'file');
}
/** The answer of `parent` to `child` by file, taken by the child; gives the lines of the take. */
export async function answerDown(parent, child) {
  const d = path.join(FILES, `${child.name}-down`);
  fs.mkdirSync(d, { recursive: true });
  const id = parent.org().children.find((c) => c.name === child.org().self.name).id;
  await parent.dlg(null, d);
  const a = await api(parent, 'orgAnswer', id, 'file');
  await child.dlg(null, a.file);
  const t = await api(child, 'orgTake', 'file');
  return (t.lines ?? []).map((l) => l.text).join(' | ');
}
export const childId = (parent, child) => parent.org().children.find((c) => c.name === child.org().self.name)?.id;
/** `parent` invites, `child` opens the invitation; both windows are read again. */
export async function invite(parent, child, name) {
  const file = path.join(FILES, `Πρόσκληση ${name}.gil`);
  await parent.dlg(file);
  await api(parent, 'orgInvite', name, 'company', 30);
  await child.dlg(null, file);
  await api(child, 'orgOpenInvite');
  await parent.reload();
  await child.reload();
}
export { caps } from './tableview-kit.mjs';

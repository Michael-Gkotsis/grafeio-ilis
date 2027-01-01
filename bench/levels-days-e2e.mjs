// Several offices used for some days (improvements, step 11) in the BUILT Electron app. Dev only, not in the PR checks.
// One unit with 3 desks (main UM, «Υπηρεσίες» UD, «Καταστάσεις» US), a company K1 below it and a lone company LN.
// Fake data only. Scenarios 1-6 and 11 of the plan are here, 7-10 and 12 in levels-days-more.mjs. The clock of the machine is never changed.
//   Run: npm run build && PLAYWRIGHT=<path to playwright> xvfb-run -a node bench/levels-days-e2e.mjs [--out <dir>] [--only 1,4]
// Prints one line for each scenario and writes `<out>/results.json`. Exit code 1 when a scenario fails.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import {
  FILES,
  OUT,
  Office,
  SHARED,
  TMP,
  copyDb,
  dbInfo,
  facts,
  offices,
  ownDb,
  require,
  results,
  retag,
  scenario,
  snap,
  until,
  wait,
} from './levels-kit.mjs';
import { more } from './levels-days-more.mjs';

const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
const want = (id) => !only || only.includes(id);
const UM = new Office('unitM'),
  UD = new Office('deskD'),
  US = new Office('deskS'),
  K1 = new Office('company1'),
  LN = new Office('lonely');
const T0 = Date.now();
const api = (o, m, ...a) => o.page.evaluate(([m, a]) => window.api[m](...a), [m, a]);
const short = (v) => JSON.stringify(v)?.slice(0, 220);
const athens = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' });
const days = [0, 1, 2, 3].map(athens);
const flat = (t) => t.replace(/\s+/g, ' ').trim();
const around = (t, re) => t.match(new RegExp('.{0,80}(' + re.source + ').{0,120}'))?.[0];
const own = (o) => facts(ownDb(o));
const state = async (o) => (await api(o, 'boot')).state;
/** Text of a screen of the own office, read after a reload (changes through the api do not redraw by themselves). */
async function screen(o, label, shot) {
  await o.reload();
  await o.nav(label);
  await wait(900);
  if (shot) await o.shot(shot);
  return flat(await o.text('body'));
}
async function up(o) {
  await o.start();
  await o.app.evaluate(({ app }) => {
    app.relaunch = () => {};
  });
  return o;
}
const run = async (o, cmd) => {
  const r = await api(o, 'run', cmd);
  if (!r?.ok) throw new Error(o.name + ' ' + cmd.t + ': ' + short(r));
  return r;
};
async function round(...os) {
  for (const o of os) {
    const r = await api(o, 'orgDeskSync', 'folder');
    if (!r?.ok) throw new Error(o.name + ' round: ' + short(r));
  }
}
const settle = () => round(UD, US, UM, UD, US, UM, UD, US);
const setFolder = async (o) => {
  await o.dlg(null, SHARED);
  const r = await api(o, 'orgPickFolder');
  if (r?.ok === false) throw new Error(o.name + ' folder: ' + short(r));
};
async function equal(ok, what, ...os) {
  const s = await Promise.all(os.map((o) => snap(ownDb(o))));
  const g = await Promise.all(os.map(async (o) => JSON.stringify(Object.entries((await own(o)).guards).sort())));
  ok(
    s.every((x) => x.key === s[0].key) && g.every((x) => x === g[0]),
    `${what}: people ${s.map((x) => x.people)}, statuses ${s.map((x) => x.statuses)}, same seats ${g.every((x) => x === g[0])}`,
  );
}
/** One day of the check of step 4: what each desk row of the main desk says, and the row of the company. */
async function dataCheck(ok, day) {
  await settle();
  const d = (await api(UM, 'orgDeskState')).desks.filter((x) => !x.self);
  ok(
    d.every((x) => x.same && !x.differ),
    `day ${day}: desks same data: ${short(d.map((x) => [x.name, x.same?.slice(11, 16), x.differ, x.needFull]))}`,
  );
}
/** K1 sends to the shared folder, UM takes it. */
async function up1() {
  const s = await api(K1, 'orgSend', 'folder');
  if (!s?.ok) throw new Error('K1 send: ' + short(s));
  const t = await api(UM, 'orgTake', 'folder');
  return (t?.lines ?? []).map((l) => l.status + ': ' + l.text).join(' | ');
}
const child = () => UM.org().children.find((c) => c.name === '1ος Λόχος');

async function setup() {
  await UM.seed(16, 1, 'Μ');
  await UD.seed(2, 0, 'Χ');
  await US.seed(2, 0, 'Ψ');
  await K1.seed(7, 1, 'Α', 1);
  await retag(K1.data, '1');
  await LN.seed(12, 1, 'Λ', 1);
  await Promise.all([UM, UD, US, K1, LN].map(up));
  await api(UM, 'orgSet', { level: 'unit' });
  await api(UM, 'orgSet', { name: '4η Μονάδα' });
  for (const [o, name, areas] of [
    [UD, 'Υπηρεσίες', ['duty']],
    [US, 'Καταστάσεις', ['status', 'people']],
  ]) {
    const file = path.join(FILES, name + '.gid');
    await UM.dlg(file);
    const made = await api(UM, 'orgDeskInvite', name, areas);
    if (!made?.ok) throw new Error('invite ' + name + ': ' + short(made));
    await o.dlg(null, file);
    const plan = await api(o, 'orgDeskOpen');
    if (!plan?.ok) throw new Error('open ' + name + ': ' + short(plan));
    await api(o, 'orgDeskOpen', true).catch(() => {});
    await until(() => !!o.org()?.desk, 15000);
    await o.stop();
    await up(o);
    await setFolder(o);
  }
  await setFolder(UM);
  const inv = path.join(FILES, 'Πρόσκληση K1.gil');
  await UM.dlg(inv);
  const i = await api(UM, 'orgInvite', '1ος Λόχος', 'company');
  if (!i?.ok) throw new Error('invite K1: ' + short(i));
  await K1.dlg(null, inv);
  const op = await api(K1, 'orgOpenInvite');
  if (!op?.ok) throw new Error('K1 opens: ' + short(op));
  await setFolder(K1);
  await settle();
  await up1();
}

try {
  await setup();
  console.log(`[setup] ${Math.round((Date.now() - T0) / 1000)} s`);

  if (want('1'))
    await scenario(
      '1',
      'Two desks change the same note before they exchange: one value, the card on both',
      async (ok) => {
        await run(UM, { t: 'addNote', note: { text: 'ΣΗΜΕΙΩΣΗ ΑΡΧΗ' } });
        await settle();
        const id = (await state(UD)).notes.at(-1).id;
        await run(UD, { t: 'editNote', id, patch: { text: 'ΤΟΥ ΥΠΗΡΕΣΙΩΝ' } });
        await run(US, { t: 'editNote', id, patch: { text: 'ΤΟΥ ΚΑΤΑΣΤΑΣΕΩΝ' } });
        await settle();
        const vals = [];
        for (const o of [UM, UD, US]) vals.push((await state(o)).notes.find((n) => n.id === id)?.text);
        ok(
          vals.every((v) => v === vals[0]),
          'one value everywhere: ' + vals.join(' / '),
        );
        for (const o of [UD, US, UM]) {
          const t = await screen(o, 'Σήμερα', '1-' + o.name);
          ok(
            /Δύο γραφεία άλλαξαν το ίδιο/.test(t),
            o.name + ' has the card: ' + (around(t, /Δύο γραφεία/) ?? 'no card'),
          );
        }
        await dataCheck(ok, days[0]);
      },
    );

  if (want('2'))
    await scenario(
      '2',
      'A soldier with future seats leaves on US: duty desk and unit see the job, fill again, equal',
      async (ok) => {
        for (const d of days) await run(UD, { t: 'autofill', date: d });
        await settle();
        const g = (await state(US)).guards;
        const pid = Object.values(g[days[2]] ?? {})
          .map(Number)
          .find((p) => p > 0);
        const had = days.slice(1).filter((d) =>
          Object.values(g[d] ?? {})
            .map(Number)
            .includes(pid),
        ).length;
        ok(had > 0, `soldier ${pid} has seats on ${had} future days`);
        // a leave from tomorrow (planned): US may not empty the seats, so the duty desk must be told
        await run(US, { t: 'leaveStrength', pids: [pid], on: days[1], at: '00:00', why: 'ΜΕΤΑΘΕΣΗ' });
        await settle();
        const jobs = async (o, shot) => {
          const t = await screen(o, 'Σήμερα');
          await o.page.getByText('Οι δουλειές της μέρας').first().scrollIntoViewIfNeeded();
          await o.shot(shot);
          return /θέλ(ουν|ει) άλλο άτομο/.test(t) ? around(t, /άλλο άτομο/) : null;
        };
        for (const o of [UD, UM]) {
          const j = await jobs(o, '2-planned-' + o.name);
          ok(!!j, o.name + ' job for a leave of tomorrow: ' + (j ?? 'no job'));
        }
        // a second soldier who leaves today
        const pid2 = Object.values(g[days[2]] ?? {})
          .map(Number)
          .find((p) => p > 0 && p !== pid);
        await run(US, { t: 'leaveStrength', pids: [pid2], on: days[0], at: '00:00', why: 'ΜΕΤΑΘΕΣΗ' });
        await settle();
        for (const o of [UD, UM]) {
          const j = await jobs(o, '2-today-' + o.name);
          ok(!!j, o.name + ' job for a leave of today: ' + (j ?? 'no job'));
        }
        const st = await state(UD);
        const seats = days.slice(1).flatMap((d) =>
          Object.entries(st.guards[d] ?? {})
            .filter(([, v]) => [pid, pid2].includes(Number(v)))
            .map(([k]) => ({ date: d, k })),
        );
        ok(seats.length > 0, 'UD still holds the seats: ' + seats.length);
        if (seats.length) await run(UD, { t: 'refillBroken', seats });
        await settle();
        const after = (await state(UM)).guards;
        ok(
          !days.slice(1).some((d) =>
            Object.values(after[d] ?? {})
              .map(Number)
              .some((p) => p === pid || p === pid2),
          ),
          'no seat of the two is left on UM',
        );
        await equal(ok, 'UM, UD, US equal', UM, UD, US);
        await dataCheck(ok, days[1]);
      },
    );

  if (want('3'))
    await scenario(
      '3',
      'Same data on every copy; a damaged copy is found and a full copy comes by itself',
      async (ok) => {
        await dataCheck(ok, days[2]);
        await run(K1, { t: 'addNote', note: { text: 'ΜΕΡΑ 3' } });
        ok(true, 'K1 → UM: ' + (await up1()).slice(0, 120));
        ok(child().check?.state === 'same', 'company copy: ' + short(child().check));
        // packages of changes start only after K1 has read an answer: UM and then K1 read the folder at their start
        await UM.stop();
        await up(UM);
        await wait(1500);
        await K1.stop();
        await up(K1);
        ok(await until(() => !!K1.org().acked, 10000), 'K1 has the answer of the unit: next packages are changes');
        // damage the copy of K1 on the unit: one phone of one soldier, directly in the file
        const file = copyDb(UM, child().id);
        const SQL = await require('sql.js')({
          locateFile: () => path.resolve('node_modules/sql.js/dist/sql-wasm.wasm'),
        });
        const db = new SQL.Database(fs.readFileSync(file));
        const [id, data] = db.exec('SELECT id, data FROM person ORDER BY id LIMIT 1')[0].values[0];
        db.run('UPDATE person SET data = ? WHERE id = ?', [
          JSON.stringify({ ...JSON.parse(data), phone: '6911111111' }),
          id,
        ]);
        fs.writeFileSync(file, Buffer.from(db.export()));
        db.close();
        await run(K1, { t: 'addNote', note: { text: 'ΜΕΡΑ 3β' } });
        const l = await up1();
        ok(
          child().check?.state === 'differ' && child().needFull === true,
          `found: ${short(child().check)} needFull=${child().needFull}; ${l.slice(0, 100)}`,
        );
        await UM.reload();
        await UM.nav('Ανταλλαγή');
        await UM.shot('3-unit-differ');
        // no press for the answer: UM restarts (the poll writes it), K1 restarts (the poll reads it)
        await UM.stop();
        await up(UM);
        await wait(1000);
        await K1.stop();
        await up(K1);
        ok(await until(() => K1.org().askedFull || !K1.org().acked, 10000), 'K1 was asked for a full package');
        await up1();
        ok(child().check?.state === 'same' && !child().needFull, 'after the full package: ' + short(child().check));
        ok((await snap(copyDb(UM, child().id))).key === (await snap(ownDb(K1))).key, 'copy equals K1');
      },
    );

  if (want('4'))
    await scenario(
      '4',
      'The shared folder is gone: every office says it; it goes away when the folder is back',
      async (ok) => {
        const off = SHARED + '.off';
        const all = [UM, UD, US, K1];
        fs.renameSync(SHARED, off);
        try {
          // a round by hand with the folder gone must say so and must not make the folder again
          for (const [o, m] of [
            [UD, 'orgDeskSync'],
            [K1, 'orgSend'],
          ]) {
            const r = await api(o, m, 'folder');
            const made = fs.existsSync(SHARED);
            ok(!r?.ok && !made, `${o.name} by hand (${m}): ok=${r?.ok}, the gone folder was made again=${made}`);
            if (made) fs.rmSync(SHARED, { recursive: true, force: true });
          }
          // the timer runs every 5 minutes; a start of the app runs one round: 3 starts = 3 failed rounds
          for (let i = 0; i < 3; i++)
            await Promise.all(
              all.map(async (o) => {
                await o.stop();
                await up(o);
                await wait(3500);
              }),
            );
          for (const o of all) {
            const rs = (await api(o, 'orgRoundState')).state;
            const ex = await screen(o, 'Ανταλλαγή', '4-off-' + o.name);
            ok(
              /δεν ανοίγει/.test(ex),
              o.name + ' «Ανταλλαγή»: ' + (around(ex, /δεν ανοίγει/) ?? 'no error; ' + short(rs)),
            );
            const t = await screen(o, 'Σήμερα', '4-off-today-' + o.name);
            ok(
              /Η ανταλλαγή σταμάτησε/.test(t),
              o.name + ' «Σήμερα»: ' + (around(t, /σταμάτησε/) ?? 'no job; state ' + short(rs)),
            );
          }
        } finally {
          if (fs.existsSync(SHARED)) fs.rmSync(SHARED, { recursive: true, force: true });
          fs.renameSync(off, SHARED);
        }
        for (const o of all) {
          if (o === K1) await api(o, 'orgSend', 'folder');
          else await round(o);
          const ex = await screen(o, 'Ανταλλαγή', '4-on-' + o.name);
          const t = await screen(o, 'Σήμερα', '4-on-today-' + o.name);
          ok(
            !/δεν ανοίγει/.test(ex) && !/Η ανταλλαγή σταμάτησε/.test(t),
            o.name + ': the error is gone on both screens',
          );
        }
      },
    );

  if (want('5'))
    await scenario('5', 'A paper made on the duty desk shows its state on the main desk', async (ok) => {
      await run(UD, { t: 'autofill', date: days[1] });
      let r = await api(UD, 'exportFile', 'froura', days[1]);
      if (!r?.ok) r = await api(UD, 'exportFile', 'froura', days[1], { ack: true });
      ok(r?.ok, 'UD makes ΦΡΟΥΡΑ of ' + days[1] + ': ' + short(r));
      await settle();
      const log = (await state(UM)).paperLog ?? [];
      ok(log.length > 0, 'UM has the record: ' + short(log.map((x) => ({ ...x, seats: undefined }))));
      await UM.reload();
      await UM.nav('Υπηρεσίες');
      // the screen opens on today or on tomorrow (after the change hour): go to the day of the paper
      await UM.page.getByLabel('Άλλη ημερομηνία').fill(days[1].split('-').reverse().join('/'));
      await UM.page.keyboard.press('Enter');
      await until(async () => /Βγήκε|Τυπώθηκε/.test(flat(await UM.text())), 8000).catch(() => {});
      await UM.shot('5-UM-paper');
      const t = flat(await UM.text());
      ok(
        /(Βγήκε|Τυπώθηκε)[^·]{0,20}· Υπηρεσίες/.test(t),
        'UM screen: ' + (around(t, /Βγήκε|Τυπώθηκε/) ?? 'no state. ' + t.slice(0, 200)),
      );
    });

  if (want('6'))
    await scenario(
      '6',
      'A header picture of the main desk reaches the desks; the paper made there has it',
      async (ok) => {
        const png = path.join(FILES, 'emblem.png');
        const crc = (b) => {
          let c = ~0;
          for (const x of b) {
            c ^= x;
            for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
          }
          return ~c >>> 0;
        };
        const chunk = (type, data) => {
          const b = Buffer.concat([Buffer.from(type), data]);
          const out = Buffer.alloc(b.length + 8);
          out.writeUInt32BE(data.length, 0);
          b.copy(out, 4);
          out.writeUInt32BE(crc(b), b.length + 4);
          return out;
        };
        const head = Buffer.from([0, 0, 0, 40, 0, 0, 0, 40, 8, 2, 0, 0, 0]);
        const raw = Buffer.alloc(40 * 121, 90);
        for (let y = 0; y < 40; y++) raw[y * 121] = 0;
        fs.writeFileSync(
          png,
          Buffer.concat([
            Buffer.from('89504e470d0a1a0a', 'hex'),
            chunk('IHDR', head),
            chunk('IDAT', zlib.deflateSync(raw)),
            chunk('IEND', Buffer.alloc(0)),
          ]),
        );
        await UM.dlg(null, png);
        const p = await api(UM, 'pickImage');
        ok(p?.ok, 'UM picks the picture: ' + short(p));
        await run(UM, {
          t: 'setSettings',
          settings: {
            heads: [
              {
                id: 'hdays',
                name: 'Με σήμα',
                z: [[{ k: 'img', id: p.id, h: 2 }], [{ k: 'text', t: '4η ΜΟΝΑΔΑ' }], []],
              },
            ],
            headUse: { froura: { on: ['hdays'], def: 'hdays' } },
          },
        });
        await round(UM, UD, US, UM, UD, US);
        for (const o of [UD, US]) {
          const has = (await api(o, 'readImage', p.id))?.startsWith('data:image/');
          ok(has, o.name + ' has the picture file');
        }
        await run(UD, { t: 'autofill', date: days[2] });
        let r = await api(UD, 'exportFile', 'froura', days[2]);
        if (!r?.ok) r = await api(UD, 'exportFile', 'froura', days[2], { ack: true });
        const out = r?.files?.[0] ?? r?.file;
        const f = typeof out === 'string' ? out : out?.path;
        const media = f && fs.existsSync(f) && fs.readFileSync(f).includes('xl/media/');
        ok(media, 'the ΦΡΟΥΡΑ made on UD holds a picture: ' + (f ?? short(r)));
        ok(!(r?.warnings ?? []).some((w) => /εικόν/i.test(w)), 'no missing picture warning ' + short(r?.warnings));
      },
    );

  if (want('11'))
    await scenario(
      '11',
      'Lone company: fill, leave, paper; nothing of the exchange shows or is written',
      async (ok) => {
        for (const d of days) await run(LN, { t: 'autofill', date: d });
        const pid = (await state(LN)).people[3].id;
        await run(LN, { t: 'declare', cmd: { type: 'LEAVE', pids: [pid], from: days[0], to: days[1] } });
        let r = await api(LN, 'exportFile', 'froura', days[0]);
        if (!r?.ok) r = await api(LN, 'exportFile', 'froura', days[0], { ack: true });
        ok(r?.ok, 'LN makes ΦΡΟΥΡΑ: ' + short(r?.ok ? 'ok' : r));
        const t = await screen(LN, 'Σήμερα', '11-LN-today');
        const menu = flat(await LN.text('.sidenav'));
        ok(!/Ανταλλαγή/.test(menu), 'no «Ανταλλαγή» in the menu');
        ok(!/Δύο γραφεία|Στείλε στ(η|ην) |Η ανταλλαγή|άλλο άτομο|πλήρη βάση/.test(t), 'no new job or card on «Σήμερα»');
        const list = (d, base = d) =>
          fs
            .readdirSync(d, { withFileTypes: true })
            .flatMap((e) =>
              e.isDirectory() ? list(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))],
            );
        const files = list(LN.data);
        ok(
          !files.some((f) => /org\.json|orgs\/|exchange\.json|\.gil|\.gdk|desk/.test(f)),
          'files of data/: ' + files.map((f) => f.replace(/[0-9a-f]{40}/, '<sha>')).join(', '),
        );
        const info = await dbInfo(ownDb(LN));
        ok(!info.rows, 'no journal rows: ' + short(info));
      },
    );

  await more({
    want,
    UM,
    UD,
    US,
    K1,
    api,
    run,
    state,
    settle,
    round,
    up,
    screen,
    short,
    flat,
    around,
    days,
    child,
    facts,
  });
} finally {
  for (const o of offices) {
    const errs = [...new Set(o.errors ?? [])].filter((e) => !/DevTools|Autofill/.test(e));
    if (errs.length) console.log('[console errors]', o.name, errs.slice(0, 3).join(' | ').slice(0, 500));
    await o.stop();
  }
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results }, null, 2));
  console.log(`[run] ${Math.round((Date.now() - T0) / 1000)} s; screenshots ${OUT}; data ${TMP}`);
}
process.exit(results.length && results.every((r) => r.pass) ? 0 : 1);

// L3.3b: the desks of one office exchange their journal rows through one file each (pure rules + three real Stores).
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { gzipSync } from 'zlib';
import {
  DESK_PACK_EXT,
  deskLine,
  deskTake,
  desksDiffer,
  mainRowsFrom,
  olderCopy,
  setDeskAreas,
  removeDesk,
  mainTake,
  posText,
  pruneLimit,
  readDeskPack,
  readOrg,
  readPos,
  type DeskPack,
} from '../src/core/org';
import { DESK_KEYS, getPos } from '../src/main/shared/db/deskPos';
import { deskFullName, deskPackName, deskPacksIn } from '../src/main/features/org/deskPack';
import { deskStateOf } from '../src/main/features/org/deskState';
import { REMOVED_LINE } from '../src/main/features/org/deskRound';
import { commandMask, setDeskOrg } from '../src/main/app/deskGuard';
import { applyRemote } from '../src/main/shared/db/remoteApply';
import {
  addNote,
  addStatus,
  editPerson,
  fullOpen,
  headOf,
  keyOf,
  makeWorld,
  restoreFrom,
  round,
  rounds,
  rowsOf,
  setGuard,
  setSetting,
  settle,
  view,
  type Pc,
} from './support/desk-sync-world';

const pack = (o: Partial<DeskPack['meta']> = {}, rows: DeskPack['rows'] = [], got: DeskPack['got'] = {}): DeskPack => ({
  meta: {
    v: 1,
    kind: 'deskPack',
    office: 'office-1',
    desk: 'd2',
    at: '2026-12-16T10:00:00',
    appVersion: '1',
    schema: 3,
    base: 'B2',
    next: 5,
    from: 0,
    ...o,
  },
  got,
  rows,
});
const r = (n: number, desk = 'd2', key = '1') => ({ n, desk, tbl: 'person', key, data: '{}' });
const head = { base: 'M1', next: 11, first: 3 };
const posOf = (pc: Pc, key: string) => pc.store.withDb((db) => getPos(db, key), false);

describe('desk file: reader and positions', () => {
  it('reads a good file and refuses junk, never throws', () => {
    const p = pack({}, [r(1)], { main: { base: 'M1', n: 4 } });
    expect(readDeskPack(JSON.parse(JSON.stringify(p)))).toEqual(p);
    for (const bad of [
      null,
      5,
      [],
      {},
      { ...p, meta: { ...p.meta, kind: 'x' } },
      { ...p, rows: [{ n: 1 }] },
      { ...p, got: { main: { base: 1, n: 1 } } },
      { ...p, meta: { ...p.meta, office: '' } },
      { ...p, meta: { ...p.meta, from: -1 } },
    ])
      expect(readDeskPack(bad)).toBeNull();
  });
  it('a position is the text base:n', () => {
    expect(readPos(posText({ base: 'ab12', n: 7 }))).toEqual({ base: 'ab12', n: 7 });
    expect([readPos(null), readPos(''), readPos('x'), readPos('a:b')]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(DESK_PACK_EXT).toBe('.gdk');
  });
});

describe('mainTake', () => {
  const got = { main: { base: 'M1', n: 9 } };
  it('takes the rows of the desk above its position, and gives the ack', () => {
    const t = mainTake(pack({}, [r(3), r(4), r(5), r(5, 'd3')], got), { got: { base: 'B2', n: 3 } }, head);
    expect(t.rows.map((x) => x.n)).toEqual([4, 5]);
    expect(t.newGot).toEqual({ base: 'B2', n: 5 });
    expect(t).toMatchObject({ ack: 9, needFull: false });
  });
  it('a new series of the desk: all rows; no rows: its next - 1', () => {
    expect(mainTake(pack({}, [r(1), r(2)], got), { got: { base: 'OLD', n: 50 } }, head).rows).toHaveLength(2);
    expect(mainTake(pack({}, [], got), { got: undefined }, head).newGot).toEqual({ base: 'B2', n: 4 });
    expect(mainTake(pack({}, [], got), { got: { base: 'B2', n: 4 } }, head).newGot).toEqual({ base: 'B2', n: 4 });
  });
  it('needs a full database: no main position, another main series, a number below what main keeps, a restarted series', () => {
    expect(mainTake(pack(), {}, head).needFull).toBe(true);
    expect(mainTake(pack({}, [], { main: { base: 'OLD', n: 9 } }), {}, head)).toMatchObject({ needFull: true });
    expect(mainTake(pack({}, [], { main: { base: 'OLD', n: 9 } }), {}, head).ack).toBeUndefined();
    expect(mainTake(pack({}, [], { main: { base: 'M1', n: 1 } }), {}, head).needFull).toBe(true);
    expect(mainTake(pack({}, [], { main: { base: 'M1', n: 2 } }), {}, head).needFull).toBe(false);
    expect(mainTake(pack({}, [], got), { got: { base: 'OLD', n: 3 } }, head).needFull).toBe(true);
    // ... unless it took the full database (its own position reaches the one written inside)
    expect(mainTake(pack({}, [], got), { got: { base: 'OLD', n: 3 }, full: { base: 'M1', n: 9 } }, head).needFull).toBe(
      false,
    );
    expect(
      mainTake(pack({}, [], got), { got: { base: 'OLD', n: 3 }, full: { base: 'M1', n: 10 } }, head).needFull,
    ).toBe(true);
  });
});

describe('deskTake', () => {
  // three records: a later own row of the SAME record would win over the row before it (levels-desk-one-value)
  const mp = (o = {}, rows = [r(6, 'main', 'a'), r(7, 'd2', 'b'), r(8, 'd3', 'c')], got = { d2: { base: 'MY', n: 2 } }) =>
    pack({ desk: 'main', base: 'M1', next: 9, from: 5, ...o }, rows, got);
  it('takes rows of the others above its position, never its own, and reads macked', () => {
    const t = deskTake(mp(), { mgot: { base: 'M1', n: 5 }, base: 'MY' }, 'd2');
    expect(t.rows.map((x) => x.n)).toEqual([6, 8]);
    expect(t).toMatchObject({ newGot: { base: 'M1', n: 8 }, macked: 2, needFull: false });
  });
  it('macked only for the base of the own series', () => {
    expect(deskTake(mp(), { mgot: { base: 'M1', n: 5 }, base: 'OTHER' }, 'd2').macked).toBeUndefined();
  });
  it('another main series, or a file that starts above its position: full database', () => {
    expect(deskTake(mp({ base: 'M2' }), { mgot: { base: 'M1', n: 5 }, base: 'MY' }, 'd2')).toMatchObject({
      needFull: true,
      rows: [],
    });
    expect(deskTake(mp({ from: 7 }), { mgot: { base: 'M1', n: 5 }, base: 'MY' }, 'd2').needFull).toBe(true);
  });
  it('no position yet: all rows', () => {
    expect(deskTake(mp(), { base: 'MY' }, 'd2').rows.map((x) => x.n)).toEqual([6, 8]);
  });
});

describe('prune and start rules, words', () => {
  const h = { base: 'M1', next: 11, first: 3 };
  const s = (n: number, base = 'M1') => ({ base, n });
  it('mainRowsFrom = the lowest confirmation of the current series; a desk that never answered = from the first', () => {
    expect(mainRowsFrom({ d2: s(8), d3: s(6) }, ['d2', 'd3'], h)).toBe(6);
    expect(mainRowsFrom({ d2: s(8), d3: undefined }, ['d2', 'd3'], h)).toBe(2);
    expect(mainRowsFrom({ d2: s(8, 'OLD') }, ['d2'], h)).toBe(2);
    expect(mainRowsFrom({}, [], h)).toBe(2);
  });
  it('pruneLimit = the lowest of the parent and every desk; no answer = nothing', () => {
    expect(pruneLimit(h, ['d2', 'd3'], { d2: s(8), d3: s(6) })).toBe(6);
    expect(pruneLimit(h, ['d2', 'd3'], { d2: s(8) })).toBe(0);
    expect(pruneLimit(h, ['d2'], { d2: s(8) }, { acked: s(5) })).toBe(5);
    expect(pruneLimit(h, ['d2'], { d2: s(8) }, {})).toBe(0);
    expect(pruneLimit(h, ['d2'], { d2: s(8) }, { acked: s(9, 'OLD') })).toBe(0);
    expect(pruneLimit(h, [], {})).toBe(0);
  });
  it('the words', () => {
    expect(deskLine({ applied: 14 }, '3ο Γραφείο')).toBe('Ήρθαν 14 αλλαγές από το 3ο Γραφείο');
    expect(deskLine({ applied: 1 }, 'Χ')).toBe('Ήρθε 1 αλλαγή από το Χ');
    expect(deskLine({ applied: 0 }, 'Χ')).toBe('Δεν ήρθε τίποτα');
    expect(deskLine({ applied: 0, needFull: true }, 'Κύριο γραφείο')).toBe('Θέλει πλήρη βάση από το Κύριο γραφείο');
  });
});

describe('files', () => {
  it('names carry the ids; a reader skips other offices, junk and old formats', async () => {
    const w = await makeWorld();
    await round(w.d2, w.folder);
    expect(fs.readdirSync(w.folder)).toEqual([deskPackName('office-1', 'd2')]);
    fs.writeFileSync(path.join(w.folder, 'office-1 junk.gdk'), 'xx');
    fs.writeFileSync(path.join(w.folder, 'office-1 old.gdk'), gzipSync(JSON.stringify({ meta: { v: 2 } })));
    fs.writeFileSync(
      path.join(w.folder, 'other-1 d9.gdk'),
      gzipSync(JSON.stringify(pack({ office: 'other-1', desk: 'd9' }))),
    );
    expect(deskPacksIn(w.folder, 'office-1').map((p) => p.meta.desk)).toEqual(['d2']);
    expect(deskPacksIn(path.join(w.folder, 'nope'), 'office-1')).toEqual([]);
    expect(deskFullName('o', 'd')).toBe('o d πλήρης.gid');
  });
});

describe('three desks through a folder', () => {
  it('every desk sees every change; own areas travel, positions are in the database', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'από το 2ο');
    addStatus(w.d2, 's1', 1);
    setGuard(w.d3, '2026-12-17', { x: 1 });
    setSetting(w.main, 'unitName', 'ΝΕΟ ΟΝΟΜΑ');
    addNote(w.d3, 'n1', 'σημείωση');
    await rounds(w, [w.d2, w.d3, w.main]);
    // the main journal holds the rows of both desks with the desk they came from (before they are pruned)
    expect(new Set(rowsOf(w.main).map((x) => x.desk))).toEqual(new Set(['main', 'd2', 'd3']));
    await rounds(w, [w.d2, w.d3, w.main]);
    for (const pc of [w.d2, w.d3]) expect(view(pc)).toEqual(view(w.main));
    expect(w.main.store.state.people[0].notes).toBe('από το 2ο');
    expect(w.d3.store.state.statuses).toHaveLength(1);
    expect(w.d2.store.state.guards['2026-12-17']).toBeTruthy();
    expect(w.d2.store.state.settings.unitName).toBe('ΝΕΟ ΟΝΟΜΑ');
    // positions: main knows both desks, each desk knows main, in the database
    expect(posOf(w.main, DESK_KEYS.got('d2'))?.n).toBeGreaterThan(0);
    expect(posOf(w.main, DESK_KEYS.ack('d3'))?.base).toBe(headOf(w.main).base);
    expect(posOf(w.d2, DESK_KEYS.mgot)?.base).toBe(headOf(w.main).base);
    expect(posOf(w.d2, DESK_KEYS.macked)?.base).toBe(headOf(w.d2).base);
    // a desk journals only its own changes
    editPerson(w.d2, 6, 'ξανά');
    expect(new Set(rowsOf(w.d2).map((x) => x.desk))).toEqual(new Set(['d2']));
  });

  it('the same file twice, and a round with nothing new, change nothing (no write)', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 2, 'a');
    await rounds(w, [w.d2, w.main]);
    const at = rowsOf(w.main).length;
    const audits = w.main.store.audit().length;
    const r2 = await round(w.main, w.folder);
    expect(r2.applied).toBe(0);
    expect(rowsOf(w.main).length).toBe(at);
    expect(w.main.store.audit().length).toBe(audits);
    const r3 = await round(w.main, w.folder);
    expect(r3.lines).toContain('Δεν ήρθε τίποτα');
  });

  it('an old file after a new one is ignored; a lost file is made again by the next round', async () => {
    const w = await makeWorld();
    const file = path.join(w.folder, deskPackName('office-1', 'd2'));
    editPerson(w.d2, 1, 'v1');
    await round(w.d2, w.folder);
    const old = fs.readFileSync(file);
    editPerson(w.d2, 1, 'v2');
    await rounds(w, [w.d2, w.main]);
    expect(w.main.store.state.people[0].notes).toBe('v2');
    fs.writeFileSync(file, old); // an old copy comes back (a USB, a sync tool)
    const r = await round(w.main, w.folder);
    expect(r.applied).toBe(0);
    expect(w.main.store.state.people[0].notes).toBe('v2');
    fs.rmSync(file); // a lost file
    editPerson(w.d2, 1, 'v3');
    await rounds(w, [w.main, w.d2, w.main]);
    expect(w.main.store.state.people[0].notes).toBe('v3');
  });

  it('a row of an area the desk does not own is skipped on the main desk and on other desks', async () => {
    const w = await makeWorld();
    editPerson(w.d3, 3, 'δεν είναι δικό του'); // people belong to d2
    editPerson(w.d2, 4, 'δικό του');
    await rounds(w, [w.d3, w.d2, w.main]);
    expect(w.main.store.state.people[2].notes).not.toBe('δεν είναι δικό του');
    expect(w.main.store.state.people[3].notes).toBe('δικό του');
    // main journals only what it accepted; for the refused record it writes ITS value again, so d3 gets it back
    const third = rowsOf(w.main).filter((x) => x.key === '3' && x.tbl === 'person');
    expect(third.map((x) => x.desk)).toEqual(['main']);
    expect(JSON.parse(third[0].data as string).notes).toBe(w.main.store.state.people[2].notes);
    await settle(w);
    expect(w.d3.store.state.people[2].notes).toBe(w.main.store.state.people[2].notes);
  });

  it('settings keys of two desks are both kept (one row for each key)', async () => {
    const w = await makeWorld();
    const kp = keyOf('people');
    const kd = keyOf('duty');
    setSetting(w.d2, kp, [{ id: 'm1', name: 'Μέτρο' }]);
    setSetting(w.d3, kd, 7);
    await settle(w);
    for (const pc of [w.main, w.d2, w.d3]) {
      const s = pc.store.state.settings as unknown as Record<string, unknown>;
      expect(s[kp]).toEqual([{ id: 'm1', name: 'Μέτρο' }]);
      expect(s[kd]).toBe(7);
    }
    expect(view(w.d2)).toEqual(view(w.main));
  });

  it('the audit line on a desk names the main desk', async () => {
    const w = await makeWorld();
    setSetting(w.main, 'unitName', 'ΑΛΛΟ');
    await rounds(w, [w.main, w.d2]);
    expect(w.d2.store.audit(1)[0].text).toMatch(/^Ήρθ(ε|αν) \d+ αλλαγ(ή|ές) από το Κύριο γραφείο\.$/);
  });
});

describe('prune', () => {
  it('main keeps rows until every desk has them; desks drop what main confirmed', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'x');
    setSetting(w.main, 'unitName', 'Ζ');
    await rounds(w, [w.main, w.d2, w.main]); // d3 has never answered
    const first = headOf(w.main).first;
    expect(rowsOf(w.main).length).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(1 + 1);
    await rounds(w, [w.d3, w.main, w.d2, w.d3, w.main]);
    const h = headOf(w.main);
    const ack2 = posOf(w.main, DESK_KEYS.ack('d2'))?.n ?? 0;
    const ack3 = posOf(w.main, DESK_KEYS.ack('d3'))?.n ?? 0;
    expect(h.first - 1).toBeLessThanOrEqual(Math.min(ack2, ack3)); // never above what a desk has
    expect(h.first - 1).toBeGreaterThan(0); // something was pruned
    expect(rowsOf(w.d2).every((x) => x.n > (posOf(w.d2, DESK_KEYS.macked)?.n ?? 0))).toBe(true);
    for (const pc of [w.d2, w.d3]) expect(view(pc)).toEqual(view(w.main));
  });

  it('a desk that is silent keeps main from pruning, and a late desk still gets every row', async () => {
    const w = await makeWorld();
    for (let i = 0; i < 4; i++) {
      setSetting(w.main, 'unitName', 'Ν' + i);
      await rounds(w, [w.main, w.d2]);
    }
    expect(headOf(w.main).first).toBe(1);
    await rounds(w, [w.d3, w.main, w.d3]);
    expect(w.d3.store.state.settings.unitName).toBe('Ν3');
  });
});

describe('state of the desks', () => {
  it('rows waiting, times and needFull', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'x');
    const before = deskStateOf(w.d2.store, w.d2.org).find((d) => d.id === 'main');
    expect(before).toMatchObject({ waiting: 1, needFull: false });
    await rounds(w, [w.d2, w.main]);
    const org = {
      ...w.main.org,
      deskSeen: { d2: { in: '2026-12-16T10:00:00', out: '2026-12-16T10:00:01', full: true as const } },
    };
    const row = deskStateOf(w.main.store, org).find((d) => d.id === 'd2');
    expect(row).toMatchObject({
      name: '2ο Γραφείο',
      areas: ['people', 'status'],
      lastIn: '2026-12-16T10:00:00',
      lastOut: '2026-12-16T10:00:01',
      needFull: true,
      self: false,
    });
    expect(deskStateOf(w.main.store, org)[0]).toMatchObject({ id: 'main', self: true, waiting: 0 });
    expect(readOrg(JSON.parse(JSON.stringify(org)), () => 'x').deskSeen).toEqual(org.deskSeen);
  });
});

describe('a full database', () => {
  it('main restored from a copy: the desks need a full database, own rows are replayed, everything meets again', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'a');
    await settle(w);
    w.main.store.flush();
    const copy = fs.readFileSync(path.join(w.main.dir, 'ilh.db'));
    setSetting(w.main, 'unitName', 'ΜΕΤΑ');
    editPerson(w.d2, 2, 'b');
    await settle(w);
    await restoreFrom(w.main, copy); // main goes back; 'ΜΕΤΑ' and 'b' are gone from main
    editPerson(w.d2, 3, 'γ'); // d2 works on, unconfirmed
    const r1 = await round(w.main, w.folder);
    expect(r1.ok).toBe(true);
    const r2 = await round(w.d2, w.folder);
    expect(r2.needFull).toBe(true);
    expect(r2.lines).toContain('Θέλει πλήρη βάση από το Κύριο γραφείο');
    await round(w.d3, w.folder);
    await round(w.main, w.folder);
    for (const d of ['d2', 'd3']) expect(fs.existsSync(path.join(w.folder, deskFullName('office-1', d)))).toBe(true);
    expect(posOf(w.main, DESK_KEYS.full('d2'))?.base).toBe(headOf(w.main).base);
    expect(await fullOpen(w, w.d2)).toBe(1); // the one unconfirmed row comes back
    await fullOpen(w, w.d3);
    await settle(w);
    for (const pc of [w.d2, w.d3]) expect(view(pc)).toEqual(view(w.main));
    expect(w.main.store.state.people[2].notes).toBe('γ');
    expect(w.d2.store.state.settings.unitName).not.toBe('ΜΕΤΑ');
    // the desks are in step: no more full databases, the files are taken away
    expect((await round(w.d2, w.folder)).needFull).toBeFalsy();
    await round(w.main, w.folder);
    expect(fs.readdirSync(w.folder).filter((n) => n.endsWith('.gid'))).toEqual([]);
  });

  it('a desk restored from a copy gets back what it lost (its own rows main had)', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'v1');
    await settle(w);
    w.d2.store.flush();
    const copy = fs.readFileSync(path.join(w.d2.dir, 'ilh.db'));
    editPerson(w.d2, 1, 'v2');
    editPerson(w.d2, 5, 'v5');
    await settle(w);
    expect(w.main.store.state.people[4].notes).toBe('v5');
    await restoreFrom(w.d2, copy);
    await rounds(w, [w.d2, w.main, w.d2]);
    expect(fs.existsSync(path.join(w.folder, deskFullName('office-1', 'd2')))).toBe(true);
    await fullOpen(w, w.d2);
    await settle(w);
    expect(view(w.d2)).toEqual(view(w.main));
    expect(w.d2.store.state.people[4].notes).toBe('v5');
  });
});

describe('rows and positions stand or fall together', () => {
  it('an error in the position write rolls the rows back; a good write holds both', async () => {
    const w = await makeWorld();
    const org = w.d2.org;
    const row = { n: 1, tbl: 'kv', key: 'notes|n9', data: JSON.stringify({ id: 'n9', text: 'x' }) };
    const bad = () =>
      applyRemote(w.d2.store, [row], { desk: 'main', name: 'Κύριο' }, org, undefined, {
        inTx: (db) => {
          db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('mgot', 'zz:1')");
          throw new Error('boom');
        },
      });
    expect(bad).toThrow('boom');
    expect(w.d2.store.state.notes ?? []).toEqual([]);
    expect(posOf(w.d2, DESK_KEYS.mgot)?.n).not.toBe(1);
    applyRemote(w.d2.store, [row], { desk: 'main', name: 'Κύριο' }, org, undefined, {
      inTx: (db) => db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('mgot', 'zz:1')"),
    });
    expect(w.d2.store.state.notes).toHaveLength(1);
    expect(posOf(w.d2, DESK_KEYS.mgot)).toEqual({ base: 'zz', n: 1 });
  });
  it('a position alone (no rows) is written with no audit line', async () => {
    const w = await makeWorld();
    const audits = w.d2.store.audit().length;
    applyRemote(w.d2.store, [], { desk: 'main', name: 'Κύριο' }, w.d2.org, undefined, {
      inTx: (db) => db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('mgot', 'zz:2')"),
    });
    expect(posOf(w.d2, DESK_KEYS.mgot)).toEqual({ base: 'zz', n: 2 });
    expect(w.d2.store.audit().length).toBe(audits);
  });
});

describe('no desks, no work', () => {
  it('an office with one desk runs no round and writes no file', async () => {
    const w = await makeWorld();
    const plain = readOrg(null, () => 'office-1');
    const res = applyRemote(
      w.main.store,
      [{ n: 1, tbl: 'person', key: '1', data: '{}' }],
      { desk: 'x', name: 'x' },
      plain,
      undefined,
      { inTx: () => {} },
    );
    expect(res).toEqual({ applied: 0, skipped: 0 });
    expect(fs.readdirSync(w.folder)).toEqual([]);
  });
});

describe('no clock', () => {
  it('olderCopy: the same base and a lower next only; another base is always read', () => {
    expect(olderCopy({ base: 'B', n: 5 }, { base: 'B', next: 4 })).toBe(true);
    expect(olderCopy({ base: 'B', n: 5 }, { base: 'B', next: 5 })).toBe(false);
    expect(olderCopy({ base: 'B', n: 5 }, { base: 'C', next: 1 })).toBe(false);
    expect(olderCopy(undefined, { base: 'B', next: 1 })).toBe(false);
    // equal next: the rows are the same, a lower confirmation of the same series is a copy from before
    const acks = (n: number, base = 'M') => ({ kept: { base: 'M', n: 7 }, file: { base, n } });
    expect(olderCopy({ base: 'B', n: 5 }, { base: 'B', next: 5 }, acks(6))).toBe(true);
    expect(olderCopy({ base: 'B', n: 5 }, { base: 'B', next: 5 }, acks(7))).toBe(false);
    expect(olderCopy({ base: 'B', n: 5 }, { base: 'B', next: 5 }, acks(1, 'M2'))).toBe(false);
  });
  it('a clock that goes 5 days back still gets its new files read, on main and on a desk', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'a');
    await round(w.d2, w.folder, '2026-12-20T10:00:00');
    await round(w.main, w.folder, '2026-12-20T10:01:00');
    expect(w.main.store.state.people[0].notes).toBe('a');
    editPerson(w.d2, 1, 'b');
    await round(w.d2, w.folder, '2026-12-15T10:00:00'); // clock corrected backwards
    const r = await round(w.main, w.folder, '2026-12-15T10:01:00');
    expect(r.applied).toBe(1);
    expect(w.main.store.state.people[0].notes).toBe('b');
    addNote(w.main, 'n1', 'x'); // a main area the desk reads: main clock back as well
    await round(w.main, w.folder, '2026-12-10T10:00:00');
    expect((await round(w.d2, w.folder, '2026-12-11T10:00:00')).applied).toBeGreaterThan(0);
    expect(w.d2.store.state.notes?.map((n) => n.id)).toEqual(['n1']);
  });
  it('an older copy of a file of the same series is skipped, whatever its time says', async () => {
    const w = await makeWorld();
    const file = path.join(w.folder, deskPackName('office-1', 'd2'));
    editPerson(w.d2, 1, 'v1');
    await round(w.d2, w.folder, '2026-12-16T10:00:00');
    const old = fs.readFileSync(file);
    editPerson(w.d2, 1, 'v2');
    await round(w.d2, w.folder, '2026-12-14T10:00:00'); // the newer file has the EARLIER time
    await round(w.main, w.folder);
    expect(w.main.store.state.people[0].notes).toBe('v2');
    fs.writeFileSync(file, old);
    expect((await round(w.main, w.folder)).applied).toBe(0);
    expect(w.main.store.state.people[0].notes).toBe('v2');
  });
});

describe('the list of desks travels', () => {
  const move = (
    w: Awaited<ReturnType<typeof makeWorld>>,
    id: string,
    areas: Parameters<typeof setDeskAreas>[2],
  ): void => {
    const r = setDeskAreas(w.main.org, id, areas);
    if (!r.ok) throw new Error(r.error);
    w.main.org = r.org;
  };
  it('an area moved from desk A to desk B: A refuses, B accepts, old rows are skipped and counted', async () => {
    const w = await makeWorld();
    editPerson(w.d2, 1, 'old'); // d2 owns people; main has not read this file yet
    await round(w.d2, w.folder);
    move(w, 'd3', ['duty', 'people']);
    expect(desksDiffer(w.d2.org, w.main.org.desks ?? [])).toBe(true);
    const r = await round(w.main, w.folder);
    expect(r.applied).toBe(0);
    expect(r.skipped).toBe(1);
    expect(w.main.store.state.people[0].notes).not.toBe('old');
    expect(r.lines.join(' ')).toContain('1 δεν μπήκαν');
    await round(w.d2, w.folder);
    await round(w.d3, w.folder);
    setDeskOrg(w.d2.org);
    const s = w.d2.store.state;
    const next = { ...s, people: s.people.map((p) => (p.id === 2 ? { ...p, notes: 'z' } : p)) };
    expect(commandMask(s, next)?.ok).toBe(false); // d2 no longer owns people: refused
    setDeskOrg(w.d3.org);
    expect(commandMask(s, next)).toMatchObject({ ok: true, dropped: [] });
    editPerson(w.d3, 2, 'by d3');
    await rounds(w, [w.d3, w.main, w.d2]);
    expect(w.main.store.state.people[1].notes).toBe('by d3');
    expect(w.d2.store.state.people[1].notes).toBe('by d3');
  });
  it('a desk that is taken out of the list applies nothing and writes no file', async () => {
    const w = await makeWorld();
    await round(w.main, w.folder);
    const r = removeDesk(w.main.org, 'd3');
    if (!r.ok) throw new Error(r.error);
    w.main.org = r.org;
    editPerson(w.main, 5, 'm');
    await round(w.main, w.folder);
    fs.rmSync(path.join(w.folder, deskPackName('office-1', 'd3')), { force: true });
    const res = await round(w.d3, w.folder);
    expect(res.ok).toBe(true);
    expect(res.lines).toEqual([REMOVED_LINE]);
    expect(res.applied).toBe(0);
    expect(w.d3.store.state.people[4].notes).not.toBe('m');
    expect(fs.existsSync(path.join(w.folder, deskPackName('office-1', 'd3')))).toBe(false);
  });
  it('a file with no list keeps the own list', () => {
    const p = readDeskPack({ ...pack(), meta: pack().meta });
    expect(p?.meta.desks).toBeUndefined();
    const withList = readDeskPack({
      ...pack(),
      meta: {
        ...pack().meta,
        desks: [
          { id: 'main', name: 'K' },
          { id: 'd2', name: 'D', areas: ['people', 'zzz'] },
        ],
      },
    });
    expect(withList?.meta.desks?.[1].areas).toEqual(['people']);
  });
});

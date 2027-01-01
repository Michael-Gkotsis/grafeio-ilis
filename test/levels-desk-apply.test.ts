// L3.3a: settings rows per key with desks, the fold for the office above, rows of another desk into the live database, replay.
import { describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Database } from 'sql.js';
import { Store } from '../src/main/db';
import { journalSince, type JournalRow } from '../src/main/shared/db/journal';
import { applyRowsToDb } from '../src/main/shared/db/applyChanges';
import { applyRemote, replayOwn } from '../src/main/shared/db/remoteApply';
import { readAnyPack } from '../src/main/features/org/packs';
import { journalCtxOf } from '../src/main/features/org/journalCtx';
import { sendPackage } from '../src/main/features/org/sendPack';
import {
  SETTINGS_DESK,
  addDesk,
  applyRows,
  foldSettings,
  hasDesks,
  ownRowsSince,
  readOrg,
  rowDeskArea,
  type ChangeRow,
  type DeskArea,
  type OrgFile,
  type RowTarget,
} from '../src/core/org';
import { fakeState } from './fixtures';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gi-dapp-'));
const dbOf = (st: Store): Database => (st as unknown as { db: Database }).db;
const rowsOf = (st: Store, n = 0): JournalRow[] => journalSince(dbOf(st), n);

/** An org file for the PC `self`: the main desk plus «3ο Γραφείο» (`d3`) with `areas`. */
function orgOf(self: string, areas: DeskArea[] = ['people']): OrgFile {
  const base = { ...readOrg(null, () => 'office-1'), desk: 'main' };
  const r = addDesk(base, '3ο Γραφείο', areas, 'd3');
  if (!r.ok) throw new Error(r.error);
  return { ...r.org, desk: self };
}

async function open(org: OrgFile | null, dir = tmp(), seed = true): Promise<Store> {
  const st = new Store(dir, WASM);
  await st.open();
  if (seed && !st.state.people.length) {
    st.commit(fakeState(5));
    st.flush();
  }
  if (org) st.setJournal(journalCtxOf(org));
  return st;
}

const row = (n: number, tbl: string, key: string, v: unknown): ChangeRow => ({
  n,
  tbl,
  key,
  data: v === null ? null : JSON.stringify(v),
});
const D3 = { desk: 'd3', name: '3ο Γραφείο' };

describe('journal rows of settings', () => {
  it('with desks: one row for each changed key, none for a local key, none for printed', async () => {
    const org = orgOf('main');
    const st = await open(org);
    const s0 = st.state;
    const settings = { ...s0.settings, unitName: 'ΧΧ', tz: 'system', place: 'ΧΩΡΟΣ' } as typeof s0.settings;
    st.commit({ ...s0, settings, printed: { '2026-10-15': { hkai: 'x' } } as never });
    const rows = rowsOf(st).map((r) => [r.tbl, r.key, r.area, r.data]);
    expect(rows).toEqual([
      ['kv', 'settings|unitName', 'settings', '"ΧΧ"'],
      ['kv', 'settings|place', 'settings', '"ΧΩΡΟΣ"'],
    ]);
    // a removed key = null data
    const { place: _p, ...rest } = settings as unknown as Record<string, unknown>;
    st.commit({ ...st.state, settings: rest as never });
    expect(rowsOf(st).at(-1)).toMatchObject({ key: 'settings|place', data: null });
  });
  it('without desks: ONE whole row, as before (also for printed)', async () => {
    const org = {
      ...readOrg(null, () => 'office-1'),
      parent: { id: 'p', name: 'Μονάδα', level: 'unit' },
    } as unknown as OrgFile;
    expect(journalCtxOf(org)?.desks).toBeUndefined();
    const st = await open(org);
    const s0 = st.state;
    st.commit({ ...s0, settings: { ...s0.settings, unitName: 'ΧΧ', tz: 'system' }, printed: { a: 1 } as never });
    expect(rowsOf(st).map((r) => r.key)).toEqual(['settings', 'printed|a']);
  });
  it('the local keys are exactly the per-PC ones', () => {
    const local = Object.entries(SETTINGS_DESK)
      .filter(([, a]) => a === 'local')
      .map(([k]) => k)
      .sort();
    expect(local).toEqual(
      [
        'tz',
        'clockFix',
        'hide',
        'rev',
        'reqFrom',
        'baselineReviewed',
        'setupDone',
        'outputDir',
        'newDirs',
        'sources',
        'forms',
        'svcGeneral',
        'svcFrom',
        'tplProfiles',
        'hdTpl',
        'todayViews',
        'todayPage',
      ].sort(),
    );
    expect(rowDeskArea('kv', 'printed|x')).toBe('local');
    expect(rowDeskArea('kv', 'notes|n1')).toBe('any');
  });
});

describe('applyRows and the fold', () => {
  const fake = (kv: Record<string, string | null>): RowTarget & { kv: Record<string, string | null> } => ({
    kv,
    put: () => {},
    del: () => {},
    getKv: (k) => kv[k] ?? null,
    putKv: (k, j) => {
      kv[k] = j;
    },
  });
  it('settings|key sets or deletes one key and keeps the rest', () => {
    const t = fake({ settings: JSON.stringify({ a: 1, b: 2 }) });
    applyRows(
      t,
      [row(1, 'kv', 'settings|a', 5), row(2, 'kv', 'settings|b', null), row(3, 'kv', 'settings|c', { x: 1 })],
      () => undefined,
    );
    expect(JSON.parse(t.kv.settings as string)).toEqual({ a: 5, c: { x: 1 } });
  });
  it('a copy never breaks on such a row when it has no settings yet', () => {
    const t = fake({});
    applyRows(t, [row(1, 'kv', 'settings|a', 1)], () => undefined);
    expect(JSON.parse(t.kv.settings as string)).toEqual({ a: 1 });
  });
  it('foldSettings: one row `settings` with the whole value at the number of the last one; the others stay', () => {
    const rows = [
      row(4, 'person', '1', { id: 1 }),
      row(5, 'kv', 'settings|a', 1),
      row(6, 'guard', 'd', {}),
      row(7, 'kv', 'settings|b', 2),
    ];
    const whole = vi.fn(() => '{"a":1,"b":2}');
    expect(foldSettings(rows, whole)).toEqual([
      rows[0],
      rows[2],
      { n: 7, tbl: 'kv', key: 'settings', data: '{"a":1,"b":2}' },
    ]);
    const none = [rows[0], rows[2]];
    expect(foldSettings(none, whole)).toBe(none);
    expect(whole).toHaveBeenCalledTimes(1);
  });
  it('foldSettings: whole `settings` rows alone (an office with no desks) stay as they are; per-key rows with no text throw', () => {
    const whole = [row(3, 'kv', 'settings', { a: 1 }), row(4, 'person', '1', { id: 1 })];
    const never = vi.fn(() => null);
    expect(foldSettings(whole, never)).toBe(whole);
    expect(never).not.toHaveBeenCalled();
    expect(() => foldSettings([row(5, 'kv', 'settings|a', 1)], never)).toThrow();
  });
  it('an office of today applies the folded package of a desk office (the L2.6 apply of a copy)', async () => {
    const org = orgOf('main');
    const src = await open(org);
    const copyDir = tmp();
    fs.copyFileSync(path.join((src as unknown as { dataDir: string }).dataDir, 'ilh.db'), path.join(copyDir, 'ilh.db'));
    const s0 = src.state;
    src.commit({ ...s0, settings: { ...s0.settings, unitName: 'ΝΕΟ', place: 'Π', tz: 'system' } });
    src.flush();
    const rows = rowsOf(src).map((r) => ({ n: r.n, tbl: r.tbl, key: r.key, data: r.data }));
    expect(rows.every((r) => r.key.startsWith('settings|'))).toBe(true);
    const folded = foldSettings(rows, () => JSON.stringify(src.state.settings));
    expect(folded.map((r) => r.key)).toEqual(['settings']);
    const copy = await open(null, copyDir, false);
    applyRowsToDb(dbOf(copy), folded);
    copy.close();
    const again = await open(null, copyDir, false);
    const keep = (x: object): object => ({ ...x, reqFrom: undefined }); // reqFrom is set at every open (per PC)
    expect(keep(again.state.settings)).toEqual(keep(src.state.settings));
    expect(again.state.settings.unitName).toBe('ΝΕΟ');
  });
  it('sendPackage folds the settings rows it carries', () => {
    const base = orgOf('main');
    const org = {
      ...base,
      self: { ...base.self, name: 'Ίλη' },
      parent: { id: 'p', name: 'Μονάδα', level: 'unit' },
    } as unknown as OrgFile;
    const dir = tmp();
    const env = { schema: 9, appVersion: '1.0.0' };
    const rows = [
      { n: 3, office: 'office-1', desk: 'main', area: 'settings', tbl: 'kv', key: 'settings|a', data: '1' },
      { n: 4, office: 'office-1', desk: 'main', area: 'settings', tbl: 'kv', key: 'settings|b', data: '2' },
    ] as JournalRow[];
    const peek = { head: { base: 'b', next: 5, first: 3 }, rows };
    const full = { base: 'b', n: 2 };
    const r = sendPackage(
      dir,
      { ...org, acked: full, full } as OrgFile,
      '2026-12-16_100000',
      env,
      peek,
      1e9,
      () => new Uint8Array(1),
      () => '{"z":1}',
    );
    expect(r).toMatchObject({ ok: true, kind: 'changes' });
    if (!r.ok) return;
    const got = readAnyPack(fs.readFileSync(r.file));
    // one row for each number from..to: the office above counts them, so the folded one leaves an empty row
    expect(got.ok && got.rows).toEqual([
      { n: 3, tbl: 'kv', key: 'none|', data: null },
      { n: 4, tbl: 'kv', key: 'settings', data: '{"z":1}' },
    ]);
  });
});

describe('live apply', () => {
  const personRow = (n: number, id: number, patch: object = {}) => {
    const p = { ...fakeState(5).people[id - 1], ...patch };
    return row(n, 'person', String(id), p);
  };

  it('main desk: owner rows go in, others are skipped, rows are journaled with the origin desk, one audit line, one event', async () => {
    const org = orgOf('main', ['people']);
    const st = await open(org);
    const before = rowsOf(st).length;
    const notify = vi.fn();
    const rows = [
      personRow(1, 2, { notes: 'από το 3ο' }), // people: owned by d3
      row(2, 'guard', '2026-10-15', {}), // duty: main
      row(3, 'kv', 'printed|x', 1), // local
      row(4, 'kv', 'settings|tz', 'system'), // local
      row(5, 'kv', 'settings|unitName', 'ΧΧ'), // forms: main
      row(6, 'kv', 'notes|n1', { id: 'n1', text: 'σημείωση' }), // any
      row(7, 'kv', 'settings', { a: 1 }), // a whole settings row of a desk: never
    ];
    const r = applyRemote(st, rows, D3, org, notify);
    expect(r).toEqual({ applied: 2, skipped: 5 });
    expect(st.state.people[1].notes).toBe('από το 3ο');
    expect(st.state.notes).toEqual([{ id: 'n1', text: 'σημείωση' }]);
    expect(st.state.guards['2026-10-15']).toBeUndefined();
    const added = rowsOf(st).slice(before);
    expect(added.map((x) => [x.desk, x.office, x.tbl, x.key])).toEqual([
      ['d3', 'office-1', 'person', '2'],
      ['d3', 'office-1', 'kv', 'notes|n1'],
    ]);
    const line = st.audit(1)[0];
    expect(line).toMatchObject({
      text: 'Ήρθαν 2 αλλαγές από το 3ο Γραφείο (5 δεν μπήκαν).',
      source: 'auto',
      undoable: false,
    });
    expect(notify).toHaveBeenCalledTimes(1);
    // the file on disk has it (one write)
    const re = await open(null, (st as unknown as { dataDir: string }).dataDir, false);
    expect(re.state.people[1].notes).toBe('από το 3ο');
  });

  it('a non-main desk applies but does not journal rows of others', async () => {
    const org = orgOf('d3', ['people']);
    const st = await open(org);
    const before = rowsOf(st).length;
    const r = applyRemote(
      st,
      [row(1, 'guard', '2026-10-16', { x: 1 } as never), personRow(2, 1, { notes: 'ΧΧ' })],
      { desk: 'main', name: 'Κύριο γραφείο' },
      org,
    );
    expect(r).toEqual({ applied: 1, skipped: 1 }); // the person row is d3's own area: main may not write it
    expect(st.state.guards['2026-10-16']).toBeTruthy();
    expect(rowsOf(st).length).toBe(before);
    expect(st.audit(1)[0].text).toBe('Ήρθε 1 αλλαγή από το Κύριο γραφείο (1 δεν μπήκαν).');
  });

  it('no desks, no rows, or nothing allowed: nothing is written', async () => {
    const plain = readOrg(null, () => 'office-1');
    const st = await open(plain);
    const notify = vi.fn();
    expect(applyRemote(st, [personRow(1, 1, { notes: 'x' })], D3, plain, notify)).toEqual({ applied: 0, skipped: 0 });
    const org = orgOf('main');
    expect(hasDesks(org)).toBe(true);
    expect(applyRemote(st, [], D3, org, notify)).toEqual({ applied: 0, skipped: 0 });
    const audits = st.audit().length;
    expect(applyRemote(st, [row(1, 'guard', 'd', {})], D3, org, notify)).toEqual({ applied: 0, skipped: 1 });
    expect(st.audit().length).toBe(audits);
    expect(notify).not.toHaveBeenCalled();
    expect(st.state.notes ?? []).toEqual([]);
  });

  it('an undoable action that touched the same record is no longer undoable; others stay', async () => {
    const org = orgOf('main', ['people']);
    const st = await open(org);
    const act = (text: string, next: typeof st.state) => {
      const patch = st.commit(next);
      st.addAudit({ at: '10:00', day: '2026-10-15', text, files: [], source: 'app', undoable: true }, patch);
    };
    act('A', { ...st.state, people: st.state.people.map((p) => (p.id === 3 ? { ...p, notes: 'a' } : p)) });
    act('B', { ...st.state, people: st.state.people.map((p) => (p.id === 2 ? { ...p, notes: 'b' } : p)) });
    act('C', { ...st.state, settings: { ...st.state.settings, unitName: 'ΖΖ' } });
    expect(st.lastUndoable()?.text).toBe('C');
    applyRemote(st, [personRow(1, 2, { notes: 'remote' })], D3, org);
    expect(st.lastUndoable()?.text).toBe('C'); // settings were not touched
    applyRemote(st, [row(2, 'kv', 'settings|place', 'Π')], { desk: 'main', name: 'x' }, { ...org, desk: 'd3' });
    expect(st.lastUndoable()?.text).toBe('A'); // B (person 2) and C (whole settings) are closed
  });

  it('settings|key from a desk that owns it changes only that key', async () => {
    const org = orgOf('main', ['hkai']);
    const st = await open(org);
    const unit = st.state.settings.unitName;
    const r = applyRemote(
      st,
      [row(1, 'kv', 'settings|hkai', { rows: [] }), row(2, 'kv', 'settings|unitName', 'ΛΑΘΟΣ')],
      D3,
      org,
    );
    expect(r).toEqual({ applied: 1, skipped: 1 });
    expect(st.state.settings.unitName).toBe(unit);
    expect(st.state.settings.hkai).toEqual({ rows: [] });
  });
});

describe('replay of own rows on a full database', () => {
  it('ownRowsSince keeps the rows of the desk above the confirmed number', () => {
    const rs = [
      { n: 1, desk: 'd3' },
      { n: 2, desk: 'main' },
      { n: 4, desk: 'd3' },
      { n: 3, desk: 'd3' },
    ];
    expect(ownRowsSince(rs, 1, 'd3').map((r) => r.n)).toEqual([3, 4]);
    expect(ownRowsSince(rs, 4, 'd3')).toEqual([]);
  });

  it('full db from main + 3 own rows replayed = the state main has after taking those rows', async () => {
    const mainDir = tmp();
    const main = await open(null, mainDir);
    const fullFile = path.join(tmp(), 'ilh.db');
    fs.copyFileSync(path.join(mainDir, 'ilh.db'), fullFile);
    // the desk d3 changes three people (its area) with the journal on
    const orgD3 = orgOf('d3', ['people']);
    const dDir = tmp();
    fs.copyFileSync(fullFile, path.join(dDir, 'ilh.db'));
    const d3 = await open(orgD3, dDir, false);
    const changed = (s: typeof d3.state, id: number) => ({
      ...s,
      people: s.people.map((p) => (p.id === id ? { ...p, notes: 'Δ' + id } : p)),
    });
    for (const id of [1, 2, 3]) d3.commit(changed(d3.state, id));
    const own = ownRowsSince(rowsOf(d3), 0, 'd3');
    expect(own).toHaveLength(3);
    const wire = own.map((r) => ({ n: r.n, tbl: r.tbl, key: r.key, data: r.data }));
    // main takes the rows
    const orgMain = orgOf('main', ['people']);
    main.setJournal(journalCtxOf(orgMain));
    applyRemote(main, wire, D3, orgMain);
    // a new full database from main (before those rows) and the replay on top
    const freshDir = tmp();
    fs.copyFileSync(fullFile, path.join(freshDir, 'ilh.db'));
    const fresh = await open(orgD3, freshDir, false);
    const notify = vi.fn();
    const r = replayOwn(fresh, wire, orgD3, notify);
    expect(r).toEqual({ applied: 3, skipped: 0 });
    expect(JSON.stringify(fresh.state.people)).toBe(JSON.stringify(main.state.people));
    // journaled again as own changes with new numbers
    expect(rowsOf(fresh).map((x) => [x.desk, x.key])).toEqual([
      ['d3', '1'],
      ['d3', '2'],
      ['d3', '3'],
    ]);
    expect(fresh.audit(1)[0].text).toBe('Ξαναμπήκαν 3 δικές σου αλλαγές.');
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('a replay never writes a row of an area the desk does not own', async () => {
    const org = orgOf('d3', ['people']);
    const st = await open(org);
    const r = replayOwn(st, [row(1, 'guard', '2026-10-17', { y: 1 } as never)], org);
    expect(r).toEqual({ applied: 0, skipped: 1 });
  });
});

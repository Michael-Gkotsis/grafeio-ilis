// L6.4: the numbers of an office with NO app go up the tree. The tree names it (`noApp`), the package carries its `sums.json`,
// the office above keeps it only when it is a `noApp` entry of that child's tree, and «Όλη η Μονάδα» reads it with the sums of sums.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import {
  applyTree,
  belowAnswer,
  readOrg,
  readSums,
  takeSums,
  treeOf,
  type OrgFile,
  type SumsFile,
} from '../src/core/org';
import { ALL, scopePlan } from '../src/renderer/app/scopeModel';
import { lineWords } from '../src/core/org/takeWords';
import { officeRowsOf } from '../src/main/shared/db/mirror';
import { readSumsFile, writeSumsFile } from '../src/main/shared/facts/sums';
import { makeChangePack, makePack, readAnyPack } from '../src/main/features/org/packs';
import { buildRelay } from '../src/main/features/org/relayUp';
import { takeSumsOf } from '../src/main/features/org/relayTake';
import { sumsOut } from '../src/main/features/org/sumsUp';
import { deliver, edit, makeChain, send, tmp, WASM } from './support/relay-world';

const co = (id: string) => ({ id, level: 'company' as const, name: id });
const row = (total: number, apo = 0) => ({ total, apo, kol: 0, avail: total - apo, guardsN: 1 });
const sumsOf = (days: Record<string, ReturnType<typeof row>>, at = '2026-12-17T10:00:00', file = 'f.xlsx'): SumsFile =>
  takeSums(null, days, at, file);
const DAY = '2026-12-17';
const raw = (file: string): Record<string, unknown> => JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8'));

describe('core: the tree names an office with no app', () => {
  const unit: OrgFile = { self: co('U'), children: [co('C1'), { ...co('N'), noApp: true }], remindDays: 1 };

  it('treeOf lists a child with no app with noApp, and keeps it for a deep entry', () => {
    const t = treeOf({
      ...unit,
      below: [
        { ...co('P'), up: 'C1', via: 'C1', noApp: true },
        { ...co('Q'), up: 'C1', via: 'C1' },
      ],
    });
    expect(t.map((x) => [x.id, x.noApp ?? false])).toEqual([
      ['C1', false],
      ['N', true],
      ['P', true],
      ['Q', false],
    ]);
  });

  it('applyTree keeps noApp and the place of an entry that stays; belowAnswer skips it', () => {
    const base: OrgFile = { self: co('B'), children: [co('U')], remindDays: 1 };
    const a = applyTree(
      base,
      'U',
      treeOf(unit).filter((t) => t.id === 'N'),
    );
    expect(a.org.below).toEqual([{ ...co('N'), noApp: true, up: 'U', via: 'U' }]);
    const last = { at: 'a', file: 'f', form: true as const };
    const kept: OrgFile = { ...a.org, below: a.org.below?.map((b) => ({ ...b, last })) };
    expect(applyTree(kept, 'U', [{ ...co('N'), noApp: true, up: 'U' }]).org).toBe(kept);
    expect(belowAnswer(kept, 'U')).toEqual({});
    const mixed: OrgFile = { ...kept, below: [...(kept.below ?? []), { ...co('Q'), up: 'U', via: 'U' }] };
    expect(belowAnswer(mixed, 'U')).toEqual({ Q: 'full' });
  });

  it('readOrg keeps noApp and last.form of a below entry and of a tree', () => {
    const json = {
      self: co('B'),
      children: [co('U')],
      remindDays: 1,
      below: [{ ...co('N'), up: 'U', via: 'U', noApp: true, last: { at: 'a', file: 'f', form: true } }],
    };
    expect(readOrg(json, () => 'new').below?.[0]).toMatchObject({
      noApp: true,
      last: { at: 'a', file: 'f', form: true },
    });
  });

  it('a scope «Όλη η Μονάδα» lists a deep noApp office with numbers, never as a copy', () => {
    const org: OrgFile = {
      ...{ self: co('B'), children: [co('U')], remindDays: 1 },
      below: [{ ...co('N'), up: 'U', via: 'U', noApp: true, last: { at: 'a', file: 'f', form: true } }],
    };
    const all = scopePlan(org, ALL);
    expect(all.joined.map((o) => o.id)).toEqual([]);
    expect(all.numbers?.map((o) => o.id)).toEqual(['N']);
  });
});

describe('main: the package field `sums`', () => {
  const meta = {
    v: 1 as const,
    from: co('U'),
    to: co('B'),
    at: '2026-12-17T10:00:00',
    schema: 3,
    appVersion: 't',
  };
  const db = Buffer.from('db');

  it('round trip, full and changes; a bad or repeated entry is dropped', () => {
    const s = sumsOf({ [DAY]: row(10, 1) });
    const full = readAnyPack(makePack(meta, db, undefined, [{ id: 'N', file: s }]));
    expect(full.ok && full.sums).toEqual([{ id: 'N', file: s }]);
    const ch = readAnyPack(
      makeChangePack({ ...meta, kind: 'changes', seq: { base: 'b', from: 1, to: 1 } }, [], undefined, [
        { id: 'N', file: s },
      ]),
    );
    expect(ch.ok && ch.sums).toEqual([{ id: 'N', file: s }]);
    const odd = gunzipSync(makePack(meta, db, undefined, [{ id: 'N', file: s }])).toString('utf8');
    const j = JSON.parse(odd) as { sums: unknown[] };
    j.sums.push({ id: 'N', file: s }, { id: 'M', file: { v: 2 } }, 'junk');
    const bad = readAnyPack(gzipSync(JSON.stringify(j)));
    expect(bad.ok && bad.sums.map((x) => x.id)).toEqual(['N']);
  });

  it('without sums the bytes are the same as before (no `sums` key)', () => {
    expect(makePack(meta, db).equals(makePack(meta, db, undefined, []))).toBe(true);
    expect('sums' in (JSON.parse(gunzipSync(makePack(meta, db)).toString('utf8')) as object)).toBe(false);
    const ch = makeChangePack({ ...meta, kind: 'changes', seq: { base: 'b', from: 1, to: 1 } }, []);
    expect('sums' in (JSON.parse(gunzipSync(ch).toString('utf8')) as object)).toBe(false);
    const p = readAnyPack(makePack(meta, db));
    expect(p.ok && p.sums).toEqual([]);
  });

  it('sumsOut: only noApp offices of the subtree that have a file, and only with an office above', () => {
    const dir = tmp('gil-sumsup-');
    writeSumsFile(dir, 'N', sumsOf({ [DAY]: row(5) }));
    const org: OrgFile = {
      self: co('U'),
      parent: co('B'),
      children: [co('C'), { ...co('N'), noApp: true }, { ...co('E'), noApp: true }],
      below: [{ ...co('D'), up: 'C', via: 'C', noApp: true }],
      remindDays: 1,
    };
    writeSumsFile(dir, 'D', sumsOf({ [DAY]: row(7) }));
    writeSumsFile(dir, 'C', sumsOf({ [DAY]: row(9) })); // a copy office: never sent
    expect(sumsOut(dir, org).map((x) => x.id)).toEqual(['N', 'D']);
    expect(sumsOut(dir, { ...org, parent: undefined })).toEqual([]);
    expect(sumsOut(tmp('gil-sumsup-'), org)).toEqual([]);
  });

  it('buildRelay carries the sums with no relayOn, and skips a noApp office as an item', () => {
    const dir = tmp('gil-sumsup-');
    writeSumsFile(dir, 'N', sumsOf({ [DAY]: row(5) }));
    const org: OrgFile = { self: co('U'), parent: co('B'), children: [{ ...co('N'), noApp: true }], remindDays: 1 };
    const r = buildRelay(dir, org, '2026-12-17T10:00:00', 3, 't');
    expect(r.items).toEqual([]);
    expect(r.sent).toEqual({});
    expect(r.sums.map((x) => x.id)).toEqual(['N']);
  });
});

describe('main: taking the sums', () => {
  const org: OrgFile = {
    self: co('B'),
    children: [co('U')],
    below: [
      { ...co('N'), up: 'U', via: 'U', noApp: true },
      { ...co('Q'), up: 'U', via: 'U' },
    ],
    remindDays: 1,
  };

  it('accepts only a noApp entry of that child; writes only when different; sets last', () => {
    const dir = tmp('gil-sumstake-');
    const s = sumsOf({ [DAY]: row(10, 2) }, '2026-12-17T10:00:00', 'a.xlsx');
    const first = takeSumsOf(dir, org, 'U', [
      { id: 'N', file: s },
      { id: 'Q', file: s }, // a copy office: refused
      { id: 'Z', file: s }, // not in the tree: refused
      { id: 'U', file: s }, // a child: refused
    ]);
    expect(first.changed).toBe(1);
    expect(first.ignored.sort()).toEqual(['Q', 'U', 'Z']);
    expect(first.org.below?.find((b) => b.id === 'N')?.last).toEqual({ at: s.at, file: 'a.xlsx', form: true });
    expect(first.org.below?.find((b) => b.id === 'Q')?.last).toBeUndefined();
    expect(readSumsFile(dir, 'N')).toEqual(s);
    expect(fs.existsSync(path.join(dir, 'orgs', 'Q', 'sums.json'))).toBe(false);
    // the same again: no write, the same org object
    const file = path.join(dir, 'orgs', 'N', 'sums.json');
    const t0 = fs.statSync(file).mtimeMs;
    fs.utimesSync(file, new Date(2020, 0, 1), new Date(2020, 0, 1));
    const again = takeSumsOf(dir, first.org, 'U', [{ id: 'N', file: s }]);
    expect(again.changed).toBe(0);
    expect(again.org).toBe(first.org);
    expect(fs.statSync(file).mtimeMs).toBeLessThan(t0);
    // a newer take replaces it; an older one does not
    const newer = sumsOf({ [DAY]: row(11) }, '2026-12-18T09:00:00', 'b.xlsx');
    const n = takeSumsOf(dir, first.org, 'U', [{ id: 'N', file: newer }]);
    expect(n.changed).toBe(1);
    expect(n.org.below?.find((b) => b.id === 'N')?.last?.file).toBe('b.xlsx');
    expect(takeSumsOf(dir, n.org, 'U', [{ id: 'N', file: s }]).changed).toBe(0);
    expect(readSums(JSON.parse(fs.readFileSync(file, 'utf8')))?.days[DAY]?.total).toBe(11);
    // a package through another child cannot speak for N
    expect(takeSumsOf(dir, org, 'X', [{ id: 'N', file: s }]).changed).toBe(0);
  });

  it('a disk error is logged and nothing else changes', () => {
    const dir = tmp('gil-sumstake-');
    fs.mkdirSync(path.join(dir, 'orgs'));
    fs.writeFileSync(path.join(dir, 'orgs', 'N'), 'a file where the folder should be');
    const r = takeSumsOf(dir, org, 'U', [{ id: 'N', file: sumsOf({ [DAY]: row(1) }) }]);
    expect(r.changed).toBe(0);
    expect(r.org).toBe(org);
  });

  it('the take line says it only when numbers changed', () => {
    const base = { status: 'new' as const, text: 'x', facts: { kind: 'changes' as const, office: 'U', rows: 2 } };
    expect(lineWords({ ...base, facts: { ...base.facts, sums: 2 } }).text).toContain(
      '+ νούμερα 2 γραφείων χωρίς εφαρμογή',
    );
    expect(lineWords(base).text).not.toContain('νούμερα');
    // a package taken before that brings only new numbers never says «Δεν άλλαξε τίποτα»
    const seen = lineWords({ status: 'new', text: 'x', facts: { kind: 'seen', office: 'U', sums: 1 } });
    expect(seen.text).toBe('U: το πακέτο το είχα πάρει. Νέα νούμερα 1 γραφείου χωρίς εφαρμογή.');
    expect(seen.tone).toBe('ok');
  });
});

describe('a chain: brigade <- unit <- an office with no app', () => {
  it('the numbers go up, are kept once, and the sums of sums include them', async () => {
    const [b, u] = await makeChain(['B', 'U']);
    // the unit has an office below with no app: its form was taken before (sums.json + last.form)
    const n = {
      ...co('N'),
      noApp: true as const,
      last: { at: '2026-12-17T08:00:00', file: 'n.xlsx', form: true as const },
    };
    u.org = { ...u.org, children: [n] };
    writeSumsFile(u.dir, 'N', sumsOf({ [DAY]: row(20, 3) }, n.last.at, 'n.xlsx'));
    edit(u, 1);
    const file = await send(u);
    expect(raw(file).sums).toHaveLength(1);
    const r = await deliver(b, file);
    expect(r.ok && r.status).toBe('new');
    expect(b.org.below).toEqual([
      { ...co('N'), noApp: true, up: 'U', via: 'U', last: { at: n.last.at, file: 'n.xlsx', form: true } },
    ]);
    expect(readSumsFile(b.dir, 'N')?.days[DAY]).toEqual(row(20, 3));
    expect(r.ok && r.facts?.sums).toBe(1);
    // a second package with the same numbers writes nothing new
    edit(u, 2);
    const t = fs.statSync(path.join(b.dir, 'orgs', 'N', 'sums.json')).mtimeMs;
    const r2 = await deliver(b, await send(u));
    expect(r2.ok && r2.facts?.sums).toBeUndefined();
    expect(fs.statSync(path.join(b.dir, 'orgs', 'N', 'sums.json')).mtimeMs).toBe(t);
    // «Όλη η Μονάδα» at the brigade: U (own row from its copy) with N under it, and the sum of both
    const lines = await officeRowsOf(b.dir, WASM, b.org.children, DAY, 1, b.org.below);
    expect(lines).toHaveLength(1);
    const sub = lines[0].sub ?? [];
    expect(sub.map((l) => [l.office.id, l.row])).toEqual([['N', row(20, 3)]]);
    expect(lines[0].row?.total).toBe((lines[0].own?.total ?? 0) + 20);
    expect(lines[0].row?.apo).toBe((lines[0].own?.apo ?? 0) + 3);
    // a company with no noApp office: no `sums` key at all
    const [, c] = await makeChain(['B2', 'C2']);
    edit(c, 1);
    expect('sums' in raw(await send(c))).toBe(false);
  });
});

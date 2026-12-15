// L2.8: what a take records: `last.rows` / `last.full` of the child, the `facts` of every line, and `answered` after the shared folder poll.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { makeChangePack, makePack, takePack, type TakeEnv } from '../src/main/features/org/packs';
import { pollFolderAsync, takeFiles } from '../src/main/features/org/service';
import { answerFilesIn } from '../src/main/features/org/receipts';
import type { OrgFile, PackMeta } from '../src/core/org';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-facts-'));
const unit = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
const co = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };
const org: OrgFile = { self: unit, children: [co], remindDays: 1 };
const meta = (at: string, extra: Partial<PackMeta> = {}): PackMeta => ({
  v: 1,
  from: co,
  to: unit,
  at,
  schema: 1,
  appVersion: 't',
  ...extra,
});
const env = (): TakeEnv => ({ dataDir: tmp(), schema: 5, validate: () => null });
const rows = [3, 4].map((n) => ({
  n,
  office: 'co-1',
  desk: 'main',
  area: 'people' as const,
  tbl: 'people',
  key: String(n),
  data: '{}',
}));

describe('a take records the kind of the package', () => {
  it('a full package: last.full and the facts', () => {
    const e = env();
    const r = takePack(
      e,
      org,
      makePack(meta('2026-12-11T07:55:00', { seq: { base: 'b', n: 2 } }), new Uint8Array([1])),
      'a.gil',
    );
    expect(r.ok && r.org.children[0].last).toEqual({ at: '2026-12-11T07:55:00', file: 'a.gil', full: true });
    expect(r.ok && r.facts).toEqual({ kind: 'full', office: '1ος Λόχος', at: '2026-12-11T07:55:00' });
  });
  it('a package of changes: last.rows, then «seen» for the same package, then needFull with the copy kept', () => {
    const e = env();
    const first = takePack(
      e,
      org,
      makePack(meta('2026-12-10T09:00:00', { seq: { base: 'b', n: 2 } }), new Uint8Array([1])),
      'a.gil',
    );
    if (!first.ok) throw new Error('first');
    const pack = makeChangePack(
      meta('2026-12-11T08:10:00', { kind: 'changes', seq: { base: 'b', from: 3, to: 4 }, desk: 'main' }),
      rows,
    );
    const second = takePack(e, first.org, pack, 'b.gil', () => null);
    expect(second.ok && second.org.children[0].last).toEqual({ at: '2026-12-11T08:10:00', file: 'b.gil', rows: 2 });
    expect(second.ok && second.facts).toEqual({
      kind: 'changes',
      office: '1ος Λόχος',
      rows: 2,
      at: '2026-12-11T08:10:00',
    });
    if (!second.ok) throw new Error('second');
    const again = takePack(e, second.org, pack, 'b.gil', () => null);
    expect(again.ok && again.facts?.kind).toBe('seen');
    const hole = makeChangePack(
      meta('2026-12-12T08:10:00', { kind: 'changes', seq: { base: 'b', from: 9, to: 9 }, desk: 'main' }),
      [{ ...rows[0], n: 9 }],
    );
    const bad = takePack(e, second.org, hole, 'c.gil', () => null);
    expect(bad.ok && bad.facts).toEqual({ kind: 'needFull', office: '1ος Λόχος', copyAt: '2026-12-11T08:10:00' });
    expect(bad.ok && bad.org.children[0].needFull).toBe(true);
  });
  it('takeFiles gives every line its facts', () => {
    const dir = tmp();
    const f = path.join(dir, 'a.gil');
    fs.writeFileSync(f, makePack(meta('2026-12-11T07:55:00', { seq: { base: 'b', n: 2 } }), new Uint8Array([1])));
    const r = takeFiles(env(), org, [f]);
    expect(r.lines[0]).toMatchObject({ status: 'new', facts: { kind: 'full' } });
  });
});

describe('the shared folder poll remembers the answer it wrote', () => {
  it('sets answered (place folder) on the child that got an answer', async () => {
    const folder = tmp();
    fs.writeFileSync(
      path.join(folder, 'a.gil'),
      makePack(meta('2026-12-11T07:55:00', { seq: { base: 'b', n: 2 } }), new Uint8Array([1])),
    );
    const r = await pollFolderAsync(env(), org, folder, async () => null, undefined, {
      at: () => '2026-12-15T10:00:00',
      appVersion: 't',
    });
    expect(r.answered).toHaveLength(1);
    expect(answerFilesIn(folder)).toHaveLength(1);
    expect(r.org.children[0].answered).toEqual({ at: '2026-12-15T10:00:00', place: 'folder', base: 'b', n: 2 });
  });
});

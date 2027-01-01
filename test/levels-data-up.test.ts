// The copy above is checked against the fingerprint its package carries (core/org/officeData.ts): real Stores, packages and
// answers (test/support/relay-world.ts).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import { SETTINGS_DESK, judgeOffice, readOrg, type DataPrint } from '../src/core/org';
import type { Settings } from '../src/core/model/settings';
import { childCells } from '../src/renderer/pages/exchange/model/cells';
import { answerBack, deliver, edit, makeChain, send, sqlJs, type Node } from './support/relay-world';

const copyOf = (top: Node, id: string) => path.join(top.dir, 'orgs', id, 'ilh.db');
const checkOf = (top: Node, id: string) => [...top.org.children, ...(top.org.below ?? [])].find((c) => c.id === id)!;

/** A fault in a copy: one person changed without any change list. */
async function plant(file: string): Promise<void> {
  const SQL = await sqlJs();
  const db = new SQL.Database(fs.readFileSync(file));
  const [id, data] = db.exec('SELECT id, data FROM person ORDER BY id LIMIT 1')[0].values[0];
  db.run('UPDATE person SET data = ? WHERE id = ?', [JSON.stringify({ ...JSON.parse(String(data)), ln: 'ΑΛΛΟΣ' }), id]);
  fs.writeFileSync(file, db.export());
  db.close();
}

/** The package file with its meta changed (`print: undefined` = as an older sender writes it). */
function rewrite(file: string, f: (p: DataPrint) => unknown): string {
  const o = JSON.parse(gunzipSync(fs.readFileSync(file)).toString()) as { meta: { print: DataPrint } };
  const meta = JSON.parse(JSON.stringify({ ...o.meta, print: f(o.meta.print) }));
  fs.writeFileSync(file, gzipSync(JSON.stringify({ ...o, meta })));
  return file;
}
const wrong = (p: DataPrint): DataPrint => ({ ...p, h: '0'.repeat(16), a: { ...p.a, people: '0'.repeat(16) } });

/** company -> unit with one full package taken and answered. */
async function pair() {
  const [unit, co] = await makeChain(['un', 'co']);
  edit(co, 0);
  edit(co, 0);
  await deliver(unit, await send(co));
  await answerBack(unit, co);
  return { unit, co };
}

describe('the copy above holds the same data', () => {
  it('full and changes say so; clashes of desks and local settings are not part of it', async () => {
    const { unit, co } = await pair();
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'same' });
    const local = Object.entries(SETTINGS_DESK).find(([, v]) => v === 'local')![0];
    const s = co.st.state;
    co.st.commit({
      ...s,
      settings: { ...s.settings, [local]: 'μόνο εδώ' } as unknown as Settings,
      deskClash: [{ id: 'c1', at: '2026-12-17T10:00:00', what: 'x', desks: ['main', 'd2'] } as never],
    });
    edit(co, 1);
    const r = await deliver(unit, await send(co));
    expect(r).toMatchObject({ status: 'new' });
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'same' });
    expect(checkOf(unit, 'co').needFull).toBeUndefined();
    // it is kept in org.json
    expect(readOrg(unit.org, () => 'x').children[0].check).toEqual(checkOf(unit, 'co').check);
  });

  it('a desk office: the per-key settings rows fold and the package still counts right', async () => {
    const { unit, co } = await pair();
    co.st.setJournal({ office: 'co', desk: 'main', desks: true });
    edit(co, 1);
    await deliver(unit, await send(co)); // the new base: a full package
    await answerBack(unit, co);
    const s = co.st.state;
    co.st.commit({
      ...s,
      settings: { ...s.settings, holidaysOff: ['2027-01-06'], checkCols: { used: true } } as never,
    });
    expect(await deliver(unit, await send(co))).toMatchObject({ status: 'new', facts: { kind: 'changes' } });
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'same' });
  });

  it('a fault in the copy is found and the next full package repairs it, on the same position too', async () => {
    const { unit, co } = await pair();
    await plant(copyOf(unit, 'co'));
    edit(co, 1);
    await deliver(unit, await send(co));
    expect(checkOf(unit, 'co')).toMatchObject({ needFull: true, check: { state: 'differ', areas: ['people'] } });
    await answerBack(unit, co);
    expect(co.org.acked).toBeUndefined();
    const again = await deliver(unit, await send(co)); // nothing changed since: the same position
    expect(again).toMatchObject({ status: 'new', facts: { kind: 'full' } });
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'same' });
    expect(checkOf(unit, 'co').needFull).toBeUndefined();
  });

  it('never a loop: a difference that a full package still has is only said, until the two are once the same', async () => {
    const [unit, co] = await makeChain(['un', 'co']);
    edit(co, 0);
    await deliver(unit, rewrite(await send(co), wrong));
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'stuck' });
    expect(checkOf(unit, 'co').needFull).toBeUndefined();
    await answerBack(unit, co);
    edit(co, 1);
    await deliver(unit, rewrite(await send(co), wrong));
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'stuck' });
    expect(checkOf(unit, 'co').needFull).toBeUndefined();
    await answerBack(unit, co);
    edit(co, 1);
    await deliver(unit, await send(co));
    expect(checkOf(unit, 'co').check).toMatchObject({ state: 'same' });
  });

  it('old and new: no mark or another covered list = nothing said; the mark is the only new thing in the package', async () => {
    const { unit, co } = await pair();
    edit(co, 1);
    const file = await send(co);
    const marked = JSON.parse(gunzipSync(fs.readFileSync(file)).toString()) as { meta: object; rows: unknown };
    expect(Object.keys(marked)).toEqual(['meta', 'rows']);
    const old = rewrite(file, () => undefined); // an older sender; an older receiver reads the same rows
    const plain = JSON.parse(gunzipSync(fs.readFileSync(old)).toString()) as { meta: object; rows: unknown };
    expect(plain.rows).toEqual(marked.rows);
    expect({ ...marked.meta, print: undefined }).toEqual({ ...plain.meta, print: undefined });
    await deliver(unit, old);
    expect(checkOf(unit, 'co').check).toBeUndefined();
    expect(checkOf(unit, 'co').needFull).toBeUndefined();
    edit(co, 1);
    await deliver(
      unit,
      rewrite(await send(co), (p) => ({ ...wrong(p), keys: 'f'.repeat(16) })),
    );
    expect(checkOf(unit, 'co').check).toBeUndefined();
    expect(checkOf(unit, 'co').needFull).toBeUndefined();
  });

  it('the rule: no verdict keeps nothing', () => {
    const mark = { v: 1, n: 1, h: 'a', keys: 'b', a: {} };
    expect(judgeOffice({ state: 'stuck', at: 'x' }, mark, null, false, 'y')).toEqual({ ask: false });
    expect(judgeOffice(undefined, mark, ['duty'], false, 'y')).toMatchObject({ ask: true });
    expect(judgeOffice({ state: 'differ', at: 'x' }, mark, ['duty'], true, 'y')).toMatchObject({ ask: false });
  });

  it('an office two steps down is checked with its own mark, and a fault up there is repaired', async () => {
    const [top, mid, low] = await makeChain(['br', 'un', 'co']);
    const round = async () => {
      await deliver(mid, await send(low));
      await deliver(top, await send(mid));
      await answerBack(top, mid);
      await answerBack(mid, low);
    };
    edit(low, 0);
    edit(mid, 0);
    await round();
    await round();
    expect(checkOf(top, 'co').check).toMatchObject({ state: 'same' });
    await plant(copyOf(top, 'co'));
    edit(low, 1);
    await round();
    expect(checkOf(top, 'co')).toMatchObject({ needFull: true, check: { state: 'differ' } });
    expect(checkOf(mid, 'co').check).toMatchObject({ state: 'same' });
    await round();
    await round();
    expect(checkOf(top, 'co').check).toMatchObject({ state: 'same' });
    expect(checkOf(top, 'co').needFull).toBeUndefined();
  });
});

describe('«Ανταλλαγή»', () => {
  it('says it next to the last package; a copy that differs is not called «kept»', () => {
    const child = {
      id: 'co',
      level: 'company' as const,
      name: 'Α',
      last: { at: '2026-12-17T10:05:00', file: 'a.gil', rows: 2 },
      check: { state: 'same' as const, at: '2026-12-17T10:05:00' },
    };
    expect(childCells(child).came.small).toBe('2 αλλαγές · ίδια δεδομένα ✓');
    const differs = {
      ...child,
      needFull: true as const,
      check: { state: 'differ' as const, at: 'x', areas: ['duty' as const] },
    };
    expect(childCells(differs).came.small).toBe('2 αλλαγές · διαφέρουν: Υπηρεσίες');
    expect(childCells(differs).waits.chip?.text).toBe('ζητά πλήρες πακέτο');
  });
});

// The data check in the desk exchange: three real desks, a fault planted on one, repaired by the full database; no loop;
// an older desk and a newer one give no verdict; an office with no desks computes nothing.
import fs from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { readOrg } from '../src/core/org';
import { printFile } from '../src/main/shared/db/dataPrint';
import { deskRoundIn } from '../src/main/features/org/deskRound';
import { deskFullName, deskPackBytes, deskPacksIn, deskPackName } from '../src/main/features/org/deskPack';
import { dataText } from '../src/renderer/pages/exchange/model/deskView';
import {
  WASM,
  addNote,
  fullOpen,
  makeWorld,
  nextAt,
  pcFrom,
  round,
  type Pc,
  type World,
} from './support/desk-sync-world';

const printOf = (pc: Pc) => () => {
  pc.store.flush();
  return printFile(WASM, path.join(pc.dir, 'ilh.db'));
};
const go = (w: World, pc: Pc) => round(pc, w.folder, nextAt(), { print: printOf(pc) });
const cycle = async (w: World) => {
  await go(w, w.d2);
  await go(w, w.d3);
  return go(w, w.main);
};
/** Everything in step: main has confirmed the desks and the desks stand on main's head. */
const inStep = async () => {
  const w = await makeWorld();
  await cycle(w);
  await cycle(w);
  return w;
};
/** A change of the database that no journal row knows. */
const plant = (pc: Pc, notes = 'βλάβη'): void => {
  pc.store.withDb((db) => {
    const p = JSON.parse(String(db.exec('SELECT data FROM person WHERE id = 1')[0].values[0][0]));
    db.run('UPDATE person SET data = ? WHERE id = 1', [JSON.stringify({ ...p, notes })]);
  });
  pc.store.flush();
};
const full = (w: World, d: string) => path.join(w.folder, deskFullName('office-1', d));
const packOf = (w: World, d: string) => deskPacksIn(w.folder, 'office-1').find((p) => p.meta.desk === d)!;

describe('the desks check their data', () => {
  it('says «the same» for desks in step, and the marks travel in the files', async () => {
    const w = await inStep();
    const r = await cycle(w);
    expect(r.seen.d2.data).toHaveProperty('same');
    expect(r.seen.d3.data).toHaveProperty('same');
    expect(packOf(w, 'main').meta.print?.n).toBe(packOf(w, 'main').meta.next - 1);
    expect(packOf(w, 'd3').meta.print?.main).toBeDefined();
  });

  it('finds a fault on a desk at the second time and repairs it, the waiting own rows kept', async () => {
    const w = await inStep();
    plant(w.d3);
    const one = await cycle(w);
    expect(one.needFull).toBeUndefined();
    expect(fs.existsSync(full(w, 'd3'))).toBe(false);
    const two = await cycle(w);
    expect(two.seen.d3.data).toEqual({ differ: ['people'] });
    expect(two.needFull).toBe(true);
    expect(two.lines.join(' ')).toContain('διαφέρουν: Προσωπικό');
    expect(fs.existsSync(full(w, 'd3'))).toBe(true);

    addNote(w.d3, 'mine', 'δικό μου');
    const told = await go(w, w.d3);
    expect(told.needFull).toBe(true);
    expect(told.lines.join(' ')).toContain('διαφέρουν: Προσωπικό');
    expect(await fullOpen(w, w.d3)).toBe(1);
    // right after the open the old file of main still names the desk: it does not ask again
    expect((await go(w, w.d3)).needFull).toBeUndefined();
    await go(w, w.main);
    await cycle(w);
    const done = await cycle(w);
    expect(done.seen.d3.data).toHaveProperty('same');
    expect(w.main.store.state.notes?.some((n) => n.id === 'mine')).toBe(true);
    expect(w.d3.store.state.people[0].notes).toBe(w.main.store.state.people[0].notes);
    expect(fs.existsSync(full(w, 'd3'))).toBe(false);
  });

  it('never asks twice: a difference that stays after the full database is only said', async () => {
    const w = await inStep();
    plant(w.d3);
    await cycle(w);
    await cycle(w);
    await fullOpen(w, w.d3);
    plant(w.d3, 'πάλι');
    const seen: unknown[] = [];
    for (let i = 0; i < 6; i++) seen.push((await cycle(w)).seen.d3.data);
    expect(seen).toContainEqual({ differ: ['people'], stuck: true });
    expect(fs.existsSync(full(w, 'd3'))).toBe(false);
    expect(dataText({ differ: ['people'], stuck: true })).toBe('διαφέρουν: Προσωπικό (και μετά την πλήρη βάση)');
  });

  it('gives no verdict for a desk with no mark (older) or with another list of keys (newer)', async () => {
    const w = await inStep();
    plant(w.d3);
    const rewrite = (mut: (p: ReturnType<typeof packOf>) => void) => {
      const p = packOf(w, 'd3');
      p.meta.at = nextAt();
      mut(p);
      fs.writeFileSync(path.join(w.folder, deskPackName('office-1', 'd3')), deskPackBytes(p));
    };
    for (const mut of [
      (p: ReturnType<typeof packOf>) => delete p.meta.print,
      (p: ReturnType<typeof packOf>) => (p.meta.print!.keys = '0'.repeat(16)),
    ]) {
      await go(w, w.d3);
      rewrite(mut);
      await go(w, w.main);
      const r = await go(w, w.main);
      expect(r.seen.d3.data).toBe('none');
      expect(fs.existsSync(full(w, 'd3'))).toBe(false);
    }
  });

  it('computes nothing on an office with no desks', async () => {
    const print = vi.fn();
    const pc = await pcFrom('main', null);
    const org = readOrg(null, () => 'office-1');
    const folder = fs.mkdtempSync(path.join(pc.dir, 'share-'));
    const env = { store: pc.store, org, apply: () => ({ applied: 0, skipped: 0 }), at: nextAt() };
    // the binder never starts a round with no desks; even a round computes no mark without desks
    await deskRoundIn({ ...env, appVersion: '1', schema: 3, print }, folder);
    expect(print).not.toHaveBeenCalled();
  });
});

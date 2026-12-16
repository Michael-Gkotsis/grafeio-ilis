// L3.3b slow tier: 40 seeds x 30 days of three desks working in their own areas while files are late, doubled, old or lost.
// At the end one clean round must leave every desk equal to the main desk, and the journals must never have lost a row a reader lacks.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { DESK_KEYS, getPos } from '../src/main/shared/db/deskPos';
import { deskPackName } from '../src/main/features/org/deskPack';
import {
  addNote,
  addStatus,
  editPerson,
  headOf,
  makeWorld,
  round,
  rowsOf,
  setGuard,
  setSetting,
  settle,
  view,
  type Pc,
  type World,
} from './support/desk-sync-world';

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pos = (pc: Pc, key: string) => pc.store.withDb((db) => getPos(db, key), false);

/** No journal keeps rows below what ITS readers confirmed, and none dropped a row a reader still needs. */
function checkPrune(w: World): void {
  const main = headOf(w.main);
  if (main.first > 1) {
    for (const d of ['d2', 'd3']) {
      const ack = pos(w.main, DESK_KEYS.ack(d));
      expect(ack?.base).toBe(main.base);
      expect(main.first - 1).toBeLessThanOrEqual(ack?.n ?? -1);
    }
  }
  for (const pc of [w.d2, w.d3]) {
    const h = headOf(pc);
    if (h.first > 1) {
      const m = pos(pc, DESK_KEYS.macked);
      expect(m?.base).toBe(h.base);
      expect(h.first - 1).toBeLessThanOrEqual(m?.n ?? -1);
    }
  }
}

async function oneSeed(seed: number): Promise<void> {
  const w = await makeWorld();
  const rand = rng(seed);
  const pick = <T>(l: T[]): T => l[Math.floor(rand() * l.length)];
  const old = new Map<string, Buffer>();
  let k = 0;
  for (let day = 0; day < 30; day++) {
    const date = `2026-12-${String(1 + (day % 28)).padStart(2, '0')}`;
    if (rand() < 0.7) editPerson(w.d2, 1 + Math.floor(rand() * 8), 'p' + ++k);
    if (rand() < 0.3) addStatus(w.d2, 's' + ++k, 1 + Math.floor(rand() * 8));
    if (rand() < 0.7) setGuard(w.d3, date, { v: ++k });
    if (rand() < 0.4) setSetting(w.main, 'unitName', 'Ο' + ++k);
    if (rand() < 0.2) addNote(pick(w.all), 'n' + ++k, 't' + k);
    const turns = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < turns; i++) {
      const pc = pick(w.all);
      if (rand() < 0.15) continue; // the PC was off
      await round(pc, w.folder);
      if (rand() < 0.2) await round(pc, w.folder); // doubled
      const f = path.join(w.folder, deskPackName('office-1', pc.id));
      if (rand() < 0.2 && fs.existsSync(f)) old.set(pc.id, fs.readFileSync(f));
      const back = pick(w.all);
      const o = old.get(back.id);
      if (o && rand() < 0.15) fs.writeFileSync(path.join(w.folder, deskPackName('office-1', back.id)), o); // an old copy returns
      if (rand() < 0.1) fs.rmSync(path.join(w.folder, deskPackName('office-1', pick(w.all).id)), { force: true }); // a lost file
    }
    checkPrune(w);
  }
  await settle(w);
  await settle(w);
  for (const pc of [w.d2, w.d3]) expect(view(pc), `seed ${seed} ${pc.id}`).toEqual(view(w.main));
  checkPrune(w);
  expect(rowsOf(w.main).every((r) => r.n >= headOf(w.main).first)).toBe(true);
}

describe('desk exchange, seeded', () => {
  it('40 seeds x 30 days: late, doubled, old and lost files; the last clean round makes every desk equal', async () => {
    for (let seed = 1; seed <= 40; seed++) await oneSeed(seed);
  }, 300000);
});

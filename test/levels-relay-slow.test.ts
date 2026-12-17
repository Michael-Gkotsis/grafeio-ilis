// L5.3 (slow tier): four levels (brigade, unit, company, platoon) edit for 50 steps; packages and answers come late, twice,
// out of order or never; one office is restored once (its change series starts again). At the end every copy at every level
// equals its source. Seeds 1..20 (`SEEDS=n` for more).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { gunzipSync } from 'zlib';
import { writeAnswer, takeAnswerBytes } from '../src/main/features/org/receipts';
import { copyOf, deliver, edit, makeChain, ownOf, send, settle, stampNow, type Node } from './support/relay-world';

const SEEDS = Number(process.env.SEEDS) || 20;
const STEPS = 50;

/** A small seeded generator (mulberry32). */
function rng(seed: number) {
  let a = seed * 2654435761;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n: number) => Math.floor(next() * n), chance: (p: number) => next() < p };
}

const tally = { sent: 0, lost: 0, doubled: 0, relayItems: 0, fullItems: 0 };

function runSeed(seed: number) {
  return async () => {
    const r = rng(seed);
    const chain = await makeChain(['B', 'U', 'C', 'P']);
    const files: { due: number; from: number; file: string }[] = []; // package files in flight, `from` = index of the sender
    const answers: { due: number; to: number; file: string }[] = [];
    let restored = false;
    const takeDue = async (step: number) => {
      const ready = files.filter((f) => f.due <= step).sort(() => r.next() - 0.5);
      for (const f of ready) files.splice(files.indexOf(f), 1);
      for (const f of ready) {
        const up = chain[f.from - 1];
        const res = await deliver(up, f.file);
        expect(res.ok).toBe(true);
        if (res.ok && res.facts?.relay) tally.relayItems += res.facts.relay.offices;
        const w = writeAnswer(up.out, up.org, chain[f.from].id, stampNow(), 't');
        if (!w.ok || (step < Infinity && r.chance(0.25))) continue; // the answer is lost
        for (let c = 0, n = r.chance(0.2) ? 2 : 1; c < n; c++)
          answers.push({ due: step + r.int(3), to: f.from, file: w.file });
      }
    };
    const readDue = async (step: number) => {
      const ready = answers.filter((a) => a.due <= step).sort(() => r.next() - 0.5);
      for (const a of ready) answers.splice(answers.indexOf(a), 1);
      for (const a of ready) {
        const n = chain[a.to];
        const res = await takeAnswerBytes(n.org, fs.readFileSync(a.file), n.ans);
        expect(res.ok).toBe(true);
        if (res.ok) n.org = res.org;
      }
    };
    for (let step = 0; step < STEPS; step++) {
      for (let i = 1; i < chain.length; i++) if (r.chance(0.5)) edit(chain[i], step + i);
      if (!restored && step > 10 && r.chance(0.04)) {
        restored = true; // a restore of the platoon: its series starts again
        chain[3].st.setJournal(null);
        chain[3].st.setJournal({ office: chain[3].id, desk: 'main' });
      }
      for (let i = 1; i < chain.length; i++) {
        if (!r.chance(0.5)) continue;
        const file = await send(chain[i]);
        tally.sent++;
        const j = JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8')) as { relay?: { db?: string }[] };
        for (const it of j.relay ?? []) if (it.db) tally.fullItems++;
        if (r.chance(0.2)) {
          tally.lost++;
          continue;
        }
        for (let c = 0, n = r.chance(0.2) ? 2 : 1; c < n; c++) {
          if (c) tally.doubled++;
          files.push({ due: step + r.int(4), from: i, file });
        }
      }
      await takeDue(step);
      await readDue(step);
    }
    await takeDue(Infinity);
    await readDue(Infinity);
    // settle: no loss; bottom up, enough rounds for every full item and every answer
    await settle(chain, 6);
    for (const [holder, src] of [
      [chain[2], chain[3]],
      [chain[1], chain[2]],
      [chain[1], chain[3]],
      [chain[0], chain[1]],
      [chain[0], chain[2]],
      [chain[0], chain[3]],
    ] as [Node, Node][]) {
      expect(await copyOf(holder, src.id), `${holder.id} holds ${src.id}`).toEqual(await ownOf(src));
    }
  };
}

describe('relay in any order (seeded)', () => {
  for (let seed = 1; seed <= SEEDS; seed++)
    it(`seed ${seed}: every copy at every level equals its source`, runSeed(seed), 120000);
});

describe('the runs were not trivial', () => {
  it('packages were lost and doubled, relay items went up and full items were needed', () => {
    expect(tally.sent).toBeGreaterThan(SEEDS);
    expect(tally.lost).toBeGreaterThan(0);
    expect(tally.doubled).toBeGreaterThan(0);
    expect(tally.relayItems).toBeGreaterThan(SEEDS);
    expect(tally.fullItems).toBeGreaterThan(0);
    console.log('l53 slow tally', JSON.stringify(tally));
  });
});

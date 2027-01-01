// Improvement 1, step 2: an office where one desk still has the older app.
import fs from 'fs';
import path from 'path';
import { gunzipSync } from 'zlib';
import { describe, expect, it } from 'vitest';
import { readDeskPack } from '../src/core/org';
import { act, runSeed, travel } from './support/desk-random';
import { oldReadDeskPack, oldRound } from './support/desk-old';
import { makeWorld, round, settle } from './support/desk-sync-world';

const note = (id: string, text: string) => ({ id, text, at: '2026-12-16' });
const json = (dir: string, desk: string): unknown =>
  JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, `office-1 ${desk}.gdk`))).toString('utf8'));

describe('an older desk with the new ones', () => {
  it('the older reader takes the new files; the new reader takes the older file, with no mark', async () => {
    const w = await makeWorld();
    act(w.d2, (s) => ({ ...s, notes: [note('n1', 'α')] }));
    await settle(w);
    for (const desk of ['main', 'd2']) expect(oldReadDeskPack(json(w.folder, desk))).not.toBeNull();
    expect((json(w.folder, 'main') as { meta: { caps?: string[] } }).meta.caps).toContain('one');
    await oldRound(w.d3, w.folder);
    expect(readDeskPack(json(w.folder, 'd3'))?.meta.caps).toBeUndefined();
  });

  it('the main desk marks a desk whose file has no mark, and drops the mark when the desk is updated', async () => {
    const w = await makeWorld();
    await settle(w);
    await oldRound(w.d3, w.folder);
    await round(w.d2, w.folder);
    const first = await round(w.main, w.folder);
    expect(first.seen.d3?.old).toBe(true);
    expect(first.seen.d2?.old).toBe(false);
    await round(w.d3, w.folder);
    expect((await round(w.main, w.folder)).seen.d3?.old).toBe(false);
  });

  it.each([1, 2, 3, 4, 5, 6])('the two new PCs end equal whatever the older one does, seed %i', async (seed) => {
    const w = await runSeed(seed, { steps: 40, oldDesk: { id: 'd3', round: oldRound } });
    expect(travel(w.d2)).toEqual(travel(w.main));
  });
});

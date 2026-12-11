// biome-ignore-all format: moved from test/sweep-2026-11-24.test.ts as it is (dense lines); the checks are the same
// Regression sweep of the 24/11 batch, part «old data», the sha1 checks: a 60-day simulation of a state from before the changes of
// 24/11 gives the same seats and warnings as before. The rest of part 5 is test/sweep-2026-11-24-old.test.ts; the files are apart only
// so that they run in parallel (each simulation takes seconds). Only made-up names.
import { describe, expect, it } from 'vitest';
import crypto from 'crypto';
import { simulate } from './duty-sim';

describe('5. παλιά δεδομένα (πριν από τις αλλαγές του 24/11): φορτώνουν, γεμίζουν και βγαίνουν όπως πριν', () => {
  // the results of e0be67d (before the duty limit and the cadre services), 60 days, 40 soldiers; the same numbers as cadre-service.test.ts
  // (new numbers with the look-ahead in every auto-fill, Michael 3/12; and with the day of entry, check of 4/12, Michael 4/12)
  const GOLD: Record<number, string> = { 1: '1803cf8d77c1cee9b12cd858dc3908db6c6ee99a', 5: '233bd5325566374f73d0fcc00085ad693aa0d7dc' };
  for (const sd of [1, 5]) it('σπόρος ' + sd + ': οι θέσεις και οι ειδοποιήσεις είναι ίδιες με πριν (sha1)', () => {
    const a = simulate({ seed: sd, n: 40, days: 60 });
    expect(crypto.createHash('sha1').update(JSON.stringify(a.s.guards) + JSON.stringify(a.log)).digest('hex')).toBe(GOLD[sd]);
  });
});

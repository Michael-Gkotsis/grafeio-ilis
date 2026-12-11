// biome-ignore-all format: dense test code, like the other cell-map tests
// The wall-clock check of test/cell-map-old.test.ts (template map, A1: old texts of the unit's form that the map does not
// write): a page of 600 rows with 600 names is scanned under its time limit (one pass, names built once). Moved here
// unchanged so it runs in the `perf` project (one file at a time, nothing else running); the other checks stay in
// test/cell-map-old.test.ts.
import { describe, it, expect } from 'vitest';
import { fakeState } from './fixtures';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { oldCells, oldIndex, type OldMap, type OldSheet } from '../src/core/excel-in/cellMapOld';
import type { Cadre } from '../src/core/model/cadreRecord';
import type { AppState } from '../src/core/model/state';

// the setup of test/cell-map-old.test.ts that the check uses (copied)
const state = (): AppState => {
  const s = fakeState(40);
  const cadre: Cadre = { id: 'c1', rank: 'ΛΓΟΣ', hk: 'ΛΓΟΣ', last: 'ΜΕΛΕΤΗΣ', first: 'ΝΙΚΟΣ', active: true };
  return {
    ...s,
    cadreList: [cadre],
    settings: { ...s.settings, cadreDuty: { groups: [{ id: 'g1', name: 'Αξιωματικοί', services: [{ id: 'axk', name: 'ΑΞΚΟΣ', short: 'ΑΞΚ', perDay: 1, h24: true, hkCol: '' }, { id: 'ayd', name: 'ΑΥΔΜ', short: 'Α', perDay: 1, h24: true, hkCol: '' }] }], limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } } } } as AppState['settings'],
  };
};
const s0 = state();
const index = oldIndex(s0);
const sheet = (texts: Record<string, string>, more: Partial<OldSheet> = {}): OldSheet => ({ name: 'Φ', texts, fx: [], kids: [], ...more });
const omap = (slots: MapSlot[] = [], more: Partial<OldMap> = {}): OldMap => ({ main: 'Φ', slots, ...more });

describe('A1: οι προτάσεις', () => {
  it('μια σελίδα 600 γραμμών με 600 ονόματα βγαίνει γρήγορα (ένα πέρασμα, τα ονόματα φτιάχνονται μία φορά)', () => {
    const texts = Object.fromEntries(s0.people.slice(0, 40).flatMap((p, i) => Array.from({ length: 15 }, (_, k) => ['B' + (i * 15 + k + 1), p.last + ' ' + p.first])));
    const t0 = Date.now(); const r = oldCells([sheet(texts)], omap(), index);
    expect(r.length).toBe(600); expect(Date.now() - t0).toBeLessThan(1500);
  });
});

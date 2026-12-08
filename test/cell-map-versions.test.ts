// P-199: «Νέα έκδοση από…» of a service on the unit's duty form: one entry in «Χάρτης…», a map saved with the keys of
// the new version still fills the names, and a seat with a person but no cell is said in ONE warning.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/core/commands';
import { stateOn } from '../src/core/duty/posts';
import { cellMapsOf, mapValues, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { mapServices, svcCaption } from '../src/core/excel-in/cellMapEdit';
import { skipCountOf, unplacedCountOf, unplacedWarning } from '../src/core/excel-in/cellMapSkip';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const DAY = '2026-10-20';
let seq = 0;
const ctx: Ctx = { today: '2026-10-12', newId: () => 'v' + ++seq };

/** «Πύλη» with 2 seats, a new version from 18/10 with 3 seats, and three men on 20/10 (version keys, as the app moves them). */
function gate() {
  let s = apply(
    fakeState(60),
    { t: 'addBlock', phase: 'sven', name: 'Πύλη', kind: 'other', armed: false, n: 2, hrs: '24ωρη' },
    ctx,
  ).state;
  const old = s.settings.blocks.find((b) => b.name === 'Πύλη')!;
  s = apply(s, { t: 'blockVersion', phase: 'sven', id: old.id, from: '2026-10-18' }, ctx).state;
  const copy = s.settings.blocks.find((b) => b.of === old.id)!;
  s = apply(s, { t: 'editBlock', phase: 'sven', id: copy.id, name: 'Πύλη', hrs: {}, n: 3 }, ctx).state;
  const now = s.settings.blocks.find((b) => b.id === copy.id)!;
  const who = [5, 6, 7];
  const guards = { [DAY]: Object.fromEntries(now.posts.map((p, i) => [p.k, who[i]])) };
  return { s: { ...s, guards } as AppState, oldKeys: old.posts.map((p) => p.k), newKeys: now.posts.map((p) => p.k) };
}

const seatMap = (keys: string[]): CellMap => ({
  id: 'm',
  kind: 'services',
  phase: 'sven',
  name: 'ΥΠΗΡΕΣΙΕΣ',
  sheet: 'Φ',
  hash: 'h',
  done: true,
  slots: keys.map((k, i): MapSlot => ({ ref: 'C' + (18 + i), t: 'seat', k, part: 'name' })),
});

describe('a new version of a service on the unit form (P-199)', () => {
  it('«Χάρτης…» shows ONE entry: the old keys for the first seats, the extra seat of the newest version, the start date', () => {
    const { s, oldKeys, newKeys } = gate();
    const svcs = mapServices(s, 'sven').filter((x) => x.label === 'Πύλη');
    expect(svcs).toHaveLength(1);
    expect(svcs[0].seats.map((x) => x.k)).toEqual([oldKeys[0], oldKeys[1], newKeys[2]]);
    expect(svcs[0].from).toBe('2026-10-18');
    expect(svcCaption(svcs[0])).toBe('Πύλη (από 18/10: 3 θέσεις)');
    // a service with no version keeps its caption
    expect(svcCaption({ label: 'Πύλη', seats: [1, 2], from: undefined })).toBe('Πύλη (2 θέσεις)');
  });

  it('a map saved with the keys of the new version reads as seats 1, 2 (old keys) and 3', () => {
    const { s, oldKeys, newKeys } = gate();
    const settings = { ...s.settings, cellMaps: [seatMap(newKeys)] };
    const keys = (st: typeof settings) => cellMapsOf(st)[0].slots.map((x) => (x.t === 'seat' ? x.k : ''));
    expect(keys(settings)).toEqual([oldKeys[0], oldKeys[1], newKeys[2]]);
    // the state of the day (the version is gone from its blocks) reads it the same
    const day = stateOn({ ...s, settings }, 'sven', DAY);
    expect(keys(day.settings as typeof settings)).toEqual([oldKeys[0], oldKeys[1], newKeys[2]]);
    // the stored map is not changed
    expect((settings.cellMaps[0].slots[0] as { k: string }).k).toBe(newKeys[0]);
  });

  it('the three names reach the cells of that map on the day of the new version', () => {
    const { s, newKeys } = gate();
    const st = { ...s, settings: { ...s.settings, cellMaps: [seatMap(newKeys)] } };
    const day = stateOn(st, 'sven', DAY);
    const map = cellMapsOf(day.settings)[0];
    const values = mapValues(day, DAY, map);
    expect(values.map((v) => v.ref)).toEqual(['C18', 'C19', 'C20']);
    expect(values.every((v) => typeof v.value === 'string' && v.value !== '')).toBe(true);
  });

  it('a seat with a person and no cell: ONE warning with the names; the preview counts it', () => {
    const { s, oldKeys, newKeys } = gate();
    const day = stateOn({ ...s, settings: { ...s.settings, cellMaps: [seatMap([oldKeys[0]])] } }, 'sven', DAY);
    const text = unplacedWarning(day, DAY, cellMapsOf(day.settings)[0]);
    expect(text).toMatch(/^2 ονόματα δεν μπαίνουν στο έντυπο της μονάδας: Πύλη/);
    expect(text).toContain('δεν έχουν κελί στο πρότυπο');
    expect(unplacedCountOf([text])).toBe(2);
    expect(skipCountOf([text])).toBe(0);
    // nobody is lost: the three seats have cells
    const full = stateOn({ ...s, settings: { ...s.settings, cellMaps: [seatMap(newKeys)] } }, 'sven', DAY);
    expect(unplacedWarning(full, DAY, cellMapsOf(full.settings)[0])).toBe('');
  });
});

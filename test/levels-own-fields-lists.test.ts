// biome-ignore-all format: dense test code, one line per check
// L3.8 left-overs (B8): the width of an of: column in the Excel build (K5a), the guess of an of: column from a heading of the
// user's file (K5b), the own person fields among the person fields of the engine (K6).
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { buildTemplate } from '../src/main/reports';
import { Workbook } from '../src/main/shared/excel/xlsx/workbook';
import { PRESETS } from '../src/shared/reports';
import { ownDefs, ownGuess } from '../src/core/reports/ownCols';
import { ownFieldOf } from '../src/core/reports/ownFieldOf';
import { OWN_GROUP, ownPersonDefs } from '../src/core/analytics/personOwn';
import { fieldChoices } from '../src/core/analytics/peopleDef';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

let n = 0;
const ctx: Ctx = { today: '2026-12-16', newId: () => 'q' + ++n };
const world = (): AppState => {
  let s = fakeState(4);
  for (const f of [{ name: 'Ταυτότητα', kind: 'text' as const }, { name: 'Άδεια οδήγησης', kind: 'date' as const }, { name: 'Ναι', kind: 'yes' as const }])
    s = apply(s, { t: 'saveOwnField', field: { desk: 'main', who: 'p', ...f } }, ctx).state;
  return s;
};

describe('K5a: the width of an of: column in the Excel build', () => {
  it('a «yes» column is narrow (6), a text column wide (20); without the definitions both keep the old 14', async () => {
    const s = world();
    const [t, , y] = s.ownFields!.map((f) => 'of:' + f.id);
    const opts = { ...PRESETS.find((p) => p.id === 'axiologisi')!.opts, cols: [{ f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', w: 'auto' as const }, { f: y, h: 'ΝΑΙ', w: 'auto' as const }, { f: t, h: 'Τ', w: 'auto' as const }] };
    const widths = async (own: ReturnType<typeof ownFieldOf> | undefined) => {
      const b = await buildTemplate(opts, 'people', undefined, own);
      const wb = await Workbook.open(b.data);
      const ws = await wb.sheet(0);
      return [1, 2, 3, 4].map((c) => ws.colWidth(c));
    };
    const withOwn = await widths(ownFieldOf(s));
    const without = await widths(undefined);
    expect(withOwn).not.toEqual(without);
    expect(without[1]).toBe(without[2]); // the generic 14 for both
    expect(withOwn[2]).toBeGreaterThan(withOwn[1]); // text 20 against yes 6
  });
});

describe('K5b: a heading of the user\'s file names an own field', () => {
  it('equal by upperKey, static guesses first, no match = null; cadre-only fields not for people', () => {
    const s = world();
    const defs = ownDefs(s, 'people');
    expect(ownGuess(defs, 'ταυτοτητα')).toBe(defs[0].k);
    expect(ownGuess(defs, ' ΆΔΕΙΑ  ΟΔΗΓΗΣΗΣ ')).toBeNull(); // inner spaces differ: only an equal name matches
    expect(ownGuess(defs, 'Άδεια οδήγησης')).toBe(defs[1].k);
    expect(ownGuess(defs, 'ΑΣΜ')).toBeNull();
    expect(ownGuess([], 'Ταυτότητα')).toBeNull();
    expect(ownGuess(defs, undefined)).toBeNull();
  });
});

describe('K6: the own person fields as fields of the people table', () => {
  const own = ownPersonDefs(world());
  it('the definitions carry the group «Δικά μου πεδία»', () => { expect(own).toHaveLength(3); expect(own.every((f) => f.grp === OWN_GROUP)).toBe(true); });
  it('a source with a person offers them; «Όλη η Μονάδα» does not', () => {
    const keys = (fs: { key: string }[]) => fs.map((f) => f.key);
    expect(keys(fieldChoices('people', false, own))).toContain(own[1].key);
    expect(keys(fieldChoices('people', true, own))).not.toContain(own[1].key);
  });
});

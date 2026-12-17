// L4.3b: the unit's ΗΚΑΙ names a company soldier on Λ/Υ or Δ/Υ; the counts do not change.
//
// Purpose: `dutyState('hkai', …, date)` gives the back page the NAME of a pooled soldier (pid >= 1 000 000) through `gone`;
//   `people` and so `hkaiCounts` stay as they were; with no pooled seat the state is the same object.
// Does NOT: test the screen picture (not part of L4.3b) or the golden hashes (test/golden-outputs.test.ts).
// Covering: src/core/org/pool.ts (`belowNames`, `withBelowNames`), src/main/features/exports/dutyState.ts.
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { belowNames, type PoolOffice } from '../src/core/org';
import { fillHkai } from '../src/main/exports';
import { dutyState } from '../src/main/features/exports/dutyState';
import { Workbook } from '../src/main/xlsx';
import type { Person } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const D = '2026-11-17';
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const company: Person = {
  ...fakeState(1).people[0],
  id: 1_000_007,
  last: 'ΛΟΧΙΤΗΣ',
  first: 'ΝΙΚΟΣ',
  rank: 'ΣΤΡ',
  sub: 'Λόχος 1',
};
const pool = (index: number, people: Person[]): PoolOffice => ({
  id: 'k' + index,
  name: 'Λόχος ' + (index + 1),
  index,
  people,
  gone: [],
  statuses: [],
  none: [],
  duties: {},
});
const pools = [pool(0, [company]), pool(1, [])];

function unit(): AppState {
  const s = fakeState(8);
  return { ...s, guards: { [D]: { ly: company.id, dy: s.people[0].id } } };
}
async function backText(s: AppState): Promise<string> {
  const wb = await Workbook.open((await fillHkai(T('hkai.xlsx'), s, D)).data);
  const sh = await wb.sheet(1);
  return (await wb.values(sh.name, 60, 12)).flat().filter(Boolean).join('|');
}

describe('L4.3b ΗΚΑΙ names', () => {
  it('belowNames finds only the pooled soldiers who hold a seat', () => {
    expect([...belowNames(unit(), pools, D).keys()]).toEqual([company.id]);
    expect(belowNames({ ...unit(), guards: {} }, pools, D).size).toBe(0);
  });
  it('the back page names the company soldier on Λ/Υ and the own one on Δ/Υ', async () => {
    const s = unit();
    expect(await backText(s)).not.toContain('Λ/Υ: ');
    const text = await backText(dutyState('hkai', s, pools, D));
    expect(text).toContain('Λ/Υ: ΣΤΡ');
    expect(text).toContain('ΛΟΧΙΤΗΣ');
    expect(text).toContain('Δ/Υ: ');
  });
  it('the counts are the counts without the pool', () => {
    const s = unit();
    const named = dutyState('hkai', s, pools, D);
    expect(named.people).toBe(s.people);
    expect(hkaiCounts(named, D)).toEqual(hkaiCounts(s, D));
  });
  it('no pooled seat: same state object and the same file', async () => {
    const s = unit();
    const own = { ...s, guards: { [D]: { dy: s.people[0].id } } };
    expect(dutyState('hkai', own, pools, D)).toBe(own);
    expect(dutyState('hkai', own, [], D)).toBe(own);
    const a = (await fillHkai(T('hkai.xlsx'), own, D)).data;
    const b = (await fillHkai(T('hkai.xlsx'), dutyState('hkai', own, pools, D), D)).data;
    expect(Buffer.compare(a, b)).toBe(0);
  });
});

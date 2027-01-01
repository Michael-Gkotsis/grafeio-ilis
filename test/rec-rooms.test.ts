// The θάλαμοι on a real .xlsx of «Έντυπα», with no code of their own: the beds of one θάλαμος, the θάλαμοι with their
// total (the table of «Αναλύσεις» put into a form) and «ΚΡΕΒΑΤΙ» / «ΦΟΡΙΑΜΟΣ» of a list of soldiers.
import { describe, expect, it } from 'vitest';
import { anaOfTable } from '../src/core/analytics/anaTable';
import { upper } from '../src/core/lib/text';
import { anaNewForm } from '../src/core/reports/anaForm';
import { coverageOf } from '../src/core/rooms/coverage';
import { placeWords } from '../src/core/rooms/placeText';
import { paperGrid } from '../src/core/tableview/paper';
import { body, col, emptyForm, paperOf, recForm, TODAY } from './support/rec-paper';
import { thingDef, thingsWorld, WHEN } from './support/tableview-things-world';

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

describe('θάλαμοι on a form', () => {
  it('the beds of one θάλαμος: one row for each level, the free ones too', async () => {
    const s = thingsWorld();
    const who = [[{ f: 'bed.room', op: 'is' as const, v: ['Θ1'] }]];
    const heads = ['ΚΡΕΒΑΤΙ', 'ΚΑΤΑΣΤΑΣΗ', 'ΠΟΙΟΣ'];
    const cols = [col('x:label', heads[0]), col('x:bed.state', heads[1]), col('x:bed.who', heads[2])];
    const p = await paperOf(s, cols, recForm({ v: 1, of: 'bed', period: { k: 'month' }, who }));
    expect(p.out.warnings).toEqual([]);
    const beds = coverageOf(s).rows.find((r) => r.room === 1 && r.kind === 's')!;
    const rows = body(p.grid, heads, beds.beds + 1).map((r) => r.map(text));
    expect(rows.slice(0, beds.beds).every((r) => r[0].includes('Θ1'))).toBe(true);
    expect(rows.filter((r) => r[1] === 'ΠΙΑΣΜΕΝΟ' && r[2])).toHaveLength(beds.taken);
    expect(rows.filter((r) => r[1] === 'ΕΛΕΥΘΕΡΟ' && !r[2])).toHaveLength(beds.free);
    expect(rows[beds.beds]).toEqual(['', '', '']);
  });

  it('the θάλαμοι with their «Σύνολο»: the numbers of coverageOf', async () => {
    const s = thingsWorld();
    const def = thingDef('room', ['rm.beds', 'rm.taken', 'rm.free', 'rm.cover', 'rm.nobed'], { ends: ['total'] });
    const page = paperGrid(s, def, { ...WHEN, paper: TODAY });
    const ana = anaOfTable(def, 'Θάλαμοι', s, TODAY);
    const cols = page.heads.map((h) => col('col', h));
    const p = await paperOf(s, cols, anaNewForm(ana, 'r1'));
    expect(p.out.warnings).toEqual([]);
    const got = body(p.grid, page.heads.map(upper), page.rows.length).map((r) => r.map(text));
    expect(got.map((r) => r.slice(0, 4))).toEqual(page.rows.map((r) => r.slice(0, 4).map(upper)));
    const t = coverageOf(s).total.all;
    const total = got.at(-1)!;
    expect(total[0]).toContain('ΣΥΝΟΛΟ');
    expect(total.slice(1, 4)).toEqual([t.beds, t.taken, t.free].map(String));
    expect(total[5]).toBe(String(t.noBed));
  });

  it('a list of soldiers with «ΚΡΕΒΑΤΙ» and «ΦΟΡΙΑΜΟΣ»', async () => {
    const s = thingsWorld();
    const heads = ['ΟΝΟΜΑ', 'ΚΡΕΒΑΤΙ', 'ΦΟΡΙΑΜΟΣ'];
    const cols = [col('name', heads[0]), col('x:f.bed', heads[1]), col('x:f.locker', heads[2])];
    const p = await paperOf(s, cols, emptyForm('people'));
    expect(p.out.warnings).toEqual([]);
    const men = s.people.filter((x) => x.active);
    const rows = body(p.grid, heads, men.length).map((r) => r.map(text));
    const want = men.map((m) => placeWords(s, `p:${m.id}`));
    const sorted = (list: string[]) => [...list].sort();
    expect(sorted(rows.map((r) => r[1]))).toEqual(sorted(want.map((w) => upper(w.bed))));
    expect(sorted(rows.map((r) => r[2]))).toEqual(sorted(want.map((w) => upper(w.lockers))));
    expect(rows.some((r) => r[1])).toBe(true);
    expect(rows.flat()).not.toContain('—');
  });
});

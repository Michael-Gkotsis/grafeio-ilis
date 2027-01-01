// biome-ignore-all format: dense test code, one line per check
// «Στήλες» of a form and the columns of «Αναλύσεις»: which ones a list adds to its old fields, which a table of records
// offers, closed functions, the days of a column, the dot of the kilometres and the name that follows the thing.
import { describe, expect, it } from 'vitest';
import { FIELDS } from '../src/core/reports/fields';
import { switchCols } from '../src/core/reports/kindCols';
import { nameFollowing, recColOpts, recCols, newRec } from '../src/core/reports/recTable';
import { xDefs } from '../src/core/reports/xCols';
import { X_COVERED, xAdds } from '../src/core/reports/xCovered';
import { X_KEY, xId } from '../src/core/reports/xKey';
import { fnsNext } from '../src/renderer/shared/lib/functions';
import { daysWords, recGroups, usesDays, xGroups, xOffer } from '../src/renderer/pages/reports/model/xOffer';
import { col, emptyForm, paperOf, recForm } from './support/rec-paper';
import { thingsWorld } from './support/tableview-things-world';

const w = thingsWorld();
// with the border set the unit has ΤΑΠ and the border months, so every covered column is in the catalogue
const s = { ...w, settings: { ...w.settings, border: { from: '2026-01-01' } } };
const ids = (of: ReturnType<typeof xOffer>) => of.offered.map((d) => xId(d.k));

describe('the covered columns', () => {
  it.each([['soldier', 'people'], ['cadre', 'cadre']] as const)('every covered id of %s is a column and its old field exists', (side, kind) => {
    const known = xDefs(s, side).map((d) => xId(d.k));
    for (const [id, old] of Object.entries(X_COVERED[side])) {
      expect(known, id).toContain(id);
      expect(FIELDS[kind].map((f) => f.k), old).toContain(old);
    }
  });
  it('a list of soldiers does not offer what an old field gives, nor the own fields again', () => {
    const got = ids(xOffer(s, 'people'));
    expect(got.length).toBeGreaterThan(20);
    for (const id of ['label', 'f.rank', 'has.phone', 'lv.kan']) expect(got).not.toContain(id);
    expect(got.every((id) => xAdds('soldier', id))).toBe(true);
    expect(xAdds('soldier', 'of:x')).toBe(false);
    expect(xAdds('cadre', 'cadre.of:x')).toBe(false);
  });
  it('only lists of soldiers and cadre add columns', () => {
    for (const kind of ['duty', 'status', 'blank', 'weapon', 'wmove'] as const) expect(xOffer(s, kind).offered).toEqual([]);
    expect(ids(xOffer(s, 'cadre')).every((id) => id.startsWith('cadre.'))).toBe(true);
  });
});

describe('a table of records', () => {
  it('offers the name, the columns of the thing and the hand columns', () => {
    const groups = recGroups(xOffer(s, 'blank', 'vehicle').offered, '');
    expect(groups[0].fields.slice(0, 2).map((f) => f.name)).toEqual(['Α/Α', 'Πινακίδα']);
    expect(groups.at(-1)!.fields.map((f) => f.name)).toEqual(['Κενή στήλη', 'Συνδυασμός στοιχείων']);
    expect(recGroups(xOffer(s, 'blank', 'vehicle').offered, 'οδηγ').flatMap((g) => g.fields).map((f) => f.name)).toContain('Όνομα οδηγού');
  });
  it('kilometres get the dot, in the first columns and when added; other numbers do not', () => {
    expect(recCols(s, 'vehicle').find((c) => c.f === 'x:veh.km')?.o).toEqual({ dot: true });
    expect(recColOpts('x:veh.left')).toBeUndefined();
    expect(recColOpts('x:cadre.duties')).toBeUndefined();
  });
  it('the paper writes a number with the dot format only in such a column', async () => {
    const p = await paperOf(s, [col('x:label', 'ΠΙΝΑΚΙΔΑ'), col('x:veh.km', 'ΧΛΜ', { o: { dot: true } }), col('x:veh.lastKm', 'ΠΡΙΝ')], recForm(newRec('vehicle')));
    const ws = await p.wb.sheet(p.names[0]);
    const row = p.grid.findIndex((x) => x.includes('ΠΙΝΑΚΙΔΑ')) + 2;
    const styles = ['B', 'C'].map((c) => ws.style(c + row));
    const numbers = p.grid.flat().filter((v) => typeof v === 'number');
    expect(numbers.length).toBeGreaterThan(0);
    expect(styles[0]).not.toBe(styles[1]);
  });
});

describe('closed functions', () => {
  const closed = { ...s, settings: { ...s.settings, hide: fnsNext({ hide: [] }, ['weapons', 'outs'], true) } };
  it('nothing of a closed function is offered; the name of a column a form has stays known', () => {
    const all = xGroups(xOffer(closed, 'people').offered, '').map((g) => g.title);
    expect(all).not.toContain('Έξοδοι');
    expect(ids(xOffer(closed, 'people')).some((id) => id.startsWith('wp.') || id.startsWith('wt:'))).toBe(false);
    expect(xOffer(closed, 'people').all.length).toBe(xOffer(s, 'people').all.length);
    expect(ids(xOffer(closed, 'blank', 'vehicle'))).toContain('label');
  });
  it('the duty columns of the cadre follow the cadre duties, not the «Υπηρεσίες» of the soldiers', () => {
    const duty = (fns: string[]) => {
      const x = xOffer({ ...s, settings: { ...s.settings, hide: fnsNext({ hide: [] }, fns, true) } }, 'cadre');
      return x.offered.filter((d) => d.k === 'x:cadre.h24');
    };
    expect(duty(['guard']).map((d) => d.section)).toEqual(['Υπηρεσίες στελεχών']);
    expect(duty([]).map((d) => d.section)).toEqual(['Υπηρεσίες']);
    expect(duty(['cadre.duty'])).toEqual([]);
  });
});

describe('days, kinds and names', () => {
  const all = xOffer(s, 'people').all;
  const period = all.find((d) => d.period)!;
  const fact = all.find((d) => !d.period && d.k !== 'x:label')!;
  it('only a column over days asks which days, also inside a combination', () => {
    expect(usesDays({ f: period.k }, all)).toBe(true);
    expect(usesDays({ f: fact.k }, all)).toBe(false);
    expect(usesDays({ f: 'combo', o: { parts: ['rank1', period.k], fmt: '{1} {2}' } }, all)).toBe(true);
    expect(daysWords(undefined, undefined)).toBe('ο μήνας του εντύπου');
    expect(daysWords({ per: { k: 'months3' } }, undefined)).toBe('3 μήνες ως τον μήνα του εντύπου');
  });
  it('a change of kind keeps only the columns of the side of the new rows', () => {
    const cols = [col('aa', 'Α/Α'), col(period.k), col(X_KEY + 'cadre.duties'), col(X_KEY + 'label')];
    expect(switchCols(cols, 'people', 'cadre').map((c) => c.f)).toEqual(['aa', X_KEY + 'cadre.duties', X_KEY + 'label']);
    expect(switchCols(cols, 'cadre', 'people').map((c) => c.f)).toEqual(['aa', period.k, X_KEY + 'label']);
  });
  it('the name that follows a thing', () => {
    expect(nameFollowing({ of: 'vehicle' })).toBe('Κατάσταση οχημάτων');
    expect(nameFollowing({ kind: 'people' })).toBe('Ονομαστική κατάσταση');
    expect(emptyForm('people').kind).toBe('people');
  });
});

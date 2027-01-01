// The next maintenance that follows from the last one, the bar of the list and the proposal of the form. Fake data, pure.
import { describe, expect, it } from 'vitest';
import { maintBar, proposedNext } from '../src/core/assets/vehicleDue';
import type { Asset, AssetCat } from '../src/core/model/assets';
import { formOf, NO_AUTO, withNext } from '../src/renderer/features/asset-edit/model/vehicleEditForm';

const D = '2026-11-24';
const cat = { id: 'tr', name: 'Τροχοφόρα', kind: 'vehicle', every: 6, everyKm: 5000 } as AssetCat;
const a = (over: Partial<Asset> = {}): Asset =>
  ({ id: 'v', cat: 'tr', type: 'T', no: 'ΕΣ 1', plate: 'ΕΣ 1', state: 'ok', ...over }) as Asset;

describe('proposedNext', () => {
  it('last + months and last reading + km of the category', () => {
    expect(proposedNext(a({ maint: { last: '2026-10-14', lastKm: 1000 } }), cat)).toEqual({
      next: '2027-04-14',
      nextKm: 6000,
    });
  });
  it('the months of the vehicle win over those of the category', () => {
    expect(proposedNext(a({ maint: { last: '2026-10-14', every: 3 } }), cat).next).toBe('2027-01-14');
  });
  it('proposes nothing that the vehicle already has, or that cannot be computed', () => {
    expect(proposedNext(a({ maint: { last: '2026-10-14', next: '2027-01-01' } }), cat)).toEqual({});
    expect(proposedNext(a(), cat)).toEqual({});
    expect(proposedNext(a({ maint: { every: 6 } }), cat)).toEqual({});
    expect(proposedNext(a({ maint: { last: '2026-10-14' } }), undefined)).toEqual({});
  });
});

describe('maintBar', () => {
  it('no next at all: no bar', () => {
    expect(maintBar(a({ maint: { last: '2026-10-14' } }), cat, D, 30)).toBeNull();
    expect(maintBar(a(), cat, D, 30)).toBeNull();
  });
  it('by date: the share of the time from last to next that has passed', () => {
    const b = maintBar(a({ maint: { last: '2026-11-14', next: '2026-12-04' } }), cat, D, 5)!;
    expect(b).toEqual({ basis: 'date', frac: 0.5, st: 'ok' });
  });
  it('by reading when there is one to compare with', () => {
    const b = maintBar(a({ km: 2000, maint: { lastKm: 1000, nextKm: 5000, next: '2027-08-01' } }), cat, D, 30)!;
    expect(b).toMatchObject({ basis: 'km', frac: 0.25, st: 'ok' });
  });
  it('a due vehicle shows what makes it due; late is a full bar', () => {
    const due = maintBar(a({ km: 2000, maint: { last: '2026-06-04', next: '2026-12-04', nextKm: 9000 } }), cat, D, 30)!;
    expect(due).toMatchObject({ basis: 'date', st: 'soon' });
    const late = maintBar(a({ maint: { last: '2026-01-01', next: '2026-11-01' } }), cat, D, 30)!;
    expect(late).toMatchObject({ basis: 'date', frac: 1, st: 'overdue' });
  });
  it('no last: the text without a bar', () => {
    expect(maintBar(a({ maint: { next: '2027-06-01' } }), cat, D, 30)).toMatchObject({ frac: null });
  });
});

describe('the proposal of the form', () => {
  const start = (maint: Asset['maint']) => withNext(formOf(a({ maint }), 'tr'), cat, NO_AUTO);
  it('fills the empty fields from last + every', () => {
    const r = start({ last: '2026-10-14', every: 6 });
    expect(r.f.next).toBe('2027-04-14');
    expect(r.f.nextKm).toBe('');
  });
  it('follows the last date while the field still holds the proposal', () => {
    const r = start({ last: '2026-10-14', every: 6 });
    expect(withNext({ ...r.f, last: '2026-11-14' }, cat, r.auto).f.next).toBe('2027-05-14');
    expect(withNext({ ...r.f, last: '' }, cat, r.auto).f.next).toBe('');
  });
  it('leaves what the user wrote or cleared', () => {
    const r = start({ last: '2026-10-14', every: 6 });
    expect(withNext({ ...r.f, next: '', last: '2026-11-14' }, cat, r.auto).f.next).toBe('');
    expect(withNext({ ...r.f, next: '2027-02-02', last: '2026-11-14' }, cat, r.auto).f.next).toBe('2027-02-02');
    expect(start({ last: '2026-10-14', every: 6, next: '2026-12-01' }).f.next).toBe('2026-12-01');
  });
});

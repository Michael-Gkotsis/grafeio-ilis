// Common settings that differ: the one rule is `takeCommon`; only parts sent and done; «Άφησέ το έτσι» until a value changes.
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../src/core/model/dutyRules';
import { readOrg, type ChildOffice, type OrgFile } from '../src/core/org';
import { commonApply, commonOf, type CommonData } from '../src/core/org/common';
import { commonDiff, withCommonLeft, withCommonSent } from '../src/core/org/commonDiff';
import { fakeState } from './fixtures';

const base = (): CommonData => ({ settings: { ...fakeState(3).settings, holidays: {} }, rules: { ...DEFAULT_RULES } });
const ours = (holidays: Record<string, string>, restDays = DEFAULT_RULES.restDays): CommonData => {
  const b = base();
  return { settings: { ...b.settings, holidays }, rules: { ...b.rules, restDays } };
};
const kid: ChildOffice = { id: 'c1', level: 'company', name: '1ος Λόχος' };
const org: OrgFile = { self: { id: 'u', level: 'unit', name: 'Μονάδα' }, children: [kid], remindDays: 1 };
const done = (o: OrgFile): ChildOffice => ({ ...o.children[0], ordersDone: ['o1'] });
const sent = withCommonSent(org, 'c1', ['holidays', 'rules'], 'o1');
const H = { '2026-12-30': 'Εορτή' };

describe('commonDiff', () => {
  it('says nothing before a send, and before the order is done', () => {
    expect(commonDiff(kid, base(), ours(H))).toEqual([]);
    expect(commonDiff(sent.children[0], base(), ours(H))).toEqual([]);
    const failed = { ...done(sent), ordersBad: [{ id: 'o1', why: 'όχι' }] };
    expect(commonDiff(failed, base(), ours(H))).toEqual([]);
  });
  it('lists only the sent parts that differ', () => {
    const r = commonDiff(done(sent), base(), ours(H, 5));
    expect(r.map((p) => p.part)).toEqual(['holidays', 'rules']);
    expect(r[0].lines).toEqual([{ what: 'Αργία 30/12/2026', ours: 'Εορτή', theirs: '—' }]);
    expect(r[1].lines[0]).toMatchObject({ what: 'Μέρες ανάπαυσης', ours: '5' });
  });
  it('equal values, own extra items of the company and its local rules are no difference', () => {
    const theirs = ours({ ...H, '2027-01-02': 'Δική τους' });
    theirs.rules.outRooms = { 1: [9] };
    theirs.settings.lists = { specs: { add: [{ name: 'ΔΙΚΗ' }] } };
    const all = withCommonSent(org, 'c1', ['holidays', 'lists', 'rules'], 'o1');
    expect(commonDiff(done(all), theirs, ours(H))).toEqual([]);
  });
  it('after takeCommon nothing differs', () => {
    const o = ours(H, 5);
    o.settings.lists = { specs: { add: [{ name: 'Α' }], hide: ['Β'] } };
    const all = withCommonSent(org, 'c1', ['holidays', 'lists', 'rules'], 'o1');
    expect(commonDiff(done(all), base(), o)).toHaveLength(3);
    const after = commonApply(base(), commonOf(o.settings, o.rules, ['holidays', 'lists', 'rules']));
    expect(commonDiff(done(all), after, o)).toEqual([]);
  });
  it('left so stays hidden until one of the two values changes; a new send forgets it', () => {
    const [p] = commonDiff(done(sent), base(), ours(H));
    const left = withCommonLeft(sent, 'c1', { holidays: p.mark });
    expect(commonDiff(done(left), base(), ours(H))).toEqual([]);
    expect(commonDiff(done(left), base(), ours({ '2026-12-30': 'Άλλη' }))).toHaveLength(1);
    expect(commonDiff(done(left), ours({ '2026-12-30': 'Τους' }), ours(H))).toHaveLength(1);
    const again = withCommonSent(left, 'c1', ['holidays'], 'o1');
    expect(commonDiff(done(again), base(), ours(H))).toHaveLength(1);
  });
  it('org.json keeps the marks and adds nothing when nothing was sent', () => {
    const read = (o: OrgFile) => readOrg(o, () => 'x');
    const left = withCommonLeft(sent, 'c1', { holidays: 'm' });
    expect(JSON.stringify(read(left))).toContain('"holidays":{"order":"o1","left":"m"}');
    expect(JSON.stringify(read(org))).not.toContain('common');
  });
});

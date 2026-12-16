// biome-ignore-all format: dense test code, one line per check
// L3.5b: «Κοινές ρυθμίσεις»: the merge rules (the company's own stay, the unit wins on the same key) and `takeCommon` through `takeOrders`.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { commonApply, commonChanges, commonOf, commonParts, mergeHolidays, mergeLists, mergeRules, LOCAL_RULES } from '../src/core/org/common';
import { DEFAULT_RULES } from '../src/core/model/dutyRules';
import type { Order } from '../src/core/org/orders';
import { fakeState } from './fixtures';

const D = '2026-12-16';
let n = 0;
const ctx: Ctx = { today: D, newId: () => 'c' + ++n };
const order = (cmd: Command): Order => ({ id: 'o1', at: D + 'T09:00', to: 'co-1', toName: '1ος Λόχος', cmd: cmd as never, text: 'Κοινές' });

describe('mergeHolidays', () => {
  it('the company keeps its own, the unit wins on the same date, no duplicates', () => {
    const r = mergeHolidays({ holidays: { '2026-12-30': 'Δική μου', '2026-12-31': 'Παλιά' }, holidaysOff: ['2026-01-06'], holidaysYearly: ['12-30'] }, { holidays: { '2026-12-31': 'Της Μονάδας', '2027-01-02': 'Νέα' }, holidaysOff: ['2026-01-06', '2026-03-25'], holidaysYearly: ['12-30', '05-01'] });
    expect(r.holidays).toEqual({ '2026-12-30': 'Δική μου', '2026-12-31': 'Της Μονάδας', '2027-01-02': 'Νέα' });
    expect(r.holidaysOff).toEqual(['2026-01-06', '2026-03-25']);
    expect(r.holidaysYearly).toEqual(['05-01', '12-30']);
  });
  it('writes no empty lists', () => {
    const r = mergeHolidays({ holidays: {} }, { holidays: {} });
    expect('holidaysOff' in r || 'holidaysYearly' in r).toBe(false);
  });
});

describe('mergeLists', () => {
  it('adds the unit items, replaces the same key, keeps the company items, joins the hidden keys', () => {
    const company = { soldierRanks: { add: [{ name: 'ΔΙΚΟΣ' }, { name: 'Α/Β', hk: 'old' }], hide: ['Χ'] }, specs: { add: [{ name: 'ΜΗΧ' }] } };
    const unit = { soldierRanks: { add: [{ name: 'α/β', hk: 'new' }, { name: 'ΝΕΟΣ' }], hide: ['Ψ'] }, origins: { add: [{ name: 'ΑΘΗΝΑ' }] } };
    const r = mergeLists(company, unit);
    expect(r.soldierRanks?.add).toEqual([{ name: 'ΔΙΚΟΣ' }, { name: 'α/β', hk: 'new' }, { name: 'ΝΕΟΣ' }]);
    expect(r.soldierRanks?.hide).toEqual(['Χ', 'Ψ']);
    expect(r.specs).toEqual({ add: [{ name: 'ΜΗΧ' }] });
    expect(r.origins).toEqual({ add: [{ name: 'ΑΘΗΝΑ' }] });
  });
  it('an item the unit adds is no longer hidden', () => {
    const r = mergeLists({ specs: { hide: ['ΜΗΧ'] } }, { specs: { add: [{ name: 'ΜΗΧ' }] } });
    expect(r.specs).toEqual({ add: [{ name: 'ΜΗΧ' }] });
  });
  it('other parts of the lists (Σ.Ι. table, ΗΚΑΙ rows) stay as the company has them', () => {
    const r = mergeLists({ hkRows: [{ name: 'Χ', grp: 'off' }], si: { add: ['Ι5'] } }, { hkRows: [{ name: 'Υ', grp: 'off' }], specs: { add: [{ name: 'Α' }] } });
    expect(r.hkRows).toEqual([{ name: 'Χ', grp: 'off' }]);
    expect(r.si).toEqual({ add: ['Ι5'] });
  });
});

describe('mergeRules', () => {
  it('the unit value replaces; a key the unit has not set goes; the room and own-duty keys stay', () => {
    const company = { ...DEFAULT_RULES, restDays: 1, dutyMax: 9, outRooms: { 1: [3] }, strictOrder: ['b:7'] };
    const unit = { ...DEFAULT_RULES, restDays: 3 } as Partial<typeof DEFAULT_RULES>;
    const r = mergeRules(company, unit);
    expect(r.restDays).toBe(3);
    expect(r.dutyMax).toBeUndefined();
    expect(r.outRooms).toEqual({ 1: [3] });
    expect(r.strictOrder).toEqual(['b:7']);
  });
  it('commonOf leaves the local keys out of the payload', () => {
    const p = commonOf({ ...fakeState(3).settings }, { ...DEFAULT_RULES, outRooms: { 1: [1] }, strictOrder: ['mg'] }, ['rules']);
    for (const k of LOCAL_RULES) expect(p.rules).not.toHaveProperty(k);
    expect(p.holidays).toBeUndefined();
    expect(commonParts(p)).toEqual(['rules']);
  });
});

describe('takeCommon through takeOrders', () => {
  it('merges in one result, one history line naming the parts; a second copy does nothing', () => {
    const s = fakeState(5);
    const unitSettings = { ...s.settings, holidays: { '2026-12-30': 'Μονάδα' }, lists: { specs: { add: [{ name: 'ΝΕΑ' }] } } };
    const cmd = { t: 'takeCommon', fromName: 'Μονάδα', ...commonOf(unitSettings, { ...DEFAULT_RULES, restDays: 4 }, ['holidays', 'lists', 'rules']) } as unknown as Command;
    const r = apply(s, { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders: [order(cmd)] }, ctx);
    expect(r.state.settings.holidays['2026-12-30']).toBe('Μονάδα');
    expect(r.state.settings.lists?.specs?.add).toEqual([{ name: 'ΝΕΑ' }]);
    expect(r.state.rules.restDays).toBe(4);
    expect(r.state.ordersIn?.[0]).toMatchObject({ id: 'o1', ok: true });
    expect(r.state.ordersIn?.[0].text).toBe('Κοινές ρυθμίσεις από Μονάδα: Αργίες, Λίστες, Κανόνες υπηρεσιών');
  });
  it('a payload that changes nothing is written as «δεν έγινε»', () => {
    const s = fakeState(5);
    const cmd = { t: 'takeCommon', ...commonOf(s.settings, s.rules, ['rules']) } as unknown as Command;
    expect(commonChanges(s, commonOf(s.settings, s.rules, ['rules']))).toBe(false);
    const r = apply(s, { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders: [order(cmd)] }, ctx);
    expect(r.state.ordersIn?.[0]).toMatchObject({ ok: false, why: 'Οι κοινές ρυθμίσεις είναι ήδη ίδιες.' });
    expect(commonApply(s, {})).toEqual({ settings: s.settings, rules: s.rules });
  });
  it('seenOrders closes only lines that exist; an unknown id is refused', () => {
    const s = fakeState(5);
    const cmd = { t: 'takeCommon', ...commonOf({ ...s.settings, holidays: { '2026-12-30': 'Χ' } }, s.rules, ['holidays']) } as unknown as Command;
    const t = apply(s, { t: 'takeOrders', from: 'un', fromName: 'Μονάδα', orders: [order(cmd)] }, ctx).state;
    const r = apply(t, { t: 'seenOrders', ids: ['o1', 'zzz'] }, ctx);
    expect(r.state.ordersIn?.[0].seen).toBe(true);
    expect(r.text).toBe('');
    expect(() => apply(t, { t: 'seenOrders', ids: ['zzz'] }, ctx)).toThrow();
    expect(() => apply(r.state, { t: 'seenOrders', ids: ['o1'] }, ctx)).toThrow();
  });
});

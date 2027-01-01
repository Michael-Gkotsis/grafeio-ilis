// biome-ignore-all format: dense test code, one line per check
// Own fields, the nine input types (core + commands): storage, an OLDER reader, renames, hidden choices, growing from the card.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { OWN_MAX, OWN_TYPES, canonNum, ownMany, ownNum, ownPaper, ownText, readOwnFields, storeType, typeOf, type OwnType } from '../src/core/people/ownFields';
import { ownDefs, ownCell } from '../src/core/reports/ownCols';
import { ownPersonDefs, ownPersonFacts } from '../src/core/analytics/personOwn';
import { catalogueOf } from '../src/core/tableview/catalogue';
import { ownFieldRows } from '../src/core/card/soldierInfo';
import type { OwnField } from '../src/core/model/ownField';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

let n = 0;
const ctx: Ctx = { today: '2027-01-01', newId: () => 'z' + ++n };
const run = (s: AppState, c: Command): AppState => apply(s, c, ctx).state;
const save = (s: AppState, type: OwnType, extra: Record<string, unknown> = {}): AppState =>
  run(s, { t: 'saveOwnField', field: { desk: 'main', name: 'Π ' + type, who: 'pc', ...storeType(type), ...extra } } as Command);
const idOf = (s: AppState): string => s.ownFields![s.ownFields!.length - 1].id;
const put = (s: AppState, v: string | null, add?: string[]): AppState =>
  run(s, { t: 'setOwnVals', who: 'p:1', vals: { [idOf(s)]: v }, ...(add ? { add: { [idOf(s)]: add } } : {}) });
const err = (f: () => unknown): string => { try { f(); return ''; } catch (e) { return (e as Error).message; } };
const edit = (s: AppState, f: Partial<OwnField> & { renames?: Record<string, string> }): AppState => {
  const o = s.ownFields![0];
  return run(s, { t: 'saveOwnField', field: { id: o.id, desk: 'main', name: o.name, who: o.who, kind: o.kind, as: o.as, items: o.items, ...f } } as Command);
};

// the reader of the version before (L3.8), copied: it knows 4 kinds, cuts text at 120 and a list at 20 choices
const oldVal = (kind: string, v: unknown): string => {
  if (typeof v !== 'string') return '';
  if (kind === 'yes') return v === '1' ? '1' : '';
  if (kind === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  return v.trim().slice(0, kind === 'list' ? 40 : 120);
};
const oldRead = (f: OwnField) => {
  if (!['text', 'date', 'yes', 'list'].includes(f.kind)) return null;
  return {
    id: f.id, desk: f.desk, name: f.name, kind: f.kind, who: f.who,
    ...(f.kind === 'list' ? { items: f.items!.slice(0, 20) } : {}),
    vals: Object.fromEntries(Object.entries(f.vals).map(([k, v]) => [k, oldVal(f.kind, v)]).filter(([, v]) => v)),
  };
};

const SAMPLE: Record<OwnType, [string, string]> = {
  text: ['αβ 1ο', 'αβ 1ο'], long: ['μία  \n\n\n\nδύο ', 'μία\n\nδύο'], num: ['0041.50', '41,5'], date: ['2027-02-11', '2027-02-11'],
  time: ['9:05', '09:05'], phone: ['690 000-0000', '690 000-0000'], yes: ['0', '0'], one: ['Β', 'Β'], many: ['Γ, Α', 'Α, Γ'],
};
const ITEMS = ['Α', 'Β', 'Γ'];

describe('types', () => {
  it('each type is stored as an old kind, reads back, and an older reader keeps the field and a readable value', () => {
    for (const t of OWN_TYPES) {
      const [typed, kept] = SAMPLE[t];
      let s = save(fakeState(3), t, t === 'one' || t === 'many' ? { items: ITEMS } : {});
      s = put(s, typed);
      const f = s.ownFields![0];
      expect(typeOf(f), t).toBe(t);
      expect(f.vals['p:1'], t).toBe(kept);
      expect(readOwnFields(JSON.parse(JSON.stringify(s.ownFields))), t).toEqual(s.ownFields);
      const old = oldRead(f)!;
      expect(old, t).not.toBeNull();
      // the older yes knows only '1': «Όχι» reads as not set there
      expect(old.vals['p:1'], t).toBe(t === 'yes' ? undefined : kept);
    }
  });
  it('a field of the old version is unchanged after read and write', () => {
    const old = [
      { id: 'f1', desk: 'main', name: 'Α', kind: 'text', who: 'p', vals: { 'p:1': 'x' } },
      { id: 'f2', desk: 'main', name: 'Β', kind: 'list', who: 'pc', items: ['α'], vals: { 'p:1': 'παλιό' } },
      { id: 'f3', desk: 'd3', name: 'Γ', kind: 'yes', who: 'c', hidden: true, vals: { 'c:x': '1' } },
    ];
    expect(readOwnFields(old)).toEqual(old);
  });
  it('keeps the word of a later version, also when this one saves the field, and behaves as the kind', () => {
    const [f] = readOwnFields([{ id: 'f1', desk: 'main', name: 'Χ', kind: 'text', as: 'money', who: 'p', vals: { 'p:1': 'α'.repeat(300) } }]);
    expect([f.as, typeOf(f), f.vals['p:1'].length]).toEqual(['money', 'text', 300]);
    const s = edit({ ...fakeState(3), ownFields: [f] }, { name: 'Ψ', as: undefined });
    expect(s.ownFields![0].as).toBe('money');
  });
  it('num: canonical text; ownNum', () => {
    expect(['41', '1,75', '1.5', '-3', '007', '-0', '0,50'].map(canonNum)).toEqual(['41', '1,75', '1,5', '-3', '7', '0', '0,5']);
    expect(['', 'α', '1,2,3', '1.000', '1.750', '1,23456', '1234567890123'].map(canonNum)).toEqual([null, null, null, null, null, null, null]);
    const s = put(save(fakeState(3), 'num'), '1.25');
    expect(ownNum(s.ownFields![0], 'p:1')).toBe(1.25);
    expect(ownNum(s.ownFields![0], 'p:2')).toBeNull();
  });
  it('«Όχι» is a value; paper words; a line break is a space on paper', () => {
    const no = put(save(fakeState(3), 'yes'), '0').ownFields![0];
    expect([ownText(no, 'p:1'), ownPaper(no, 'p:1')]).toEqual(['Όχι', 'ΟΧΙ']);
    const long = put(save(fakeState(3), 'long'), 'α\nβ').ownFields![0];
    expect([ownText(long, 'p:1'), ownPaper(long, 'p:1')]).toEqual(['α\nβ', 'Α Β']);
  });
});

describe('choices', () => {
  const list = (t: 'one' | 'many' = 'many') => put(save(fakeState(3), t, { items: ITEMS }), t === 'many' ? 'Α, Β' : 'Α');
  it('a rename with a swap moves the values and the hidden mark in one step', () => {
    let s = edit(list(), { off: ['Α'] });
    s = edit(s, { items: ['Β', 'Α', 'Γ2'], renames: { Α: 'Β', Β: 'Α', Γ: 'Γ2' } });
    expect(s.ownFields![0].off).toEqual(['Β']);
    expect(s.ownFields![0].vals['p:1']).toBe('Β, Α');
    const one = edit(list('one'), { items: ['Β', 'Α', 'Γ'], renames: { Α: 'Β', Β: 'Α' } });
    expect(one.ownFields![0].vals['p:1']).toBe('Β');
  });
  it('a hidden choice is not «(παλιό)»; a removed one is', () => {
    const hidden = edit(list(), { off: ['Β'] }).ownFields![0];
    expect(ownText(hidden, 'p:1')).toBe('Α, Β');
    const gone = edit(list(), { items: ['Α', 'Γ'] }).ownFields![0];
    expect(ownText(gone, 'p:1')).toBe('Α, Β (παλιό)');
    expect(ownMany(gone, 'p:1')).toEqual(['Α', 'Β']);
    // an old choice may stay when the ticks change
    expect(put(edit(list(), { items: ['Α', 'Γ'] }), 'Β, Γ').ownFields![0].vals['p:1']).toBe('Γ, Β');
  });
  it('the card adds choices and the value in ONE command; the same name is reused and a hidden one shows again', () => {
    const s = list();
    const r = apply(s, { t: 'setOwnVals', who: 'p:1', vals: { [idOf(s)]: 'Α, Λεωφορείο' }, add: { [idOf(s)]: ['Λεωφορείο'] } }, ctx);
    expect(r.state.ownFields![0].items).toEqual([...ITEMS, 'Λεωφορείο']);
    expect(r.state.ownFields![0].vals['p:1']).toBe('Α, Λεωφορείο');
    expect(r.text).toBe('Δικά μου πεδία: «Π many»');
    const back = put(edit(s, { off: ['Γ'] }), 'γ', ['γ']).ownFields![0];
    expect([back.items, back.off, back.vals['p:1']]).toEqual([ITEMS, undefined, 'Γ']);
    // new choices only, the value is not touched
    const only = run(s, { t: 'setOwnVals', who: 'p:1', vals: {}, add: { [idOf(s)]: ['Δ'] } }).ownFields![0];
    expect([only.items!.length, only.vals['p:1']]).toEqual([4, 'Α, Β']);
  });
  it('old data of the card command without `add` still works; an older draft keeps off and grow', () => {
    const s = edit(list(), { off: ['Β'], grow: false });
    const t = run(s, { t: 'saveOwnField', field: { id: idOf(s), desk: 'main', name: 'Ν', kind: 'text', as: 'many', who: 'pc', items: ITEMS } });
    expect([t.ownFields![0].off, t.ownFields![0].grow]).toEqual([['Β'], false]);
    expect(edit(t, { grow: true as never }).ownFields![0].grow).toBeUndefined();
  });
});

describe('refusals', () => {
  const base = fakeState(3);
  it('unknown kind or pair', () => {
    for (const field of [{ kind: 'money' }, { kind: 'date', as: 'long' }, { kind: 'text', as: 'money' }])
      expect(err(() => run(base, { t: 'saveOwnField', field: { desk: 'main', name: 'Χ', who: 'p', ...field } } as never))).toBe('Το είδος του πεδίου δεν είναι γνωστό');
  });
  it('list rules: comma in many, repeats, limits', () => {
    expect(err(() => save(base, 'many', { items: ['α,β'] }))).toContain('κόμμα');
    expect(save(base, 'one', { items: ['α,β'] }).ownFields).toHaveLength(1);
    expect(err(() => save(base, 'many', { items: ['α', 'Ά'] }))).toContain('δύο φορές');
    expect(err(() => save(base, 'one', { items: Array.from({ length: OWN_MAX.items + 1 }, (_, i) => 'i' + i) }))).toContain('100');
  });
  it('type lock once values exist, except text → long and one → many', () => {
    const text = put(save(base, 'text'), 'α');
    expect(edit(text, { as: 'long' }).ownFields![0].as).toBe('long');
    expect(err(() => edit(text, { as: 'num' }))).toContain('Το είδος δεν αλλάζει');
    expect(err(() => edit(edit(text, { as: 'long' }), { as: undefined }))).toContain('Το είδος δεν αλλάζει');
    const one = put(save(base, 'one', { items: ['α'] }), 'α');
    expect(typeOf(edit(one, { kind: 'text', as: 'many' }).ownFields![0])).toBe('many');
    expect(err(() => edit(put(save(base, 'one', { items: ['α,β'] }), 'α,β'), { kind: 'text', as: 'many', items: ['γ'] }))).toContain('κόμμα');
    const many = put(save(base, 'many', { items: ['α'] }), 'α');
    expect(err(() => edit(many, { kind: 'list', as: undefined }))).toContain('Το είδος δεν αλλάζει');
  });
  it('adding from the card', () => {
    const s = save(base, 'many', { items: ['α'], grow: false });
    expect(err(() => put(s, 'β', ['β']))).toContain('δεν προστίθενται');
    const t = save(base, 'many', { items: ['α'] });
    expect(err(() => put(t, 'β', ['β,γ']))).toContain('κόμμα');
    expect(err(() => put(t, 'β', ['x'.repeat(41)]))).toContain('40');
    expect(err(() => put(save(base, 'text'), 'β', ['β']))).toContain('δεν έχει λίστα');
    const full = save(base, 'one', { items: Array.from({ length: 100 }, (_, i) => 'i' + i) });
    expect(err(() => put(full, 'νέο', ['νέο']))).toContain('100');
    expect(err(() => put(t, 'ξ'))).toContain('δεν είναι στη λίστα');
  });
  it('values', () => {
    expect(err(() => put(save(base, 'num'), 'δύο'))).toContain('αριθμό');
    expect(err(() => put(save(base, 'time'), '25:00'))).toContain('ώρα');
    expect(err(() => put(save(base, 'phone'), '12'))).toContain('τηλέφωνο');
    expect(err(() => put(save(base, 'long'), 'α'.repeat(1001)))).toContain('1000');
  });
});

describe('the other readers', () => {
  let s = fakeState(3);
  for (const t of ['long', 'num', 'phone', 'yes'] as OwnType[]) s = put(save(s, t), SAMPLE[t][0]);
  const id = (t: string) => s.ownFields!.find((f) => f.name === 'Π ' + t)!.id;
  it('forms: width by type, a text field as before', () => {
    expect(ownDefs(s, 'people').map((d) => d.w)).toEqual([30, 8, 14, 6]);
    const text = put(save(fakeState(3), 'text'), 'Αβ');
    expect([ownDefs(text, 'people')[0].w, ownCell(text, 'p:1', 'of:' + idOf(text))]).toEqual([20, 'ΑΒ']);
    expect(ownCell(s, 'p:1', 'of:' + id('yes'))).toBe('ΟΧΙ');
    expect(ownFieldRows(s, 'p', 'p:1').map((f) => f.value)).toEqual(['ΜΙΑ ΔΥΟ', '41,5', '690 000-0000', 'ΟΧΙ']);
  });
  it('analyses: no phone, «Όχι» is false, a number is a number', () => {
    expect(ownPersonDefs(s).map((d) => d.type)).toEqual(['cat', 'num', 'bool']);
    expect(ownPersonFacts(s, 'p:1')).toEqual({ ['of:' + id('long')]: 'μία δύο', ['of:' + id('num')]: 41.5, ['of:' + id('yes')]: false });
    expect(ownPersonFacts(s, 'p:2')['of:' + id('yes')]).toBeNull();
  });
  it('tables: a phone only «έχει», a number sorts as a number', () => {
    const cols = catalogueOf(s);
    const col = (t: string) => cols.find((c) => c.id === 'of:' + id(t))!;
    expect([col('num').val, col('num').dec]).toEqual(['num', 1]);
    const p = (pid: number) => ({ id: pid }) as never;
    expect([col('phone').per!({} as never, p(1)), col('phone').per!({} as never, p(2))]).toEqual(['έχει', 'δεν έχει']);
    expect(col('num').per!({} as never, p(1))).toBe(41.5);
    expect(col('yes').per!({} as never, p(1))).toBe('Όχι');
  });
});

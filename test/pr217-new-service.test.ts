// PR 2.17 (P-015, P-016, P-018): a new service gets the 24-hour choice, its own code, and the rules toast names what changed.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { DEFAULT_SETTINGS, blocksOf, type AppState } from '../src/shared/domain';
import { codeProblem, codesFor, proposeCode } from '../src/core/duty/newCode';
import { h24Label, h24Range, isH24 } from '../src/renderer/features/duty-blocks/model/steps';
import { blockCommand, initialForm } from '../src/renderer/features/duty-blocks/model/view';
import { savedText } from '../src/renderer/pages/guard/model/savedText';
import { fakeState } from './fixtures';

const ctx = {
  today: '2026-12-10',
  newId: (() => {
    let i = 0;
    return () => 'n' + ++i;
  })(),
};
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;

describe('P-015: 24ωρη από την ώρα αλλαγής', () => {
  it('label shows the real hour, the range is stored as fixed hours', () => {
    expect(h24Label('13:00')).toBe('24ωρη από την ώρα αλλαγής (13:00–13:00)');
    const f = { ...initialForm(undefined), name: 'ΠΥΛΗ', mode: 'fixed' as const, hrs: [h24Range('13:00')] };
    expect(isH24(f, '13:00')).toBe(true);
    expect(isH24(f, '14:00')).toBe(false);
    expect(isH24({ ...f, mode: 'day' }, '13:00')).toBe(false);
    const c = blockCommand(undefined, 'sven', f, false);
    expect(c.t === 'addBlock' && c.hrs).toBe('13:00-13:00');
  });
  it('the saved post says the range, not «ημέρα»', () => {
    const s = fakeState(5);
    const f = { ...initialForm(undefined), name: 'ΠΥΛΗ', mode: 'fixed' as const, hrs: ['13:00-13:00'] };
    const n = run(s, blockCommand(undefined, s.settings.phase || 'sven', f, false));
    const b = blocksOf(n.settings).find((x) => x.name === 'ΠΥΛΗ')!;
    expect(b.posts[0].hrs).toBe('13:00-13:00');
  });
});

describe('P-016: the code of a new service', () => {
  const s = fakeState(5);
  it('proposal: first letter of the name + first free number, never one in use', () => {
    const p = proposeCode(s.settings, 'Πύλη');
    expect(p).toBe('Π1');
    const n = run(s, {
      t: 'addBlock',
      phase: s.settings.phase || 'sven',
      name: 'Πύλη',
      armed: false,
      n: 1,
      hrs: '',
      codes: [p],
    });
    expect(proposeCode(n.settings, 'Πορτιέρης')).toBe('Π2');
    expect(proposeCode(s.settings, '')).toBe('Υ1');
  });
  it('several posts: the number grows', () => {
    expect(codesFor('Π1', 3)).toEqual(['Π1', 'Π2', 'Π3']);
    expect(codesFor('ΠΥΛ', 2)).toEqual(['ΠΥΛ1', 'ΠΥΛ2']);
    expect(codesFor(' Π1 ', 1)).toEqual(['Π1']);
  });
  it('problems: empty, used, absence code', () => {
    expect(codeProblem(s.settings, '', 1)).toMatch(/Λείπει/);
    expect(codeProblem(s.settings, 'Μ1', 1)).toMatch(/υπάρχει ήδη/); // a kitchen code
    expect(codeProblem(s.settings, 'Κ.Α', 1)).toMatch(/απουσίας/);
    expect(codeProblem(s.settings, 'Π1', 1)).toBe('');
  });
  it('the command writes the typed codes; a clash falls back to the free ones', () => {
    const ph = s.settings.phase || 'sven';
    const a = run(s, { t: 'addBlock', phase: ph, name: 'Πύλη', armed: false, n: 2, hrs: '', codes: ['Π1', 'Π2'] });
    expect(
      blocksOf(a.settings)
        .find((x) => x.name === 'Πύλη')!
        .posts.map((p) => p.code),
    ).toEqual(['Π1', 'Π2']);
    const b = run(a, { t: 'addBlock', phase: ph, name: 'Πύργος', armed: false, n: 1, hrs: '', codes: ['Π1'] });
    expect(blocksOf(b.settings).find((x) => x.name === 'Πύργος')!.posts[0].code).not.toBe('Π1');
    const c = run(s, { t: 'addBlock', phase: ph, name: 'Χ', armed: false, n: 1, hrs: '' });
    expect(blocksOf(c.settings).find((x) => x.name === 'Χ')!.posts[0].code).toMatch(/^Υ\d/);
  });
});

describe('P-018: the rules toast names what changed', () => {
  const wk = { 1: { out: '', backOut: '', backDn: '', train: false } };
  const r = { restDays: 1 } as never;
  const before = { r, ds: '14:00', wk } as never;
  it('only the cycle start', () => {
    expect(savedText(before, { r, ds: '13:00', wk } as never, 'ανάπαυση 1 ημ.')).toBe(
      'Άλλαξε: ο κύκλος ξεκινά στις 13:00',
    );
  });
  it('only a rule', () => {
    const t = savedText(before, { r: { restDays: 2 } as never, ds: '14:00', wk } as never, 'ανάπαυση 2 ημ.');
    expect(t).toBe('Άλλαξε: ανάπαυση 2 ημ.');
  });
  it('both, and unknown before', () => {
    expect(savedText(before, { r: { restDays: 2 } as never, ds: '13:00', wk } as never, 'Χ')).toContain(
      'ο κύκλος ξεκινά στις 13:00 · Χ',
    );
    expect(savedText(undefined, { r, ds: '13:00', wk } as never, 'Χ')).toBe('Οι κανόνες άλλαξαν: Χ');
  });
  it('the hub already has «Κανόνες» and «Ώρες» rows', async () => {
    const { HUB_ROWS } = await import('../src/renderer/pages/guard/model/setup/dutyHub');
    const gopens = HUB_ROWS.flatMap((x) => ('gset' in x.go ? [x.go.gset] : []));   // PA.6b: the rows open parts of the tab «Ρύθμιση»
    expect(gopens).toEqual(expect.arrayContaining(['rules', 'hours']));
    expect(DEFAULT_SETTINGS).toBeTruthy();
  });
});

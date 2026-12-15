// PR 2.17 (P-026, P-027, P-028, P-031, P-143, P-104, P-159): columns of the unit, limit 0, names as written, Σ.Ι. words,
// the men who left the seats, the month fill numbers and the future holiday word.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { NONE_KEY, capCols } from '../src/shared/rules';
import { blocksOf, type AppState } from '../src/shared/domain';
import { colWord, hiddenCount, othersWord, shownCols } from '../src/renderer/pages/guard/model/whoView';
import { bulkTargets, siCells, whoSentence, type WhoCell } from '../src/renderer/pages/guard/model/setup/whoWords';
import type { DutyCol } from '../src/renderer/pages/guard/model/setup/dutyCols';
import { fillHolidays } from '../src/renderer/pages/guard/model/fillHolidays';
import { ruleBlock } from '../src/shared/rules';
import { fakeState } from './fixtures';

const ctx = {
  today: '2026-10-01',
  newId: (() => {
    let i = 0;
    return () => 'n' + ++i;
  })(),
};
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const ownBlock = (s: AppState, name: string): AppState =>
  run(s, { t: 'addBlock', phase: s.settings.phase || 'sven', name, armed: false, n: 1, hrs: '' });

describe('P-026: only the duties of the unit', () => {
  it('«Ποιος κάνει τι» shows the columns of the form in force', () => {
    const s = ownBlock(fakeState(5), 'ΠΥΛΗ');
    const all = capCols(s.settings);
    const shown = shownCols(all, s.settings.phase || 'sven');
    expect(shown.length).toBeLessThan(all.length);
    expect(shown.every((c) => c.phases.includes(s.settings.phase || 'sven'))).toBe(true);
    expect(shown.some((c) => c.label === 'ΠΥΛΗ')).toBe(true);
  });
  it('the switch shows every column again and counts the hidden ones', () => {
    const s = ownBlock(fakeState(5), 'ΠΥΛΗ');
    const all = capCols(s.settings);
    const phase = s.settings.phase || 'sven';
    const n = hiddenCount(all, phase);
    expect(n).toBeGreaterThan(0);
    expect(shownCols(all, phase, true)).toHaveLength(all.length);
    expect(shownCols(all, phase).length + n).toBe(all.length);
    expect(othersWord(n, false)).toBe('Δείξε και τις υπηρεσίες των άλλων σετ (' + n + ')');
    expect(othersWord(n, true)).toBe('Μόνο το σετ που ισχύει');
  });
  it('the Σ.Ι. sentence counts only the duties of the form in force', () => {
    const cols = [
      { id: 'a', name: 'Α', armed: false, kind: 'other', posts: [] },
      { id: 'b', name: 'Β', armed: false, kind: 'other', posts: [], inPhase: 'ΣΠΕΝ' },
    ] as unknown as DutyCol[];
    const cells = siCells({}, 'Ι1', '', cols);
    expect(cells).toHaveLength(1);
  });
});

describe('P-027: limit 0 = «Καμία υπηρεσία»', () => {
  it('sets the switch, drops the limit, one command', () => {
    const s = fakeState(5);
    const p = s.people[1];
    const n = run(s, { t: 'updatePerson', person: { ...p, dutyMax: 0 } });
    expect('dutyMax' in n.people[1]).toBe(false);
    expect(n.caps[p.id]?.[NONE_KEY]).toBeTruthy();
    const m = run(s, { t: 'updatePerson', person: { ...p, dutyMax: undefined } });
    expect(m.caps[p.id]?.[NONE_KEY]).toBeUndefined();
  });
});

describe('P-028: a service name as the user wrote it', () => {
  it('own column keeps capitals; a built-in label goes to small letters', () => {
    const s = ownBlock(fakeState(5), 'ΠΥΛΗ');
    const cols = capCols(s.settings);
    expect(colWord(cols.find((c) => c.label === 'ΠΥΛΗ')!)).toBe('ΠΥΛΗ');
    expect(colWord(cols.find((c) => !c.block)!)).toBe(cols.find((c) => !c.block)!.label.toLowerCase());
  });
  it('the setCap toast text', () => {
    const s = ownBlock(fakeState(5), 'ΠΥΛΗ');
    const col = capCols(s.settings).find((c) => c.label === 'ΠΥΛΗ')!;
    const r = apply(s, { t: 'setCap', pid: s.people[0].id, key: col.key, v: 'off' }, ctx);
    expect(r.text).toContain('δεν κάνει ΠΥΛΗ');
  });
});

describe('P-031: Σ.Ι. words', () => {
  const cell = (id: string, v: 'yes' | 'no' | 'last'): WhoCell => ({ id, name: 'ΥΠΗΡ' + id, armed: false, v });
  it('names the one duty, says none, and «Όλες Όχι» sets every duty', () => {
    const one = [cell('A', 'yes'), cell('B', 'no'), cell('C', 'no')];
    expect(whoSentence(one).text).toBe('Μπαίνει μόνο στη ΥΠΗΡA.');
    expect(whoSentence([cell('A', 'no'), cell('B', 'no')]).text).toMatch(/^Μπαίνει σε 0 από 2 υπηρεσίες\./);
    expect([...bulkTargets(one, 'allNo').values()]).toEqual(['no', 'no', 'no']);
  });
});

describe('P-143: the edit of a service names the men who left the seats', () => {
  it('count and names, up to 5 then «και N ακόμα»', () => {
    let s = ownBlock(fakeState(12), 'ΜΑΓ');
    const ph = s.settings.phase || 'sven';
    const b = blocksOf(s.settings, ph).find((x) => x.name === 'ΜΑΓ')!;
    s = run(s, { t: 'editBlock', phase: ph, id: b.id, name: 'ΜΑΓ', nums: 7, per: 1, hrs: {} });
    const posts = blocksOf(s.settings, ph).find((x) => x.id === b.id)!.posts;
    const day = '2026-10-05';
    s = { ...s, guards: { [day]: Object.fromEntries(posts.map((p, i) => [p.k, s.people[i].id])) } };
    const r = apply(s, { t: 'editBlock', phase: ph, id: b.id, name: 'ΜΑΓ', hrs: {}, from: '2026-10-06' }, ctx);
    expect(r.text).toMatch(/βγήκαν 7 υπηρεσίες από αύριο και μετά \(.+, .+, .+, .+, .+ και 2 ακόμα\)/);
    const one = apply(
      { ...s, guards: { [day]: { [posts[0].k]: s.people[0].id } } },
      { t: 'editBlock', phase: ph, id: b.id, name: 'ΜΑΓ', hrs: {}, from: '2026-10-06' },
      ctx,
    );
    expect(one.text).toMatch(/βγήκε 1 υπηρεσία|βγήκαν 1 υπηρεσία/);
    expect(one.text).not.toMatch(/ακόμα/);
  });
});

describe('P-104 / P-159: month fill words', () => {
  it('names the holidays inside the days, not plain weekends', () => {
    const s = fakeState(3);
    const t = fillHolidays(s.settings, ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-28']);
    expect(t).toContain('25/12');
    expect(t).not.toContain('28/12');
    expect(fillHolidays(s.settings, ['2026-12-29'])).toBe('');
  });
  it('«Θα κάνει αργία» for a later day, «Έκανε αργία» for an earlier one', () => {
    const after = (d: string) => ({ ...fakeState(20), guards: { [d]: { th1: 2 } } });
    expect(ruleBlock(after('2026-12-27'), '2026-12-25', 2)).toMatch(/^Θα κάνει αργία/);
    expect(ruleBlock(after('2026-12-25'), '2026-12-27', 2)).toMatch(/^Έκανε αργία/);
  });
});

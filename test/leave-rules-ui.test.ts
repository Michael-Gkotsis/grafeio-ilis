// biome-ignore-all format: dense test code, one line per check
// G1 part 2: the screens of the leave rules: the table, the window, the reset, «Παραμεθόριος», the ready ΤΑΠ kind, `max: null`.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import * as H from './support/screens-harness';
import { LeaveRules } from '../src/renderer/features/list-edit/ui/LeaveRules';
import { LeaveRuleDialog } from '../src/renderer/features/list-edit/ui/LeaveRuleDialog';
import { BorderCard } from '../src/renderer/pages/settings/ui/sections/BorderCard';
import {
  commonCmd, commonLine, draftOf, earnForMonths, earnSentence, forMonthsLine, resetCmd, resetPlan, ruleCmd, ruleDiff, ruleOfDraft, ruleRows,
} from '../src/renderer/features/list-edit/model/leaveRulesView';
import { borderCmd, borderHelp, isNotService, notServiceCmd } from '../src/renderer/pages/settings/model/borderView';
import { readLeaveRule } from '../src/core/model/leaveRule';
import { newServe } from '../src/core/leaves/service';
import { defaultRule, kindKey, rulesOf, TAP_KEY, SICK_KEY } from '../src/core/leaves/rules';
import { leaveCol, leaveMode } from '../src/core/people/kinds';
import { listOf, listRows } from '../src/core/people/ranks';
import { hkFeeds } from '../src/core/hkai/hkStates';
import { FIELD_TIPS } from '../src/renderer/shared/lib/fieldTips';
import { ROUTES, searchSettings } from '../src/renderer/pages/settings/model/settingsIndex';
import { fakeState } from './fixtures';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const ctx: Ctx = { today: '2026-12-17', newId: () => 'x' };
const okRule = (r: ReturnType<typeof ruleOfDraft>) => { if (!r.ok) throw new Error(r.error); return r.rule; };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const base = (over: Record<string, unknown> = {}): AppState => { const s = fakeState(10); return { ...s, settings: { ...s.settings, ...over } as never }; };
let world: H.World;
beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
const withState = (s: AppState): H.World => ({ ...world, state: s, store: { ...world.store, state: s } });
const html = (s: AppState, el: unknown) => H.renderIn(withState(s), 'records', {}, el as never);

describe('the rows and words', () => {
  it('sentences and the months line', () => {
    expect(earnSentence({ k: 'per', days: 3, months: 2 })).toBe('3 μέρες ανά 2 μήνες');
    expect(earnSentence({ k: 'none' })).toBe('με απόφαση');
    expect(earnSentence({ k: 'border', days: 2 })).toBe('2 μέρες ανά πλήρη μήνα στην παραμεθόριο');
    expect(earnSentence({ k: 'child', days: 1 })).toBe('1 μέρα ανά παιδί');
    const k = defaultRule(kindKey('Κανονική'), 'Κανονική');
    expect(earnForMonths(k, 9)).toBe(15); expect(earnForMonths(k, 12)).toBe(18); expect(earnForMonths(k, 120)).toBe(30); // cut by the most
    expect(forMonthsLine(k)).toBe('Για 9 μήνες βγαίνει 15 μέρες · για 12 μήνες: 18');
    expect(commonLine(3)).toBe('Κοινό όριο: 3 μέρες για κάθε μήνα θητείας (12 μήνες: 36 · 9 μήνες: 27)');
  });
  it('rows: ΤΑΠ only with border; own kinds follow', () => {
    // Michael 23/12: the nine ready kinds of the ΚΥΑ have rules too; «Άτυπη» (never charged) is last
    const ready = ['Αιμοδοσίας', 'Ορκωμοσίας', 'Αγροτική', 'Φοιτητική', 'Θεομηνίας', 'Προσωπική', 'Γονική', 'Επικίνδυνης εργασίας'];
    expect(ruleRows(base().settings).map((r) => r.name)).toEqual(['Κανονική', 'Ειδική', 'Αναρρωτική', 'Τιμητική', ...ready, 'Άτυπη']);
    const b = ruleRows(base({ border: { from: '2026-03-01' }, lists: { leaveKinds: { add: [{ name: 'ΓΟΝΙΚΗ' }] } } }).settings);
    const others = ready.filter((x) => x !== 'Γονική'); // the unit's own «ΓΟΝΙΚΗ» takes the place of the ready one
    expect(b.map((r) => r.name)).toEqual(['Κανονική', 'Ειδική', 'Αναρρωτική', 'Τιμητική', 'ΤΑΠ', ...others, 'ΓΟΝΙΚΗ', 'Άτυπη']);
    const tap = b.find((r) => r.name === 'ΤΑΠ')!;
    expect(tap.sentence).toBe('2 μέρες ανά πλήρη μήνα στην παραμεθόριο'); expect(tap.most).toBe('—'); expect(tap.inLimit).toBe(false);
    expect(ruleRows(base().settings).find((r) => r.name === 'Κανονική')).toMatchObject({ most: '30', inLimit: true });
  });
});

describe('the window saves ONE setSettings with only the difference', () => {
  const kan = (s: AppState) => ruleRows(s.settings).find((r) => r.name === 'Κανονική')!.rule;
  it('a changed rule stores only what differs; back to the default removes the key', () => {
    const s0 = base();
    const d = draftOf(kan(s0)); d.days = '4'; d.max = '';
    const r = ruleOfDraft(d, kan(s0)); expect(r.ok).toBe(true);
    const c = ruleCmd(s0.settings, okRule(r));
    expect(c).toMatchObject({ t: 'setSettings', settings: { leaveRules: { [kindKey('Κανονική')]: { earn: { k: 'per', days: 4, months: 2, rest: true }, max: null } } } });
    const s1 = run(s0, c);
    expect(s1.settings.leaveRules).toEqual({ [kindKey('Κανονική')]: { earn: { k: 'per', days: 4, months: 2, rest: true }, max: null } });
    expect(kan(s1)).toMatchObject({ max: null, earn: { days: 4 } });
    const back = { rule: okRule(ruleOfDraft(draftOf(defaultRule(kindKey('Κανονική'), 'Κανονική')), kan(s1))) };
    expect(ruleCmd(s1.settings, back.rule)).toMatchObject({ settings: { leaveRules: undefined } });
    expect(run(s1, ruleCmd(s1.settings, back.rule)).settings.leaveRules).toBeUndefined();
  });
  it('a bad draft says why', () => {
    const k = kan(base());
    expect(ruleOfDraft({ ...draftOf(k), days: 'x' }, k)).toMatchObject({ ok: false });
    expect(ruleOfDraft({ ...draftOf(k), months: '0' }, k)).toMatchObject({ ok: false });
    expect(ruleOfDraft({ ...draftOf(k), max: '-1' }, k)).toMatchObject({ ok: false });
  });
  it('Αναρρωτική keeps its «δεν μετρούν ως θητεία» numbers; the diff is empty for the default', () => {
    const sick = ruleRows(base().settings).find((r) => r.key === SICK_KEY)!.rule;
    expect(sick.asService).toEqual({ days: 3, months: 2, rest: true });
    expect(ruleDiff(sick)).toBeNull();
    const d = draftOf(sick); d.svc = { days: '4', months: '2' };
    expect(ruleDiff(okRule(ruleOfDraft(d, sick)))).toEqual({ asService: { days: 4, months: 2, rest: true } });
  });
  it('the common limit: ONE command, 3 = no key', () => {
    expect(commonCmd(2)).toMatchObject({ settings: { leaveCommon: { perMonth: 2 } } });
    expect(commonCmd(3)).toMatchObject({ settings: { leaveCommon: undefined } });
    expect(run(base(), commonCmd(2)).settings.leaveCommon).toEqual({ perMonth: 2 });
  });
  it('`max: null` is read as «no most»', () => {
    expect(readLeaveRule({ max: null })).toEqual({ max: null });
    expect(readLeaveRule({ max: 'x' })).toEqual({});
    expect(rulesOf({ lists: undefined, leaveRules: { [kindKey('Κανονική')]: { max: null } }, border: undefined })[kindKey('Κανονική')].max).toBeNull();
  });
});

describe('«Όπως τα έφερε η εφαρμογή»', () => {
  it('no plan while nothing differs; the plan lists what changes; the command clears both keys', () => {
    expect(resetPlan(base().settings)).toBeNull();
    const s = run(run(base(), commonCmd(2)), ruleCmd(base().settings, { ...defaultRule(kindKey('Κανονική'), 'Κανονική'), max: null }));
    const plan = resetPlan(s.settings)!;
    expect(plan[0]).toBe('Κανονική: 3 μέρες ανά 2 μήνες · κοινό όριο → 3 μέρες ανά 2 μήνες · το πολύ 30 · κοινό όριο');
    expect(plan[1]).toBe('Κοινό όριο: 2 μέρες ανά μήνα → 3 μέρες ανά μήνα');
    const after = run(s, resetCmd());
    expect(after.settings.leaveRules).toBeUndefined(); expect(after.settings.leaveCommon).toBeUndefined();
    expect(resetPlan(after.settings)).toBeNull();
  });
});

describe('the screens', () => {
  it('the section: heading, rows, common line, the buttons', () => {
    const h = html(base(), createElement(LeaveRules as never));
    for (const t of ['Κανόνες αδειών στρατιωτών', 'Είδος', 'Δικαιούται', 'Το πολύ', 'Κοινό όριο', 'Κανονική', '3 μέρες ανά 2 μήνες', 'Αναρρωτική', 'με απόφαση', 'Τιμητική', 'Κοινό όριο: 3 μέρες για κάθε μήνα θητείας (12 μήνες: 36 · 9 μήνες: 27)', 'Όπως τα έφερε η εφαρμογή']) expect(h, t).toContain(t);
    expect(h).not.toContain('ΤΑΠ');
  });
  it('with border the table has ΤΑΠ', () => { expect(html(base({ border: { from: '2026-03-01' } }), createElement(LeaveRules as never))).toContain('2 μέρες ανά πλήρη μήνα στην παραμεθόριο'); });
  it('the window of one kind: fields and the live line', () => {
    const row = ruleRows(base().settings)[0];
    const h = html(base(), createElement(LeaveRuleDialog as never, { row, onSave: () => {}, onClose: () => {} }));
    for (const t of ['Κανόνας άδειας: Κανονική', 'Πόσες μέρες δικαιούται', 'Το πολύ (μέρες)', 'Μετρά στο κοινό όριο', 'Για 9 μήνες βγαίνει 15 μέρες · για 12 μήνες: 18']) expect(h, t).toContain(t);
    const sick = ruleRows(base().settings).find((r) => r.key === SICK_KEY)!;
    expect(html(base(), createElement(LeaveRuleDialog as never, { row: sick, onSave: () => {}, onClose: () => {} }))).toContain('Μέρες πάνω από');
  });
});

describe('«Παραμεθόριος»', () => {
  it('ONE command each; undefined when «Όχι»', () => {
    expect(borderCmd(true, '2026-03-01')).toMatchObject({ settings: { border: { from: '2026-03-01' } } });
    expect(borderCmd(false, '2026-03-01')).toMatchObject({ settings: { border: undefined } });
    expect(run(base(), borderCmd(true, '2026-03-01')).settings.border).toEqual({ from: '2026-03-01' });
    expect(run(run(base(), borderCmd(true, '2026-03-01')), borderCmd(false, '2026-03-01')).settings.border).toBeUndefined();
  });
  it('the help line takes the days of the ΤΑΠ rule', () => {
    expect(borderHelp(base({ border: { from: '2026-03-01' } }).settings)).toBe('Οι στρατιώτες παίρνουν ΤΑΠ: 2 μέρες για κάθε πλήρη μήνα.');
    const s = run(base({ border: { from: '2026-03-01' } }), ruleCmd(base().settings, { ...defaultRule(TAP_KEY, 'ΤΑΠ'), earn: { k: 'border', days: 3 } }));
    expect(borderHelp(s.settings)).toContain('3 μέρες');
  });
  it('«δεν μετρούν ως θητεία» ticks: the default list is no key', () => {
    const s0 = base();
    expect(['LIP', 'ADK', 'AGN'].every((t) => isNotService(s0.settings, t as never))).toBe(true);
    const c = notServiceCmd(s0.settings, 'AGN', false);
    expect(c).toMatchObject({ settings: { notService: ['LIP', 'ADK'] } });
    const s1 = run(s0, c);
    expect(isNotService(s1.settings, 'AGN')).toBe(false);
    expect(notServiceCmd(s1.settings, 'AGN', true)).toMatchObject({ settings: { notService: undefined } });
  });
  it('the card: off shows the switch and the ticks; on shows the day and the help', () => {
    const off = html(base(), createElement(BorderCard as never));
    for (const t of ['Παραμεθόριος', 'Μέρες που δεν μετρούν ως θητεία', 'Λιποταξία', 'Αδικαιολόγητη απουσία', 'Σε άγνοια']) expect(off, t).toContain(t);
    expect(off).toContain('Θητεία νέων στρατιωτών');
    expect(html(base({ border: { from: '2026-03-01' } }), createElement(BorderCard as never))).toContain('2 μέρες για κάθε πλήρη μήνα.');
  });
  it('tips, search and the route', () => {
    for (const k of ['unit.border', 'unit.borderFrom', 'unit.notService']) expect((FIELD_TIPS as Record<string, string>)[k], k).toBeTruthy();
    expect(searchSettings('παραμεθόριος').length).toBeGreaterThan(0);
    expect(searchSettings('κανόνες αδειών').some((e) => e.where === ROUTES.leaveRules)).toBe(true);
  });
});

describe('the ready ΤΑΠ kind shows only with border', () => {
  it('list rows, listOf and the ΗΚΑΙ states', () => {
    expect(listRows(undefined, 'leaveKinds').some((r) => r.name === 'ΤΑΠ')).toBe(false);
    expect(listRows(undefined, 'leaveKinds', { border: true }).find((r) => r.name === 'ΤΑΠ')).toMatchObject({ ready: true, col: 'eid' });
    expect(listOf(undefined, 'leaveKinds')).not.toContain('ΤΑΠ');
    expect(listOf(undefined, 'leaveKinds', { border: true })).toContain('ΤΑΠ');
    const names = (s: AppState) => hkFeeds(s.settings).map((r) => r.name).join('|');
    expect(names(base())).not.toContain('ΤΑΠ'); expect(names(base({ border: { from: '2026-03-01' } }))).toContain('ΤΑΠ');
  });
  it('a ΤΑΠ leave counts in the Ειδικές column and as prevented, with no own item stored', () => {
    expect(leaveCol('ΤΑΠ', undefined)).toBe('eid');
    expect(leaveMode({ type: 'LEAVE', kind: 'ΤΑΠ' }, undefined)).not.toBeUndefined();
    expect(leaveCol('Κανονική', undefined)).toBe(leaveCol('Κανονική', { leaveKinds: { add: [{ name: 'Χ' }] } }));
  });
});

describe('a new man in a border unit', () => {
  it('the dialog starts on 9 months (ν. 5265/2026, άρθρο 246); the soldier form offers 8 for a reduced service', async () => {
    const { UnitFields } = await import('../src/renderer/features/person-edit/ui/UnitFields');
    const x = { ...base().people[0], serve: 8 as const };
    expect(html(base({ mode: 'unit' }), createElement(UnitFields as never, { x, setX: () => {}, id: 'np', isNew: true }))).toContain('8 μήνες (μειωμένη 9 μηνών σε παραμεθόριο)');
    expect(newServe({ border: { from: '2026-03-01' } })).toBe(9);
    expect(newServe({})).toBe(12);
  });
});

// biome-ignore-all format: dense test code, one line per check
// The «ΦΕΚ» page, the «ΦΕΚ» links and «Όπως το ΦΕΚ» (proposal 17).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import * as H from './support/screens-harness';
import { startSession } from './support/probe';
import { flat } from './support/html';
import { GuideScreen } from '../src/renderer/screens/guide';
import { FekLink } from '../src/renderer/shared/model';
import { LeaveRules } from '../src/renderer/features/list-edit/ui/LeaveRules';
import { fekDiff, commonFekDiff, ruleCmd, ruleRows } from '../src/renderer/features/list-edit/model/leaveRulesView';
import { jailCmd, jailFek, newServeFek } from '../src/renderer/pages/settings/model/borderView';
import { ONCE_PARAMS } from '../src/renderer/app/hooks';
import { defaultRule, kindKey } from '../src/core/leaves/rules';
import { plain, searchGuide } from '../src/renderer/pages/guide/model/view';
import { fakeState } from './fixtures';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const ctx: Ctx = { today: '2026-12-23', newId: () => 'x' };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const base = (over: Record<string, unknown> = {}): AppState => { const s = fakeState(10); return { ...s, settings: { ...s.settings, ...over } as never }; };
const KAN = kindKey('Κανονική');
const kan = (s: AppState) => ruleRows(s.settings).find((r) => r.key === KAN)!.rule;
let world: H.World;
beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
const withState = (s: AppState): H.World => ({ ...world, state: s, store: { ...world.store, state: s } });
const html = (s: AppState, el: unknown, params = {}) => flat(H.renderIn(withState(s), 'records', params, el as never));

describe('«Άλλαξε από το ΦΕΚ»', () => {
  const s0 = base();
  const changed = run(s0, ruleCmd(s0.settings, { ...kan(s0), earn: { k: 'per', days: 4, months: 2, rest: true } }));
  it('says only the parts that differ; own kinds and the default say nothing', () => {
    expect(fekDiff(kan(s0))).toBeNull();
    expect(fekDiff(kan(changed))).toBe('Άλλαξε από το ΦΕΚ: 3 μέρες ανά 2 μήνες → 4 μέρες ανά 2 μήνες');
    expect(fekDiff({ ...kan(s0), max: null, inLimit: false })).toBe('Άλλαξε από το ΦΕΚ: το πολύ 30 → χωρίς ανώτατο · μετρά στο κοινό όριο → δεν μετρά στο κοινό όριο');
    expect(fekDiff({ ...defaultRule(kindKey('ΓΟΝΙΚΗ'), 'ΓΟΝΙΚΗ'), max: 3 })).toBeNull();
    expect(commonFekDiff(3)).toBeNull();
    expect(commonFekDiff(4)).toBe('Άλλαξε από το ΦΕΚ: 3 → 4');
  });
  it('the row shows the line and «Όπως το ΦΕΚ»; the command leaves no stored key', () => {
    const h = html(changed, createElement(LeaveRules as never));
    expect(h).toContain('Άλλαξε από το ΦΕΚ');
    expect(h).toContain('Όπως το ΦΕΚ');
    expect(html(s0, createElement(LeaveRules as never))).not.toContain('Όπως το ΦΕΚ');
    const back = ruleCmd(changed.settings, defaultRule(KAN, 'Κανονική'));
    expect(back.t).toBe('setSettings');
    expect(run(changed, back).settings.leaveRules).toBeUndefined();
  });
  it('one press is one command', () => {
    const runFn = vi.fn(async () => true);
    const w = withState(changed);
    const s = startSession(() => H.renderIn({ ...w, store: { ...w.store, run: runFn } as never }, 'records', {}, createElement(LeaveRules as never)));
    try { s.render(); s.press('Όπως το ΦΕΚ'); } finally { s.stop(); }
    expect(runFn).toHaveBeenCalledTimes(1);
    expect(runFn.mock.calls[0]).toMatchObject([{ t: 'setSettings', settings: { leaveRules: undefined } }, false]);
  });
  it('jail days and the months of a new man', () => {
    expect(jailFek({})).toBeNull();
    expect(jailFek({ jailFree: null })).toBe('Άλλαξε από το ΦΕΚ: 20 → όλες');
    expect(jailCmd({ jailFree: null }, '20')).toMatchObject({ settings: { jailFree: undefined } });
    expect(newServeFek({})).toBeNull();
    expect(newServeFek({ newServe: 8, border: { from: '2026-01-01' } })).toBe('Άλλαξε από το ΦΕΚ: 9 → 8');
  });
});

describe('the «ΦΕΚ» link', () => {
  const link = (s: AppState, props: Record<string, unknown>) => html(s, createElement(FekLink as never, props));
  it('is a button with the topic and the ΦΕΚ; tipOnly or a closed guide leaves only the tip', () => {
    const h = link(base(), { id: 'leaveKan' });
    expect(h).toContain('<button');
    expect(h).toContain('aria-label="ΦΕΚ: Κανονική άδεια"');
    expect(h).toContain('data-tip="ΦΕΚ Β΄ 2808/2016, άρθρο 29"');
    expect(link(base(), { id: 'leaveKan', tipOnly: true })).not.toContain('<button');
    expect(link(base({ hide: ['@2', 'guide'] }), { id: 'leaveKan' })).not.toContain('<button');
  });
  it('a press opens the guide on the row', () => {
    const go = vi.fn();
    const s = startSession(() => H.renderIn(withState(base()), 'records', {}, createElement(FekLink as never, { id: 'jail' }), {}, { go }));
    try { s.render(); s.press('ΦΕΚ: Φυλάκιση και θητεία'); } finally { s.stop(); }
    expect(go).toHaveBeenCalledWith('guide', { topic: 'fek', fek: 'jail' });
  });
});

describe('the guide page', () => {
  const page = (params: Record<string, string>) => html(base(), createElement(GuideScreen as never), params);
  it('draws the table; the asked row is marked; the place cell is a link', () => {
    const h = page({ topic: 'fek' });
    expect(h).toContain('Τι παίρνει η εφαρμογή');
    expect(h).not.toContain('guide__mark');
    const marked = page({ topic: 'fek', fek: 'jail' });
    expect(marked).toMatch(/<tr class="guide__mark" aria-current="true"><td class="guide__markbar"><b>Φυλάκιση και θητεία<\/b>/);
    expect(marked).toContain('Άδειες › Λίστες › Κανόνες αδειών</button>');
  });
  it('a press on a place goes there', () => {
    const go = vi.fn();
    const s = startSession(() => H.renderIn(withState(base()), 'guide', { topic: 'fek' }, createElement(GuideScreen as never), {}, { go }));
    try { s.render(); s.press('Στελέχη › Νέοι βαθμοί 2027'); } finally { s.stop(); }
    expect(go).toHaveBeenCalledWith('cadre', { ranks: '1' });
  });
  it('the search finds it; the mark is not remembered', () => {
    expect(searchGuide('ΦΕΚ')[0].topic.id).toBe('fek');
    expect(searchGuide('διάταγμα')[0].topic.id).toBe('fek');
    expect(plain('((fek:serve|Πού))')).toBe('Πού');
    expect(ONCE_PARAMS).toContain('fek');
  });
});

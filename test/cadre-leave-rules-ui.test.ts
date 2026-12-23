// The screens of the leaves of the στελέχη: the card of the settings, its window, what is stored, the warnings of the
// window «Κατάσταση» and the tiles of the member card.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { CADRE_RULE_DEFAULTS } from '../src/core/cadre/leaveRules';
import { StatusWarnings } from '../src/renderer/features/cadre-edit/ui/StatusWarnings';
import { draftOf, ruleCmd, ruleOfDraft, ruleRows } from '../src/renderer/pages/settings/model/cadreLeaveRulesView';
import { searchSettings } from '../src/renderer/pages/settings/model/settingsIndex';
import { CadreLeaveRuleDialog } from '../src/renderer/pages/settings/ui/sections/CadreLeaveRuleDialog';
import { CadreLeaveRulesCard } from '../src/renderer/pages/settings/ui/sections/CadreLeaveRulesCard';
import { LeaveTab } from '../src/renderer/widgets/cadre-sheet/ui/LeaveTab';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
const render = (comp: unknown, props: object = {}, w = world) =>
  H.renderIn(w, 'templates', { tab: 'unit' }, createElement(comp as ComponentType<object>, props));
const none = {};

describe('the card', () => {
  it('has ten rows, each with «Άλλαξε», and no «Όπως το ΦΕΚ» while nothing changed', () => {
    const out = render(CadreLeaveRulesCard);
    expect(ruleRows(none)).toHaveLength(10);
    expect(out.match(/Άλλαξε/g)).toHaveLength(10);

    expect(out).not.toContain('Όπως το ΦΕΚ');
    expect(ruleRows(none)[1].sentence).toBe('Ως 4 μέρες κάθε φορά, όχι μετά από Κανονική, ως 30/12.');
  });
  it('says what differs from the law', () => {
    const row = ruleRows({ cadreLeaveRules: { death: { most: 6 } } }).find((r) => r.id === 'death')!;
    expect(row.sentence).toBe('Ως 6 μέρες κάθε φορά.');
    expect(row.diff).toBe('Άλλαξε από το ΦΕΚ: Ως 4 μέρες κάθε φορά.');
  });
  it('is in the search', () => {
    expect(searchSettings('αιμοδοσίας').map((e) => e.label)).toContain(
      'Κανόνες αδειών στελεχών: μέρες, κάθε φορά ως, ως πότε',
    );
  });
});

describe('the window', () => {
  it('has only the fields the kind uses', () => {
    const out = render(CadreLeaveRuleDialog, { id: 'death', settings: none, onSave: () => {}, onClose: () => {} });
    expect(out).toContain('id="clr-most"');
    expect(out).not.toContain('id="clr-year"');
    expect(Object.keys(draftOf(none, 'amd').text)).toEqual(['most', 'until']);
  });
  it('stores only what differs from the law', () => {
    const d = draftOf(none, 'amd');
    const same = ruleOfDraft(d);
    expect(same.ok && ruleCmd(none, 'amd', same.rule).settings.cadreLeaveRules).toBeUndefined();
    const res = ruleOfDraft({ ...d, text: { most: '', until: '31/1' } });
    expect(res.ok && ruleCmd(none, 'amd', res.rule).settings.cadreLeaveRules).toEqual({
      amd: { most: null, until: '01-31' },
    });
    const off = ruleOfDraft({ ...d, on: { apart: false } });
    expect(off.ok && ruleCmd(none, 'amd', off.rule).settings.cadreLeaveRules).toEqual({ amd: { apart: false } });
  });
  it('«Όπως το ΦΕΚ» takes only that kind out', () => {
    const set = { cadreLeaveRules: { amd: { most: 6 }, death: { most: 6 } } };
    expect(ruleCmd(set, 'amd', null).settings.cadreLeaveRules).toEqual({ death: { most: 6 } });
    expect(ruleCmd(set, 'amd', CADRE_RULE_DEFAULTS.amd).settings.cadreLeaveRules).toEqual({ death: { most: 6 } });
  });
  it('refuses a wrong day or number', () => {
    const d = draftOf(none, 'amd');
    expect(ruleOfDraft({ ...d, text: { ...d.text, until: '31/02' } }).ok).toBe(false);
    expect(ruleOfDraft({ ...d, text: { ...d.text, most: '2,5' } }).ok).toBe(false);
  });
});

describe('the warnings and the tiles', () => {
  it('shows the notes in one box', () => {
    const notes = ['Πρώτη πρόταση.', 'Δεύτερη πρόταση.'];
    const out = render(StatusWarnings, { over: [], apalOver: null, notes });
    expect(out).toContain('⚠ Πρώτη πρόταση.');
    expect(out).toContain('⚠ Δεύτερη πρόταση.');
    expect(out.match(/role="alert"/g)?.length ?? 1).toBe(1);
  });
  it('the member card has a tile for a yearly ready leave he took', () => {
    const c = world.state.cadreList[0];
    const cadreAbs = [{ id: 'x', cid: c.id, kind: 'Φοιτητική άδεια', from: '2026-03-02', to: '2026-03-03' }];
    const state = { ...world.state, cadreAbs };
    const w = { ...world, state, store: { ...world.store, state } };
    const props = { c, year: 2026, setYear: () => {}, years: [2026], onApal: () => {} };
    const out = render(LeaveTab, props, w);
    expect(out).toContain('data-lv-ready="study"');
    expect(out).not.toContain('data-lv-ready="school"');
  });
});

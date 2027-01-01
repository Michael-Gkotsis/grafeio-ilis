// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Screens and tabs that are shown (renderer/shared/lib/shown.ts, «Ρυθμίσεις › Οθόνες και καρτέλες»), port of main #421.
// Main's cases with the ids of the rewrite screens: «Καταστάσεις» (records) holds Ιατρικά, Ποινές, Άδειες, Αιτήσεις;
// «Ημερήσια Διαταγή» (hd) is a screen; ΗΚΑΙ has no tabs. A list saved by main is read through fromMain.
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import React from 'react';
import { HIDE_V2, SCREEN_TABLE, firstShown, fromMain, hiddenNow, hideNext, isShown, lastTab, pickTab, shownTabs } from '../src/renderer/shared/lib/shown';
import { settingShown } from '../src/renderer/shared/lib/sectionRules';
import { TemplatesScreen } from '../src/renderer/pages/settings';
import { SetupTab } from '../src/renderer/pages/guard/ui/setup/SetupTab';
import { NavCtx, StoreCtx } from '../src/renderer/shared/model';
import { NAV_MAIN } from '../src/renderer/app/routes';
import { SideNav } from '../src/renderer/app/SideNav';
import { paletteActions } from '../src/renderer/app/paletteActions';
import { todayTasks } from '../src/renderer/pages/today/model/view';
import { fakeState } from './fixtures';

const NAV = [...NAV_MAIN];
// a list saved by the rewrite
const H = (...hide: string[]) => ({ hide: [HIDE_V2, ...hide] });

describe('shown: what shows', () => {
  it('with no hide every screen and tab shows', () => {
    for (const [v, , , tabs] of SCREEN_TABLE) { expect(isShown({}, v)).toBe(true); for (const [t] of tabs) expect(isShown({}, v, t)).toBe(true); }
    expect(firstShown({}, NAV)).toBe('home');
  });
  it('the always-shown ones never hide, even when listed', () => {
    // PR 2.37: only «Ρυθμίσεις» is always shown (test/pr237-close-all.test.ts covers the rest)
    const h = H('templates', '!x');
    expect(isShown(h, 'templates')).toBe(true);
    expect(hideNext({}, 'templates', true)).toEqual([]);
  });
  it('unknown ids are ignored', () => {
    const h = H('nope', 'guard.zzz', 'weapons.', 'x.y');
    expect(hiddenNow(h)).toEqual([]); expect(isShown(h, 'guard', 'posts')).toBe(true); expect(isShown(h, 'nope')).toBe(true);
    expect(hideNext(h, 'nope', true)).toEqual([]);
    expect(isShown({ hide: 'x' as unknown as string[] }, 'guard')).toBe(true);
  });
  it('hidden screen and tab', () => {
    const h = H('weapons', 'guard.who');
    expect(isShown(h, 'weapons')).toBe(false); expect(isShown(h, 'guard')).toBe(true); expect(isShown(h, 'guard', 'who')).toBe(false);
    expect(shownTabs(h, 'guard', [{ value: 'posts' }, { value: 'who' }, { value: 'xl' }]).map(t => t.value)).toEqual(['posts', 'xl']);
    expect(hiddenNow(h)).toEqual(['Υπηρεσίες › Ποιος κάνει τι', 'Οπλισμός']);
  });
  it('hidden tab: the first shown one opens', () => {
    expect(pickTab(H('guard.posts'), 'guard', 'posts')).toBe('check');
    expect(pickTab(H('records.med', 'records.pun'), 'records', 'pun')).toBe('leave');
    expect(pickTab(H('cadre.duty'), 'cadre', 'duty')).toBe('list');
    expect(pickTab({}, 'weapons', 'yliko')).toBe('yliko');
  });
  it('the last tab does not hide', () => {
    const h = H('weapons.weapons', 'weapons.moves', 'weapons.mitroo');
    expect(lastTab(h, 'weapons', 'yliko')).toBe(true); expect(lastTab({}, 'weapons', 'yliko')).toBe(false);
  });
  it('start screen: the first one that shows', () => {
    expect(firstShown(H('home'), NAV)).toBe('guard'); expect(firstShown(H('home', 'people', 'cadre', 'rooms', 'guard', 'outs', 'strength', 'hkai', 'records', 'reports', 'analyses', 'ends', 'hd', 'weapons', 'vehicles', 'notes', 'exchange'), NAV)).toBe('templates');
  });
  it('settings that follow a hidden part', () => {
    expect(settingShown({}, 'assets')).toBe(true);
    expect(settingShown(H('weapons', 'vehicles'), 'assets')).toBe(false);
    expect(settingShown(H('weapons.mitroo'), 'assets')).toBe(true);
    expect(settingShown(H('weapons.mitroo', 'weapons.yliko', 'vehicles'), 'assets')).toBe(false);
    expect(settingShown(H('cadre.duty'), 'cadreDuty')).toBe(false); expect(settingShown(H('cadre.duty'), 'unit')).toBe(true);
  });
  it('hideNext adds and removes with no doubles, with the marker', () => {
    const a = hideNext({}, 'guard.who', true); expect(a).toEqual([HIDE_V2, 'guard.who']);
    expect(hideNext({ hide: a }, 'guard.who', true)).toEqual([HIDE_V2, 'guard.who']);
    expect(hideNext({ hide: a }, 'guard.who', false)).toEqual([]);
  });
});

describe('shown: a list saved by main #421 (frozen contract: old data keeps working)', () => {
  it('main ids map to the rewrite screens', () => {
    // main: «Ιατρικά» screen, ΗΚΑΙ › Ποινές and ΗΚΑΙ › Ημερήσια Διαταγή tabs, Οπλισμός › Υλικό
    const old = { hide: ['records', 'hkai.pun', 'hkai.hd', 'weapons.yliko', 'guard.who'] };
    expect(isShown(old, 'records')).toBe(true); expect(isShown(old, 'records', 'med')).toBe(false); expect(isShown(old, 'records', 'pun')).toBe(false);
    expect(isShown(old, 'records', 'leave')).toBe(true); expect(isShown(old, 'hd')).toBe(false); expect(isShown(old, 'hkai')).toBe(true);
    expect(isShown(old, 'weapons', 'yliko')).toBe(false); expect(isShown(old, 'guard', 'who')).toBe(false);
    // the next change saves it again in rewrite ids
    expect(hideNext(old, 'notes', true)).toEqual([HIDE_V2, 'records.med', 'records.pun', 'hd', 'weapons.yliko', 'guard.who', 'notes']);
  });
  it('main «ΗΚΑΙ» hidden whole = ΗΚΑΙ, its old tabs and the ΗΔ; with «Ιατρικά» too the whole «Καταστάσεις» hides', () => {
    expect(fromMain(['hkai']).sort()).toEqual(['hd', 'hkai', 'records.leave', 'records.pun', 'records.req']);
    expect(fromMain(['hkai', 'records']).sort()).toEqual(['hd', 'hkai', 'records']);
    expect(isShown({ hide: ['hkai', 'records'] }, 'records')).toBe(false);
    expect(fromMain(['hkai.hkai'])).toEqual(['hkai']);
  });
});

const page = (hide: string[], tab = 'screens') => {
  const state = fakeState(3); state.settings = { ...state.settings, hide };
  const store = { state, audit: [], boot: { templates: [] }, today: '2026-11-27', tomorrow: '2026-11-28', run: async () => null, undo: async () => {}, undoMark: () => ({ label: '', fn() {} }), refresh: async () => {}, sync: async () => {} };
  const nav = { view: 'templates', params: { tab }, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  return renderToString(React.createElement(StoreCtx.Provider, { value: store as never }, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(TemplatesScreen))));
};
// PA.6b: the rows of the old hub of Ρυθμίσεις › Υπηρεσίες are the tab «Ρύθμιση» of Υπηρεσίες now
const setupPage = (hide: string[]) => {
  const state = fakeState(3); state.settings = { ...state.settings, hide };
  const store = { state, audit: [], boot: { templates: [] }, today: '2026-11-27', tomorrow: '2026-11-28', run: async () => null, undo: async () => {}, undoMark: () => ({ label: '', fn() {} }), refresh: async () => {}, sync: async () => {} };
  const nav = { view: 'guard', params: {}, go() {}, set() {}, declare() {}, note() {}, openPerson() {}, openCadre() {}, guard: (f: () => void) => f(), setDirty() {} };
  return renderToString(React.createElement(StoreCtx.Provider, { value: store as never }, React.createElement(NavCtx.Provider, { value: nav as never }, React.createElement(SetupTab, { onTab() {}, onFixed() {} }))));
};
const tabsOf = (out: string) => out.slice(out.indexOf('class="settings__tabs"'), out.indexOf('</div>', out.indexOf('class="settings__tabs"')));

describe('shown: the settings page', () => {
  it('the section «Λειτουργίες» shows, with «Όλα» pressed and nothing marked closed when everything shows', () => {
    const out = page([]);
    expect(out).toContain('Λειτουργίες'); expect(out).toMatch(/aria-pressed="true">Όλα</); expect(out).not.toContain('κλειστή');
  });
  it('with Οπλισμός and «Υπηρεσίες στελεχών» closed: marked «κλειστή», their settings sections hide', () => {
    const out = page([HIDE_V2, 'weapons', 'cadre.duty']);
    expect(out).toContain('κλειστή'); expect(out).not.toMatch(/aria-pressed="true">Όλα</);
    expect(settingShown({ hide: [HIDE_V2, 'weapons', 'vehicles'] }, 'assets')).toBe(false);
    expect(tabsOf(out)).toContain('Λειτουργίες');
    // the section of a hidden part does not open: the overview of «Ρυθμίσεις» opens instead, and the group lists it no more
    // (UX v2 step 4: the hub of «Υπηρεσίες» (PA.6b: the tab «Ρύθμιση» of Υπηρεσίες) lists the part as a row; hidden, the row goes and the page does not open)
    expect(setupPage([])).toContain('Υπηρεσίες στελεχών');
    expect(setupPage([HIDE_V2, 'cadre.duty'])).not.toContain('Υπηρεσίες στελεχών');   // the row and the link under the rows
    expect(page([HIDE_V2, 'cadre.duty'], 'cadreDuty')).not.toContain('class="back-line"');
  });
});

describe('shown: menus, Ctrl+K and «Σήμερα» leave out what is hidden', () => {
  const badges = { guard: 2, requests: 1, notes: 0 };
  const menu = (hide: string[]) => ({ view: 'people' as const, badges, go() {}, shown: (v: string) => isShown({ hide }, v) });
  it('the side menu drops hidden screens, and a group with none left drops its heading', () => {
    const all = renderToString(React.createElement(SideNav, { menu: menu([]), rail: false, toggleRail() {} }));
    expect(all).toContain('ΗΜΕΡΑ'); expect(all).toContain('Οπλισμός');
    const out = renderToString(React.createElement(SideNav, { menu: menu([HIDE_V2, 'home', 'guard', 'outs', 'strength', 'hkai', 'weapons']), rail: false, toggleRail() {} }));
    expect(out).not.toContain('ΗΜΕΡΑ'); expect(out).not.toContain('Οπλισμός'); expect(out).toContain('Στρατιώτες'); expect(out).toContain('Ρυθμίσεις');
    // a menu without the filter (older callers) shows everything
    expect(renderToString(React.createElement(SideNav, { menu: { view: 'people', badges, go() {} }, rail: false, toggleRail() {} }))).toContain('Οπλισμός');
  });
  it('Ctrl+K: commands of a hidden screen, tab or settings section leave; «Λειτουργίες» is there', () => {
    const titles = (hide: string[]) => {
      const state = fakeState(3); state.settings = { ...state.settings, hide };
      return paletteActions({ nav: { go() {}, declare() {}, note() {} } as never, state, today: '2026-11-27', tomorrow: '2026-11-28', usb() {} }).map((a) => a.t);
    };
    const all = titles([]);
    for (const t of ['Λειτουργίες', 'Οπλισμός', 'Οπλισμός › Κινήσεις', 'Υπηρεσίες › Ποιος κάνει τι', 'Καταστάσεις › Αιτήσεις', 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού', 'Στελέχη › Υπηρεσίες στελεχών (πρόγραμμα μήνα)', 'Ρυθμίσεις › Υπηρεσίες στελεχών']) expect(all).toContain(t);
    const some = titles([HIDE_V2, 'weapons', 'vehicles', 'guard.who', 'records.req', 'cadre.duty']);
    for (const t of ['Οπλισμός', 'Οπλισμός › Κινήσεις', 'Έξοδος όπλων…', 'Υπηρεσίες › Ποιος κάνει τι', 'Καταστάσεις › Αιτήσεις', 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού', 'Στελέχη › Υπηρεσίες στελεχών (πρόγραμμα μήνα)', 'Ρυθμίσεις › Υπηρεσίες στελεχών']) expect(some).not.toContain(t);
    for (const t of ['Υπηρεσίες › Εξαιρέσεις', 'Κανόνες υπηρεσιών', 'Καταστάσεις › Άδειες', 'Στελέχη', 'Λειτουργίες']) expect(some).toContain(t);
  });
  it('«Σήμερα»: tasks whose screen or tab is hidden leave; maintenance opens «Υλικό» when the Μητρώο is hidden', () => {
    const calls: unknown[] = [];
    const nav = { go: (v: string, p?: unknown) => calls.push([v, p]) } as never;
    const mk = (id: string, vehicle: boolean) => ({ row: { a: { id, type: 'Χ', no: id }, cat: { kind: vehicle ? 'vehicle' : 'material' } }, overdue: false }) as never;
    const keys = (hide: string[]) => {
      const state = fakeState(3); state.settings = { ...state.settings, hide };
      const boot = { lastUsb: '2026-11-26' } as never;
      return todayTasks({ state, pm: new Map(), today: '2026-11-27', tomorrow: '2026-11-28', empty: 2, due: false, boot, nav, usb() {}, maint: [mk('v', true), mk('m', false)], cgaps: [{ id: 's1', name: 'ΑΥΔΜ' }] as never });
    };
    expect(keys([]).map((t) => t.key)).toEqual(['empty', 'maintV', 'maintA', 'cduty']);
    expect(keys([HIDE_V2, 'guard', 'vehicles', 'cadre.duty']).map((t) => t.key)).toEqual(['maintA']);
    expect(keys([HIDE_V2, 'weapons.mitroo', 'weapons.yliko']).map((t) => t.key)).toEqual(['empty', 'maintV', 'cduty']);
    keys([HIDE_V2, 'weapons.mitroo']).find((t) => t.key === 'maintA')!.fn();
    expect(calls).toEqual([['weapons', { wtab: 'yliko' }]]);
  });
});

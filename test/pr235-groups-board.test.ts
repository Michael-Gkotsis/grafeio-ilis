// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.35 on the screen: the part «Ομάδες» of Στελέχη › Υπηρεσίες (columns, the menu «Βάλ' τον στην ομάδα…», «×», the drop),
// the words of the board, the one line in Ρυθμίσεις and the parts of the tab. Only made-up names.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import type { StoreValue } from '../src/renderer/shared/model';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import { GroupsBoard, boardOf, groupLimitText, multiText } from '../src/renderer/features/cadre-duty-set';
import { dutyCfgOf } from '../src/shared/cadreDuty';
import { dutyPartOf } from '../src/renderer/pages/cadre/ui/CadreAltView';
import { CadreDutyMoved } from '../src/renderer/pages/settings/ui/sections/CadreDutyMoved';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = '2026-12-01';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'b' + ++n }).state;
const CFG: Partial<CadreDutyCfg> = {
  groups: [
    { id: 'g1', name: 'ΑΥΔΜ', services: [{ id: 's1', name: 'ΑΥΔΜ', short: 'ΑΥ', perDay: 1, h24: true, hkCol: '', limit: 6 }] },
    { id: 'g2', name: 'ΕΕΑΣ', services: [{ id: 's2', name: 'ΕΕΑΣ', short: 'ΕΕ', perDay: 1, h24: true, hkCol: '' }] },
  ],
};
function world(): AppState {
  let s = run(fakeState(20), { t: 'setSettings', settings: { cadreDuty: CFG }, text: 'δοκιμή' });
  for (let i = 0; i < 3; i++) s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΕΠΩΝΥΜΟ' + i, first: 'ΟΝΟΜΑ' + i } });
  const [a, b] = s.cadreList.map((x) => x.id);
  s = run(s, { t: 'setCadreMember', gid: 'g1', cid: a, on: true });
  s = run(s, { t: 'setCadreMember', gid: 'g2', cid: a, on: true });
  return run(s, { t: 'setCadreMember', gid: 'g2', cid: b, on: true });
}

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

async function mount(el: React.ReactElement, cmds: Command[], state: AppState) {
  let id = 0;
  const store = {
    state, today: TODAY, tomorrow: '2026-12-02', refresh: async () => {}, boot: { templates: [] },
    run: async (c: Command) => { cmds.push(c); return apply(state, c, { today: TODAY, newId: () => 'n' + ++id }).state; },
    undoMark: () => ({ label: 'Αναίρεση', fn: () => {} }),
  } as unknown as StoreValue;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, el))); });
}
const col = (name: string) => document.querySelector<HTMLElement>('section[aria-label="' + name + '"]')!;

describe('the words of the board', () => {
  it('has «Όλα τα στελέχη» and one column per group, a member in two groups is named', () => {
    const s = world();
    const b = boardOf(s);
    expect(b.all).toHaveLength(3);
    expect(b.groups.map((g) => [g.name, g.members.length])).toEqual([['ΑΥΔΜ', 1], ['ΕΕΑΣ', 2]]);
    expect(b.all.find((m) => m.groups === 2)).toBeTruthy();
    expect(multiText(2)).toBe('σε 2 ομάδες');
    expect(multiText(1)).toBe('');
  });
  it('says «όριο 6/μήνα» for a service with its own limit, else the limit of the group', () => {
    const cfg = dutyCfgOf(world().settings);
    expect(groupLimitText(cfg, cfg.groups[0])).toBe('όριο 6/μήνα');
    expect(groupLimitText(cfg, cfg.groups[1])).toBe('όριο 3+1 αξ. · 4+1 υπαξ.');
  });
  it('the tab has three parts and an unknown one is the month', () => {
    expect(['groups', 'limits', 'month', undefined, 'zz'].map(dutyPartOf)).toEqual(['groups', 'limits', 'month', 'month', 'month']);
  });
});

describe('the screen «Ομάδες»', () => {
  it('shows the columns, the badge «σε 2 ομάδες» and the hint of an empty group', async () => {
    await mount(React.createElement(GroupsBoard), [], world());
    expect(col('Όλα τα στελέχη').querySelectorAll('li')).toHaveLength(3);
    expect(col('Ομάδα ΑΥΔΜ').textContent).toContain('όριο 6/μήνα');
    expect(col('Ομάδα ΕΕΑΣ').textContent).toContain('σε 2 ομάδες');
  });
  it('«×» takes one member out of ONE group with one command', async () => {
    const cmds: Command[] = [];
    const s = world();
    await mount(React.createElement(GroupsBoard), cmds, s);
    const a = s.cadreList[0].id;
    await act(async () => { col('Ομάδα ΑΥΔΜ').querySelector<HTMLButtonElement>('button[aria-label^="Βγάλ"]')!.click(); });
    expect(cmds).toEqual([{ t: 'setCadreMember', gid: 'g1', cid: a, on: false }]);
  });
  it('without a mouse: the menu «Βάλ\' τον στην ομάδα…» of a member lists the groups he is not in', async () => {
    const cmds: Command[] = [];
    const s = world();
    await mount(React.createElement(GroupsBoard), cmds, s);
    const rows = [...col('Όλα τα στελέχη').querySelectorAll('li')];
    const c = s.cadreList[2].id; // in no group
    const btn = rows[2].querySelector<HTMLButtonElement>('button')!;
    expect(btn.textContent).toContain('Βάλ');
    await act(async () => { btn.click(); });
    const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    expect(items.map((x) => x.textContent)).toEqual(['ΑΥΔΜ', 'ΕΕΑΣ']);
    await act(async () => { items[1].click(); });
    expect(cmds).toEqual([{ t: 'setCadreMember', gid: 'g2', cid: c, on: true }]);
  });
  it('the drop of a member on a group column sends the same command; a member already there sends nothing', async () => {
    const cmds: Command[] = [];
    const s = world();
    await mount(React.createElement(GroupsBoard), cmds, s);
    const drop = (cid: string, gname: string) => act(async () => {
      const ev = new Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'dataTransfer', { value: { getData: () => cid } });
      col('Ομάδα ' + gname).dispatchEvent(ev);
    });
    await drop(s.cadreList[2].id, 'ΑΥΔΜ');
    await drop(s.cadreList[0].id, 'ΑΥΔΜ');
    expect(cmds).toEqual([{ t: 'setCadreMember', gid: 'g1', cid: s.cadreList[2].id, on: true }]);
  });
  it('«+ Νέα ομάδα» saves the settings with a new group in ONE command', async () => {
    const cmds: Command[] = [];
    await mount(React.createElement(GroupsBoard), cmds, world());
    await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === '+ Νέα ομάδα')!.click(); });
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Όνομα νέας ομάδας"]')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'ΠΥΛΗ'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === 'Φτιάξε την')!.click(); });
    expect(cmds).toHaveLength(1);
    const c = cmds[0];
    if (c.t !== 'setSettings') throw new Error('not setSettings');
    expect(c.settings.cadreDuty?.groups?.map((g) => g.name)).toEqual(['ΑΥΔΜ', 'ΕΕΑΣ', 'ΠΥΛΗ']);
  });
});

describe('Ρυθμίσεις keeps one line', () => {
  it('says where the cadre duties are now, with a link', async () => {
    await mount(React.createElement(CadreDutyMoved), [], world());
    const t = document.body.textContent!;
    expect(t).toContain('Οι υπηρεσίες στελεχών είναι στη σελίδα Στελέχη › Υπηρεσίες.');
    expect(document.querySelector('.golink')).toBeTruthy();
  });
});

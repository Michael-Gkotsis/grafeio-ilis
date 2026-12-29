// @vitest-environment jsdom
// PR 2.37 (Michael 8/12): every screen and tab can hide, also Στρατιώτες, Στελέχη, Οδηγός, Ιστορικό, Διάγνωση; only
// «Ρυθμίσεις» stays. A hidden screen asks through `onHidden`; the person and cadre cards still open.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAV_MAIN } from '../src/renderer/app/routes';
import { scopeHide } from '../src/renderer/app/scopeModel';
import { useNavValue } from '../src/renderer/app/useNavValue';
import { useOverlays } from '../src/renderer/app/useOverlays';
import { useRouter } from '../src/renderer/app/useRouter';
import { HIDE_V2, SCREEN_TABLE, firstShown, hideNext, isShown, pickTab } from '../src/renderer/shared/lib/shown';
import { fakeState } from './fixtures';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const H = (...hide: string[]) => ({ hide: [HIDE_V2, ...hide] });

describe('every screen and tab has its switch', () => {
  it('only Ρυθμίσεις is locked, and no tab is', () => {
    expect(SCREEN_TABLE.filter((s) => s[2]).map((s) => s[0])).toEqual(['templates']);
    expect(SCREEN_TABLE.flatMap((s) => s[3]).filter((t) => t[2])).toEqual([]);
  });
  it('hides and shows Στρατιώτες, Στελέχη, their lists, Οδηγός, Ιστορικό, Διάγνωση', () => {
    for (const id of ['people', 'cadre', 'guide', 'history', 'diag', 'people.imer', 'cadre.list']) {
      const hide = hideNext({}, id, true);
      expect(hide).toEqual([HIDE_V2, id]);
      const [v, t] = id.split('.');
      expect(isShown({ hide }, v, t)).toBe(false);
      expect(hideNext({ hide }, id, false)).toEqual([]);
    }
    expect(hideNext({}, 'templates', true)).toEqual([]);
    expect(isShown(H('templates'), 'templates')).toBe(true);
  });
  it('hiding the last shown tab hides the screen instead', () => {
    const a = hideNext(H('people.imer'), 'people.cal', true);
    expect(a).toEqual([HIDE_V2, 'people.imer', 'people.cal']);
    const b = hideNext({ hide: a }, 'people.list', true);
    expect(b).toEqual([HIDE_V2, 'people']);
    expect(hideNext({ hide: b }, 'people', false)).toEqual([]);
    expect(pickTab({ hide: a }, 'people', 'imer')).toBe('list');
  });
  it('a list saved before this version reads the same', () => {
    const old = { hide: [HIDE_V2, 'weapons', 'guard.who'] };
    expect(isShown(old, 'people')).toBe(true);
    expect(isShown(old, 'weapons')).toBe(false);
    expect(hideNext(old, 'people', true)).toEqual([HIDE_V2, 'weapons', 'guard.who', 'people']);
  });
  it('start screen: the first shown one, Ρυθμίσεις at the end', () => {
    expect(firstShown(H('home'), NAV_MAIN)).toBe('guard');
    expect(firstShown(H('home', 'guard', 'outs', 'strength', 'hkai'), NAV_MAIN)).toBe('people');
    expect(firstShown(H(...NAV_MAIN), NAV_MAIN)).toBe('templates');
  });
  it('the child office still shows its screens, whatever the own list says', () => {
    const st = { hide: scopeHide() };
    expect(isShown(st, 'people')).toBe(true);
    expect(isShown(st, 'cadre', 'list')).toBe(true);
    // «Υπηρεσίες» is a read only screen of every office since step 5 of the totals (Michael 29/12)
    expect(isShown(st, 'guard')).toBe(true);
    // the pages of the own office stay in the menu under every office (Michael 29/12)
    expect(isShown(st, 'guide')).toBe(true);
  });
});

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

type Probe = { nav: ReturnType<typeof useNavValue>; ov: ReturnType<typeof useOverlays> };
function mount(hide: string[], onHidden: (v: string) => void) {
  const out: { cur?: Probe; first?: string } = {};
  const state = fakeState(3);
  const settings = { ...state.settings, hide };
  function Harness() {
    const ov = useOverlays();
    const router = useRouter({ guard: ov.guard, closeAll: () => {}, today: '2026-11-27', settings, onHidden });
    const nav = useNavValue(router, ov, state);
    out.cur = { nav, ov };
    out.first = router.route.view;
    return null;
  }
  const host = document.createElement('div');
  root = createRoot(host);
  act(() => root!.render(React.createElement(Harness)));
  return out;
}

describe('hidden screens and the cards', () => {
  it('the soldier card opens with Στρατιώτες hidden, with no message and no move', () => {
    const state = fakeState(3);
    const pid = state.people[0].id;
    const onHidden = vi.fn();
    const m = mount([HIDE_V2, 'people'], onHidden);
    expect(m.first).toBe('home');
    act(() => m.cur!.nav.openPerson(pid));
    expect(m.cur!.ov.personId).toBe(pid);
    expect(onHidden).not.toHaveBeenCalled();
    expect(m.cur!.nav.view).toBe('home');
  });
  it('a link to a hidden screen asks, and Ctrl+K / Alt+number use the same go()', () => {
    const onHidden = vi.fn();
    const m = mount([HIDE_V2, 'people', 'cadre', 'guide'], onHidden);
    act(() => m.cur!.nav.go('people'));
    act(() => m.cur!.nav.go('cadre'));
    act(() => m.cur!.nav.go('guide'));
    expect(onHidden.mock.calls.map((c) => c[0])).toEqual(['people', 'cadre', 'guide']);
    expect(m.cur!.nav.view).toBe('home');
  });
  it('the app starts on a shown screen when «Σήμερα» and Στρατιώτες are both hidden', () => {
    const m = mount([HIDE_V2, 'home', 'people', 'guard', 'outs', 'strength', 'hkai'], vi.fn());
    expect(m.first).toBe('cadre');
  });
});

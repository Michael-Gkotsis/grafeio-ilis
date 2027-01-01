// @vitest-environment jsdom
// Inner walls and areas on the screen: the drawing order, Tab, the cut of a door, and the drag of a wall and its ends.
//
// Covering for: src/renderer/shared/ui/plan/ (inner walls, areas).
import { afterEach, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Plan, PlanItem } from '../src/core/plan/types';
import { PlanEditor, PlanView, usePlanDraft, type PlanDraft } from '../src/renderer/shared/ui/plan';
import { defs, door, make, room, spot, wall } from './support/plan-walls';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

const look = { bed: 'own', door: 'door', win: 'win', part: 'box', cage: 'area' } as const;
const cage: PlanItem = { id: 'z', k: 'cage', x: 100, y: 100, w: 400, h: 300, label: 'Κλωβός' };
const start: Plan = room(wall('a', 100, 390, 400), door('d', 250, 390), cage);
let root: Root | null = null;
let host: HTMLElement;
let draft: PlanDraft<PlanItem>;

function Page() {
  draft = usePlanDraft(start);
  const [selected, setSelected] = useState<string | null>(null);
  const props = { pieces: defs, look, make, selected, onSelect: setSelected };
  return React.createElement(PlanEditor, { ...props, plan: draft.plan, onChange: draft.set, onUndo: draft.undo });
}
function open() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page)));
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const pieces = () => [...host.querySelectorAll<SVGGElement>('.planed__canvas [data-plan-item]')];
const piece = (id: string) => pieces().find((p) => p.getAttribute('data-plan-item') === id)!;
// jsdom has no layout: a client px is a drawing px, and the scale is the start one (0.6).
const pointer = (type: string, x: number, y: number, on: EventTarget) =>
  act(() => {
    const e = new MouseEvent(type, { bubbles: true, clientX: x * 0.6, clientY: y * 0.6, button: 0 });
    Object.defineProperty(e, 'pointerId', { value: 1 });
    on.dispatchEvent(e);
  });
function drag(on: Element, from: [number, number], to: [number, number]) {
  pointer('pointerdown', ...from, on);
  pointer('pointermove', ...to, window);
  pointer('pointerup', ...to, window);
}

describe('drawing', () => {
  it('areas lie under all and take Tab first; the inner wall is a wall whatever the map says', () => {
    open();
    expect(pieces().map((p) => p.getAttribute('data-plan-item'))).toEqual(['z', 'a', 'd']);
    expect(pieces().map((p) => p.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    expect(piece('a').querySelector('.fplan__part')).toBeTruthy();
    expect(piece('z').querySelector('.fplan__name')!.textContent).toBe('Κλωβός');
    expect(piece('d').getAttribute('aria-label')).toContain('εσωτερικός τοίχος');
    act(() => piece('z').focus());
    act(() => {
      piece('z').dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(piece('a'));
  });
  it('a door of an inner wall cuts that wall, a door of an outer wall the outer one', () => {
    const gap = (plan: Plan) =>
      renderToStaticMarkup(React.createElement(PlanView, { plan, look, scale: 1 })).match(
        /class="fplan__gap" x="0" y="-0.5" width="100" height="(\d+)"|class="fplan__gap" x="0" y="9.5" width="100" height="(\d+)"/,
      )![0];
    expect(gap(room(wall('a', 100, 390, 400), door('d', 250, 390)))).toContain('height="11"');
    expect(gap(room(door('o', 0, 600, 180)))).toContain('height="7"');
  });
});

describe('drag', () => {
  it('a wall takes its door; an area takes the wall and the door as one undo step', () => {
    open();
    drag(piece('a'), [150, 395], [150, 495]);
    expect([spot(draft.plan, 'a'), spot(draft.plan, 'd')]).toEqual([
      [100, 490, 400, 10, 0],
      [250, 490, 100, 10, 0],
    ]);
    act(() => draft.undo());
    drag(piece('z'), [200, 200], [300, 200]);
    expect([spot(draft.plan, 'z'), spot(draft.plan, 'a'), spot(draft.plan, 'd')]).toEqual([
      [200, 100, 400, 300, 0],
      [200, 390, 400, 10, 0],
      [350, 390, 100, 10, 0],
    ]);
    act(() => draft.undo());
    expect(draft.dirty).toBe(false);
  });
  it('a selected wall has two ends; an end stretches the wall and leaves the door', () => {
    open();
    act(() => piece('a').focus());
    const end = () => host.querySelector('[data-plan-end="end"]')!;
    drag(end(), [500, 395], [650, 420]);
    expect(spot(draft.plan, 'a')).toEqual([100, 390, 550, 10, 0]);
    expect(spot(draft.plan, 'd')).toEqual([250, 390, 100, 10, 0]);
    // back past the door: refused
    drag(end(), [650, 395], [300, 395]);
    expect(spot(draft.plan, 'a')).toEqual([100, 390, 550, 10, 0]);
    expect(host.querySelector('.planed__side')!.textContent).not.toContain('Πλάτος');
  });
});

// @vitest-environment jsdom
// The drawing tool on the screen: put, select, move with keys, turn, copy, row, delete, undo, drag.
//
// Covering for: src/renderer/shared/ui/plan/.
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Plan, PlanItem, PieceDef } from '../src/core/plan/types';
import { PlanEditor, PlanView, usePlanDraft, type PlanDraft } from '../src/renderer/shared/ui/plan';

// jsdom has no `CSS`
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

const defs: PieceDef[] = [
  { k: 'bed', name: 'Κρεβάτι', w: 200, h: 90 },
  { k: 'tbl', name: 'Τραπέζι', w: 90, h: 50 },
  { k: 'door', name: 'Πόρτα', w: 100, h: 10, wall: true },
];
const look = { bed: 'own', door: 'door' } as const;
const bed: PlanItem = { id: 'a', k: 'bed', x: 0, y: 0, w: 200, h: 90, no: '1' };
const start: Plan = { id: 'r', name: 'Θάλαμος 1', w: 600, h: 400, items: [bed] };
const appKeys = vi.fn();
let root: Root | null = null;
let host: HTMLElement;
let draft: PlanDraft<PlanItem>;
let seq = 0;

function Page() {
  draft = usePlanDraft(start);
  const [selected, setSelected] = useState<string | null>(null);
  return React.createElement(PlanEditor, {
    plan: draft.plan,
    onChange: draft.set,
    onUndo: draft.undo,
    pieces: defs,
    look,
    make: (i: PlanItem) => ({ ...i, id: 'n' + ++seq }),
    selected,
    onSelect: setSelected,
    panel: (i: PlanItem) => React.createElement('p', null, 'της σελίδας ' + i.id),
    empty: React.createElement('p', null, 'Τίποτα'),
  });
}

function open() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(React.createElement(Page)));
  document.addEventListener('keydown', appKeys);
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  document.removeEventListener('keydown', appKeys);
  appKeys.mockClear();
});

const pieces = () => [...host.querySelectorAll<SVGGElement>('.planed__canvas [data-plan-item]')];
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;
const press = (name: string) => act(() => button(name).click());
const focused = () => document.activeElement!;
function key(k: string, extra: KeyboardEventInit = {}, on: Element = focused()) {
  act(() => {
    on.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true, ...extra }));
  });
}
const at = () => draft.plan.items.map((i) => [i.k, i.x, i.y]);
const focusPiece = (n: number) => act(() => pieces()[n].focus());

describe('put and select', () => {
  it('a press on the list puts the piece at the first free place and selects it', () => {
    open();
    expect(host.textContent).toContain('Τίποτα');
    press('Κρεβάτι');
    press('Τραπέζι');
    press('Πόρτα');
    expect(at()).toEqual([
      ['bed', 0, 0],
      ['bed', 200, 0],
      ['tbl', 400, 0],
      ['door', 0, 390],
    ]);
    expect(draft.plan.items[2].label).toBe('Τραπέζι');
    expect(focused().getAttribute('aria-label')).toBe('Πόρτα, κάτω τοίχος, 0,00 μ από αριστερά');
    expect(host.textContent).toContain('της σελίδας ' + draft.plan.items[3].id);
  });
  it('a piece has its name and place; Tab goes to the next; Esc deselects and stays in the editor', () => {
    open();
    press('Τραπέζι');
    focusPiece(0);
    expect(focused().getAttribute('aria-label')).toBe('Κρεβάτι 1, 0,00 μ από αριστερά, 0,00 μ από πάνω');
    expect(pieces().map((p) => p.getAttribute('tabindex'))).toEqual(['0', '-1']);
    key('Tab');
    expect(focused()).toBe(pieces()[1]);
    expect(host.querySelector('.planed__title')!.textContent).toBe('Τραπέζι');
    key('Escape');
    expect(host.textContent).toContain('Τίποτα');
    expect(appKeys.mock.calls.filter(([e]) => e.key === 'Escape')).toHaveLength(0);
    key('Escape');
    expect(appKeys.mock.calls.filter(([e]) => e.key === 'Escape')).toHaveLength(1);
  });
});

describe('keys', () => {
  it('arrows move by 10 cm, with Shift by 1 cm; another piece is not covered', () => {
    open();
    focusPiece(0);
    key('ArrowRight');
    key('ArrowDown', { shiftKey: true });
    expect(at()).toEqual([['bed', 10, 1]]);
    press('Κρεβάτι'); // goes to (210, 0)
    focusPiece(0);
    key('ArrowRight');
    expect(at()[0]).toEqual(['bed', 10, 1]);
    expect(host.querySelector('.planed__note')!.textContent).toBe('Πέφτει πάνω σε άλλο.');
  });
  it('R turns, Ctrl+D copies, Delete removes and the focus stays on a piece', () => {
    open();
    focusPiece(0);
    key('KeyR', { key: 'ρ' });
    expect(draft.plan.items[0]).toMatchObject({ w: 90, h: 200, r: 90 });
    key('KeyD', { key: 'δ', ctrlKey: true });
    expect(draft.plan.items).toHaveLength(2);
    expect(focused()).toBe(pieces()[1]);
    key('Delete');
    expect(draft.plan.items).toHaveLength(1);
    expect(focused()).toBe(pieces()[0]);
    key('Delete');
    expect(draft.plan.items).toHaveLength(0);
    expect((focused() as HTMLElement).className).toBe('planed');
  });
  it('Ctrl+Z undoes the drawing and never reaches the app, also with the focus outside the editor', () => {
    open();
    focusPiece(0);
    key('ArrowRight');
    expect(draft.dirty).toBe(true);
    key('KeyZ', { key: 'ζ', ctrlKey: true });
    expect(at()).toEqual([['bed', 0, 0]]);
    expect(draft.dirty).toBe(false);
    key('KeyZ', { key: 'z', ctrlKey: true }, document.body);
    expect(appKeys.mock.calls.filter(([e]) => e.code === 'KeyZ')).toHaveLength(0);
    // in a text field the key stays with the field
    key('KeyZ', { key: 'z', ctrlKey: true }, host.querySelector('input')!);
    expect(appKeys.mock.calls.filter(([e]) => e.code === 'KeyZ')).toHaveLength(1);
  });
});

describe('buttons and fields', () => {
  it('turn, copy, row and delete', () => {
    open();
    focusPiece(0);
    press('Στρίψε 90°');
    press('Στρίψε 90°');
    press('Αντίγραφο');
    press('Σβήσε');
    expect(draft.plan.items).toHaveLength(1);
    press('Σειρά από…');
    press('Βάλε');
    expect(draft.plan.items.length).toBeGreaterThan(1);
    const ys = draft.plan.items.map((i) => i.y);
    expect(ys[1] - ys[0]).toBe(draft.plan.items[0].h + 30);
  });
  it('the room size is typed in metres; a size that does not fit goes back', () => {
    open();
    const width = host.querySelector<HTMLInputElement>('input[aria-label="Πλάτος"]')!;
    const type = (v: string) => {
      width.value = v;
      key('Enter', {}, width);
    };
    expect(width.value).toBe('6,00 μ');
    type('1,5');
    expect(width.value).toBe('6,00 μ');
    expect(host.querySelector('.planed__note')!.textContent).toContain('Κάτι θα έμενε έξω');
    type('7,25');
    expect(draft.plan.w).toBe(725);
  });
});

describe('drag', () => {
  // jsdom has no layout: with no `getScreenCTM` a client px is a drawing px, and the scale is the start one (0.6).
  const pointer = (type: string, x: number, y: number, on: EventTarget) =>
    act(() => {
      const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
      Object.defineProperty(e, 'pointerId', { value: 1 });
      on.dispatchEvent(e);
    });
  it('a drag is one step; a drop on another piece puts it back', () => {
    open();
    pointer('pointerdown', 30, 30, pieces()[0]);
    pointer('pointermove', 180, 150, window);
    expect(host.querySelector('.fplan__frame')).toBeTruthy();
    expect(draft.plan.items[0].x).toBe(0);
    pointer('pointermove', 190, 150, window);
    pointer('pointerup', 190, 150, window);
    expect(at()).toEqual([['bed', 270, 200]]);
    act(() => draft.undo());
    expect(at()).toEqual([['bed', 0, 0]]);
    expect(draft.canUndo).toBe(false);

    press('Κρεβάτι');
    pointer('pointerdown', 150, 30, pieces()[1]);
    pointer('pointermove', 40, 30, window);
    expect(host.querySelector('.fplan__marks.is-bad')).toBeTruthy();
    pointer('pointerup', 40, 30, window);
    expect(at()[1]).toEqual(['bed', 200, 0]);
  });
  it('a piece from the list is dropped where the pointer is, and the click after it puts no second one', () => {
    open();
    pointer('pointerdown', 0, 500, button('Τραπέζι'));
    pointer('pointermove', 207, 147, window);
    pointer('pointerup', 207, 147, window);
    act(() => button('Τραπέζι').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
    expect(at()).toEqual([
      ['bed', 0, 0],
      ['tbl', 300, 220],
    ]);
  });
});

describe('PlanView', () => {
  it('renders without a DOM, with the walls, the door and the name of a plain piece', () => {
    const plan: Plan = {
      ...start,
      items: [
        bed,
        { id: 't', k: 'x', x: 300, y: 0, w: 90, h: 50, label: 'Τραπέζι' },
        { id: 'd', k: 'door', x: 0, y: 390, w: 100, h: 10, r: 180 },
      ],
    };
    const html = renderToStaticMarkup(
      React.createElement(PlanView, { plan, look, scale: 1, grid: true, rulers: true, renderItem: (i) => i.no }),
    );
    expect(html).toContain('aria-label="Θάλαμος 1"');
    expect(html).toContain('fplan__wall');
    expect(html).toContain('fplan__leaf');
    expect(html).toContain('>Τραπέζι</text>');
    expect(html).not.toContain('tabindex');
  });
  it('with «pressable» only those pieces are buttons for Tab', () => {
    const plan: Plan = { ...start, items: [bed, { id: 't', k: 'x', x: 300, y: 0, w: 90, h: 50 }] };
    const html = renderToStaticMarkup(
      React.createElement(PlanView, { plan, onItem: () => {}, pressable: (i) => i.id === 'a' }),
    );
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
  });
});

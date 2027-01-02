// @vitest-environment jsdom
// The drawing tool as a sketch: loose pieces and lines, with no sizes; and no change for the θάλαμοι and the weapons room.
//
// Covering for: src/renderer/shared/ui/plan/ (PlanView, PlanEditor, Handles, handles, lineActions, SketchSide).
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { WEAPON_PIECES } from '../src/core/armory/pieces';
import { starterPlan } from '../src/core/armory/starter';
import { withPoints } from '../src/core/plan/lines';
import type { PieceDef, Plan, PlanItem } from '../src/core/plan/types';
import { layoutItems } from '../src/core/rooms/layouts';
import { ROOM_PIECES } from '../src/core/rooms/pieces';
import { PlanEditor, type PlanLook, PlanView, usePlanDraft, type PlanDraft } from '../src/renderer/shared/ui/plan';

// jsdom has no `CSS`
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CSS: { escape: (s: string) => s } });

const defs: PieceDef[] = [
  { k: 'fence', name: 'Περίφραξη', w: 200, h: 0, loose: true, line: true, layer: 2 },
  { k: 'path', name: 'Διαδρομή', w: 200, h: 0, loose: true, line: true, open: true, layer: 3 },
  { k: 'house', name: 'Κτίριο', w: 100, h: 60, loose: true, layer: 1 },
  { k: 'ground', name: 'Χώρος', w: 300, h: 200, loose: true },
];
const look: Record<string, PlanLook> = { fence: 'own', path: 'own', house: 'own', ground: 'own' };

const fence: PlanItem = withPoints({ id: 'f', k: 'fence', x: 0, y: 0, w: 0, h: 0 }, [
  [100, 100],
  [500, 100],
  [500, 300],
]);
const house: PlanItem = { id: 'h', k: 'house', x: 200, y: 200, w: 100, h: 60 };
const start: Plan = { id: 'c', name: 'Σχέδιο', w: 1000, h: 600, items: [fence, house] };

let root: Root | null = null;
let host: HTMLElement;
let draft: PlanDraft<PlanItem>;
let seq = 0;

const make = (i: PlanItem): PlanItem => {
  const next = { ...i, id: 'n' + ++seq };
  const def = defs.find((d) => d.k === i.k);
  // a new line from the list: two points
  return def?.line && !i.pts
    ? withPoints(next, [
        [i.x, i.y],
        [i.x + def.w, i.y],
      ])
    : next;
};

function Page() {
  draft = usePlanDraft(start);
  const [selected, setSelected] = useState<string | null>(null);
  return React.createElement(PlanEditor, {
    plan: draft.plan,
    onChange: draft.set,
    onUndo: draft.undo,
    pieces: defs,
    look,
    sketch: true,
    make,
    selected,
    onSelect: setSelected,
    empty: React.createElement('p', null, 'Τίποτα'),
  });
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

// jsdom has no layout: a client px is a drawing px, and the scale is the start one (0.6 px for a cm).
const S = 0.6;
const pointer = (type: string, x: number, y: number, on: EventTarget) =>
  act(() => {
    const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
    Object.defineProperty(e, 'pointerId', { value: 1 });
    on.dispatchEvent(e);
  });
// A press at (x, y) cm on `on`, a pull to (tx, ty) cm and the release; with no target, only a press.
function drag(on: Element, x: number, y: number, tx?: number, ty?: number) {
  pointer('pointerdown', x * S, y * S, on);
  if (tx !== undefined) pointer('pointermove', tx * S, ty! * S, window);
  pointer('pointerup', (tx ?? x) * S, (ty ?? y) * S, window);
}
const $ = <E extends Element = SVGElement>(sel: string) => host.querySelector<E>(sel)!;
const $$ = (sel: string) => [...host.querySelectorAll<SVGElement>(sel)];
const pieceEl = (id: string) => $(`[data-plan-item="${id}"]`);
const pointEl = (i: number) => $(`[data-plan-point="${i}"]`);
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;
const press = (name: string) => act(() => button(name).click());
const focused = () => document.activeElement!;
function key(k: string, extra: KeyboardEventInit = {}, on: Element = focused()) {
  act(() => {
    on.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true, ...extra }));
  });
}
const line = (id = 'f') => {
  const i = draft.plan.items.find((o) => o.id === id)!;
  return i.pts!.map(([x, y]) => [i.x + x, i.y + y]);
};
const selectFence = () => drag(pieceEl('f'), 100, 100);

describe('the sketch', () => {
  it('has no metres bar, grid, ruler, wall or cm', () => {
    open();
    expect(host.querySelector('.planed__bar, .planed__size, .fplan__grid, .fplan__ruler, .fplan__wall')).toBeNull();
    expect($('.fplan__floor').getAttribute('class')).toContain('fplan__floor--sketch');
    expect(pieceEl('h').getAttribute('aria-label')).toBe('Κτίριο');
    drag(pieceEl('h'), 220, 220);
    expect(host.querySelector('.fplan__cm, .fplan__dim')).toBeNull();
    expect(host.querySelector('.planed__side input[aria-label="Μήκος"]')).toBeNull();
    expect(button('Σειρά από…')).toBeUndefined();
    expect(button('Στρίψε 90°')).toBeDefined();
  });

  it('draws loose pieces by their layer, and only the wide stroke of a line takes a press', () => {
    open();
    expect($$('.planed__canvas [data-plan-item]').map((g) => g.getAttribute('data-plan-item'))).toEqual(['h', 'f']);
    const hit = pieceEl('f').querySelector('.fplan__stroke')!;
    expect([hit.getAttribute('fill'), hit.getAttribute('stroke-width')]).toEqual(['none', '14']);
    expect(hit.getAttribute('d')).toBe('M0 0L240 0L240 120');
  });

  it('shows the points and middles of the selected line, with names, and its panel', () => {
    open();
    selectFence();
    expect($$('[data-plan-point]').map((e) => e.getAttribute('aria-label'))).toEqual([
      'Σημείο 1',
      'Σημείο 2',
      'Σημείο 3',
    ]);
    expect($$('[data-plan-mid]').map((e) => e.getAttribute('aria-label'))).toEqual(['Νέο σημείο', 'Νέο σημείο']);
    const side = $('.planed__side').textContent!;
    expect(side).toContain('Περίφραξη3 σημεία');
    expect(side).toContain('Πάτα ένα μικρό κυκλάκι');
    expect(button('Σβήσε το σημείο')).toBeUndefined();
    expect(button('Στρίψε 90°')).toBeUndefined();
    expect(button('Σβήσε όλη τη γραμμή')).toBeDefined();
    const closed = $<HTMLInputElement>('input[role="switch"]');
    act(() => closed.click());
    expect(draft.plan.items[0].closed).toBe(true);
    expect($$('[data-plan-mid]')).toHaveLength(3);
  });

  it('a drag of a point is one undo step', () => {
    open();
    selectFence();
    drag(pointEl(1), 500, 100, 700, 52);
    expect(line()).toEqual([
      [100, 100],
      [700, 50],
      [500, 300],
    ]);
    expect(pointEl(1).getAttribute('aria-pressed')).toBe('true');
    act(() => draft.undo());
    expect(line()[1]).toEqual([500, 100]);
    expect(draft.canUndo).toBe(false);
  });

  it('a press or a drag of a middle makes a new point there, and chooses it', () => {
    open();
    selectFence();
    drag($('[data-plan-mid="0"]'), 300, 100);
    expect(line()).toEqual([
      [100, 100],
      [300, 100],
      [500, 100],
      [500, 300],
    ]);
    expect(pointEl(1).getAttribute('aria-pressed')).toBe('true');
    act(() => draft.undo());
    drag($('[data-plan-mid="1"]'), 500, 200, 600, 200);
    expect(line()).toEqual([
      [100, 100],
      [500, 100],
      [600, 200],
      [500, 300],
    ]);
    act(() => draft.undo());
    expect(line()).toHaveLength(3);
    expect(draft.canUndo).toBe(false);
  });

  it('Delete drops the chosen point, else the whole piece; the button does the same', () => {
    open();
    selectFence();
    drag(pointEl(1), 500, 100);
    key('Delete');
    expect(line()).toEqual([
      [100, 100],
      [500, 300],
    ]);
    // the next point is chosen; two points are the least
    key('Delete');
    expect(line()).toHaveLength(2);
    expect($('.planed__note').textContent).toBe('Η γραμμή θέλει τουλάχιστον 2 σημεία.');
    act(() => draft.undo());
    drag(pointEl(0), 100, 100);
    press('Σβήσε το σημείο');
    expect(line()).toHaveLength(2);
    // pressing the line itself leaves no point chosen
    drag(pieceEl('f'), 300, 200);
    expect(button('Σβήσε το σημείο')).toBeUndefined();
    key('Delete', {}, pieceEl('f'));
    expect(draft.plan.items.map((i) => i.id)).toEqual(['h']);
  });

  it('keys: Tab reaches the points, arrows move the chosen one, Enter on a middle adds, R does nothing to a line', () => {
    open();
    act(() => pieceEl('h').focus());
    // the box is selected, so its four corners come before the next piece
    for (let n = 0; n < 5; n++) key('Tab');
    expect(focused()).toBe(pieceEl('f'));
    key('Tab');
    expect(focused()).toBe(pointEl(0));
    key('ArrowDown');
    expect(line()[0]).toEqual([100, 110]);
    key('Tab', { shiftKey: true });
    expect(focused()).toBe(pieceEl('f'));
    key('KeyR');
    expect(draft.plan.items[0].r).toBeUndefined();
    key('ArrowRight');
    expect(line()[0]).toEqual([110, 110]);
    act(() => $<SVGGElement>('[data-plan-mid="0"]').focus());
    key('Enter');
    expect(line()).toHaveLength(4);
    expect(focused()).toBe(pointEl(1));
    key('Escape');
    expect(host.textContent).toContain('Τίποτα');
  });

  it('a corner of a box resizes it, the opposite corner stays; one drag is one step', () => {
    open();
    drag(pieceEl('h'), 220, 220);
    expect($$('[data-plan-corner]').map((e) => e.getAttribute('aria-label'))).toHaveLength(4);
    drag($('[data-plan-corner="se"]'), 300, 260, 402, 318);
    expect(draft.plan.items[1]).toMatchObject({ x: 200, y: 200, w: 200, h: 120 });
    drag($('[data-plan-corner="nw"]'), 200, 200, 900, 900);
    expect(draft.plan.items[1]).toMatchObject({ x: 390, y: 310, w: 10, h: 10 });
    act(() => draft.undo());
    act(() => draft.undo());
    expect(draft.plan.items[1]).toMatchObject({ x: 200, y: 200, w: 100, h: 60 });
    expect(draft.canUndo).toBe(false);
  });

  it('a drag of a whole piece goes over others; a line from the list goes near the middle and is selected', () => {
    open();
    drag(pieceEl('h'), 220, 220, 120, 120);
    expect(draft.plan.items[1]).toMatchObject({ x: 100, y: 100 });
    press('Διαδρομή');
    const made = draft.plan.items[2];
    expect(line(made.id)).toEqual([
      [400, 300],
      [600, 300],
    ]);
    expect(focused()).toBe(pieceEl(made.id));
    expect($$('[data-plan-point]')).toHaveLength(2);
    expect(host.querySelector('input[role="switch"]')).toBeNull();
    press('Αντίγραφο');
    expect(line(draft.plan.items[3].id)[0]).toEqual([420, 320]);
  });
});

// The markup of the plans of today: the hashes were made with the code before the sketch.
describe('with no sketch options the drawing is as before', () => {
  let n = 0;
  const newId = () => 'i' + ++n;
  const plans = (): [string, Plan, readonly PieceDef[], Record<string, PlanLook>][] => {
    n = 0;
    const want = { bunks: 4, singles: 2, lockers: 6, gap: 60 };
    const room = { w: 700, h: 500 };
    const ward: Plan = { id: 'r', name: 'Θάλαμος 1', ...room, items: layoutItems('bunkLock', room, want, newId) };
    const armoury = starterPlan(
      [
        { rack: 'Α', wpos: '12' },
        { rack: 'Β', wpos: '8' },
      ],
      newId,
    );
    return [
      ['ward', ward, ROOM_PIECES, { bed2: 'own', bed1: 'own', lock1: 'own', door: 'door', win: 'win' }],
      ['armoury', armoury, WEAPON_PIECES, { door: 'door', win: 'win' }],
    ];
  };
  const hash = (html: string) => createHash('sha1').update(html).digest('hex');

  it('θάλαμος and weapons room: the view and the editor', () => {
    const out = plans().map(([name, plan, pieces, own]) => {
      const view = renderToStaticMarkup(
        React.createElement(PlanView, { plan, look: own, scale: 1, grid: true, rulers: true, selected: 'i1' }),
      );
      const editor = renderToStaticMarkup(
        React.createElement(PlanEditor, {
          plan,
          pieces,
          look: own,
          make,
          selected: plan.items[0].id,
          onSelect: () => {},
          onChange: () => {},
        }),
      );
      return [name, hash(view), hash(editor)];
    });
    expect(out).toMatchInlineSnapshot(`
      [
        [
          "ward",
          "a0283c015fc0c28e589557ad3ea4d5d0cf453ea5",
          "f2bfe0c0562781ac39b7b495c88fcaf748a907f9",
        ],
        [
          "armoury",
          "e649dea9b8c1c84d4ac702f58a35a44b19b71fba",
          "0ba0fcd0847efa379a818dcd4cbd3a1b23dc2f85",
        ],
      ]
    `);
  });
});

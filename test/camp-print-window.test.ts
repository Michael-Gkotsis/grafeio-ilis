// @vitest-environment jsdom
// «Εκτύπωση…» of the camp: the three choices, the only way out and the drawing on paper.
//
// Covering for: src/renderer/features/camp-print, src/renderer/widgets/camp/model/paperSvg.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { CampPaper } from '../src/core/camp/paper';
import CampPrintDialog from '../src/renderer/features/camp-print/ui/CampPrintDialog';
import { StoreCtx, type StoreValue } from '../src/renderer/shared/model/store';
import { paperSvg } from '../src/renderer/widgets/camp/model/paperSvg';
import { busyPlan, DAY, place, plan, state, svc } from './support/camp-paper-world';

Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
});
vi.mock('../src/renderer/shared/lib/svgPng', () => ({ svgPng: vi.fn(async () => 'UE5H') }));

const preview = vi.fn(async (_p: CampPaper) => ({
  css: '',
  warnings: [],
  marks: [],
  ms: 0,
  sheets: [{ name: 'Α', pages: 1, html: '<div></div>' }],
}));
const print = vi.fn(async (_p: CampPaper) => ({ ok: true as const, file: 'x.xlsx', warnings: [] }));
Object.assign(window, { api: { campPreview: preview, campPrint: print } });

let root: Root | null = null;
const wait = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function open(plans = [plan([place('1', [svc('th', ['th1'])])])]) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = { state: state(), today: DAY } as unknown as StoreValue;
  act(() =>
    root!.render(
      React.createElement(
        StoreCtx.Provider,
        { value: store },
        React.createElement(CampPrintDialog, {
          draw: paperSvg,
          plans,
          planId: plans[0]!.id,
          day: DAY,
          onClose: () => {},
        }),
      ),
    ),
  );
  await vi.waitFor(() => expect(preview).toHaveBeenCalled());
  await wait();
}
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = '';
  root = null;
  preview.mockClear();
  print.mockClear();
});

const text = (el: Element) => (el.textContent ?? '').trim();
const buttons = () => [...document.querySelectorAll('button')];
const press = async (label: string) => {
  const b = buttons().find((x) => text(x) === label)!;
  await act(async () => b.click());
  await wait(320);
};
const asked = () => preview.mock.calls.at(-1)![0];

describe('the window', () => {
  it('starts «Με ονόματα» on the sketch on screen, with «Εκτύπωση» as its only way out', async () => {
    await open();
    expect(asked()).toEqual({ plans: ['p1'], day: DAY, show: 'names', pics: [{ plan: 'p1', png: 'UE5H' }] });
    expect(buttons().map(text)).toEqual(expect.arrayContaining(['Με ονόματα', 'Χωρίς ονόματα', 'Χωρίς θέσεις']));
    expect(buttons().map(text)).not.toEqual(expect.arrayContaining(['Excel']));
    expect(buttons().map(text)).not.toEqual(expect.arrayContaining(['PDF']));
    // one sketch: nothing to tick
    expect(document.querySelectorAll('.rprint__rooms input')).toHaveLength(0);
    await press('Εκτύπωση');
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('changes what shows', async () => {
    await open();
    await press('Χωρίς θέσεις');
    expect(asked().show).toBe('plain');
    await press('Χωρίς ονόματα');
    expect(asked().show).toBe('places');
  });

  it('ticks the sketches when there are two, and closes the button with none', async () => {
    await open([plan([], 'a', 'Α'), plan([], 'b', 'Β')]);
    const ticks = () => [...document.querySelectorAll<HTMLInputElement>('.rprint__rooms input')];
    expect(ticks().map((t) => t.checked)).toEqual([true, false]);
    await press('Όλοι');
    expect(asked().plans).toEqual(['a', 'b']);
    await press('Κανένας');
    expect(buttons().find((b) => text(b) === 'Εκτύπωση')!.disabled).toBe(true);
  });
});

describe('the drawing', () => {
  const p = busyPlan(8);
  p.items.push({
    id: 'rt',
    k: 'route',
    x: 300,
    y: 300,
    w: 800,
    h: 0,
    pts: [
      [0, 0],
      [800, 0],
    ],
    label: 'Περίπολο',
  });
  const box = { w: 780, h: 220 };

  it('names the places in capitals and draws none of them for «Χωρίς θέσεις»', () => {
    const svg = paperSvg(p, box, 'names');
    expect(svg).toContain('>ΣΚΟΠΙΑ 1<');
    expect(svg).toContain('>ΠΕΡΙΠΟΛΟ<');
    expect(svg).toContain('ΔΙΟΙΚΗΤΗΡΙΟ');
    const plain = paperSvg(p, box, 'plain');
    expect(plain).not.toContain('ΣΚΟΠΙΑ');
    expect(plain).not.toContain('ΠΕΡΙΠΟΛΟ');
    expect(plain).not.toContain('<circle');
    expect(plain).not.toContain('stroke-dasharray');
  });

  it('uses only black, white and greys', () => {
    const colours = [...paperSvg(p, box, 'names').matchAll(/(?:fill|stroke)="(#[0-9a-f]+)"/g)].map((m) => m[1]!);
    for (const c of colours) {
      const hex =
        c.length === 4
          ? c
              .slice(1)
              .split('')
              .map((x) => x + x)
          : [c.slice(1, 3), c.slice(3, 5), c.slice(5)];
      expect(new Set(hex).size).toBe(1);
    }
  });

  it('writes no letter under 7 pt, also in a small box', () => {
    for (const b of [box, { w: 780, h: 100 }]) {
      const sizes = [...paperSvg(p, b, 'names').matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
      expect(sizes.length).toBeGreaterThan(0);
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(7);
    }
  });
});

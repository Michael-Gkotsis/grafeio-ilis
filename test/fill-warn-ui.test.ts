// @vitest-environment jsdom
// «Χωρίς άλλη επιλογή» list and the Ιστορικό text (renderer/entities/fill-warn): the rows, the day headings and the toggle.
// FillText re-renders from a text with no lines to a text with lines: a hook after an early return would throw (React #310).
import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { FillText, WarnList } from '../src/renderer/entities/fill-warn';
import { StoreCtx } from '../src/renderer/shared/model';
import { makeWorld, primeGlobals } from './support/screens-harness';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('WarnList', () => {
  it('a row per line, a heading per new day, a button when onPick is given', () => {
    const items = ['02/12 Θαλαμοφύλακας 3ος: α', '02/12 ΚΑΡΑΛΗΣ Ν. (Μαγειρεία 2ος): β', '05/12 Μαγειρεία 2ος: γ'];
    const html = renderToStaticMarkup(createElement(WarnList, { items, groupByDay: true, since: '2026-12-01' }));
    expect(html.match(/wl__day/g)).toHaveLength(2);
    expect(html).toContain('Τετ 02/12');
    expect(html).toContain('<b>ΚΑΡΑΛΗΣ Ν.</b>');
    expect(html).not.toContain('<button');
    const withPick = renderToStaticMarkup(createElement(WarnList, { items, onPick: () => {} }));
    expect(withPick.match(/<button/g)).toHaveLength(3);
  });
  it('a line with no seat gets the «!» mark', () => {
    expect(renderToStaticMarkup(createElement(WarnList, { items: [{ why: 'x' }] }))).toContain('is-none');
  });
});

describe('FillText', () => {
  let root: Root | undefined;
  afterEach(() => act(() => root?.unmount()));
  it('does not break when the text gains lines (hook order), and the toggle opens the list', async () => {
    const world = await makeWorld();
    primeGlobals(world.state);
    const box = document.createElement('div');
    root = createRoot(box);
    const draw = (text: string) =>
      act(() => {
        root?.render(
          createElement(
            StoreCtx.Provider,
            { value: world.store },
            createElement(FillText, { text, day: '2026-12-04' }),
          ),
        );
      });
    draw('Υπηρεσίες 05/12: αυτόματη συμπλήρωση 3 θέσεων');
    expect(box.querySelector('.wl-toggle')).toBeNull();
    draw(
      'Υπηρεσίες 05/12: αυτόματη συμπλήρωση 3 θέσεων. Χωρίς άλλη επιλογή: Α Β. (Μαγειρεία 2ος): γ· Δ Ε. (Μαγειρεία 2ος): ζ',
    );
    const btn = box.querySelector('.wl-toggle') as HTMLButtonElement;
    expect(btn.textContent).toBe('⚠ 2 χωρίς άλλη επιλογή ▸');
    expect(box.querySelector('.wl')).toBeNull();
    act(() => btn.click());
    expect(box.querySelectorAll('.wl li')).toHaveLength(2);
  });
});

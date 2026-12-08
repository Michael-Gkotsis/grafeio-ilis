// @vitest-environment jsdom
// P-200: «Σβήσε» on the rows of a service that still has seats asks first; the answers are `hide` and `del`.
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import type { RowOp } from '../src/core/excel-in/cellMap';
import { RowsBox, type RowsProps } from '../src/renderer/features/cell-map';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const buttons = () => [...document.body.querySelectorAll('button')];
const press = async (re: RegExp) => {
  const button = buttons().find((x) => re.test(x.textContent || ''));
  expect(button, String(re)).toBeTruthy();
  await act(async () => button!.click());
};

async function show(ahead: RowsProps['ahead']): Promise<RowOp[]> {
  const ops: RowOp[] = [];
  const rows: RowsProps = {
    ops: [],
    clip: null,
    busy: false,
    onClip() {},
    onOp: (op) => ops.push(op),
    onUndo() {},
    ahead,
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(React.createElement(RowsBox, { refs: ['E7', 'E8'], rows })));
  return ops;
}

describe('the question before the rows of a service that still has seats go (P-200)', () => {
  it('asks, and «Κρύψε…» sends the change `hide` with the service', async () => {
    const ops = await show(() => [{ value: 'blk:k', label: 'ΚΑΨΙΜΙ', last: '2027-01-14' }]);
    await press(/^Σβήσε τις γραμμές 7–8$/);
    expect(ops).toEqual([]);
    expect(document.body.textContent).toContain('Η ΚΑΨΙΜΙ έχει θέσεις ως 14/01.');
    await press(/^Κρύψε τις γραμμές μόνο τις μέρες που δεν έχει θέσεις$/);
    expect(ops).toEqual([{ t: 'hide', r: 7, n: 2, svc: 'blk:k' }]);
    expect(document.body.textContent).not.toContain('έχει θέσεις ως');
  });

  it("«Σβήσ' τες για όλες τις μέρες» sends the plain delete; «Άκυρο» sends nothing", async () => {
    const ops = await show(() => [{ value: 'blk:k', label: 'ΚΑΨΙΜΙ', last: null }]);
    await press(/^Σβήσε τις γραμμές 7–8$/);
    expect(document.body.textContent).toContain('και τις επόμενες μέρες');
    await press(/^Άκυρο$/);
    expect(ops).toEqual([]);
    await press(/^Σβήσε τις γραμμές 7–8$/);
    await press(/^Σβήσ' τες για όλες τις μέρες$/);
    expect(ops).toEqual([{ t: 'del', r: 7, n: 2 }]);
  });

  it('no service with seats ahead: the delete goes at once, as before', async () => {
    const ops = await show(() => []);
    await press(/^Σβήσε τις γραμμές 7–8$/);
    expect(ops).toEqual([{ t: 'del', r: 7, n: 2 }]);
  });
});

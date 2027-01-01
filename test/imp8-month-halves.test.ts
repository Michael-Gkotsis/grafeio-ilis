// @vitest-environment jsdom
// Step 8 f: at 1024 wide a month that does not fit shows one half at a time; the cells keep the day index of the month.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { MonthGrid } from '../src/renderer/shared/ui/MonthGrid';
import { halfItems, halfRange, needsHalves } from '../src/renderer/shared/ui/useMonthHalves';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('τα μισά του μήνα', () => {
  it('μόνο όταν ο μήνας δεν χωράει· άγνωστο πλάτος = χωράει', () => {
    const cols = { name: 178, day: 27, side: 122 };
    expect(needsHalves(31, cols, 742)).toBe(true);
    expect(needsHalves(31, cols, 1200)).toBe(false);
    expect(needsHalves(31, cols, 0)).toBe(false);
  });
  it('τα κουμπιά λένε την τελευταία μέρα του μήνα', () => {
    expect(halfItems(28).map((i) => i.label)).toEqual(['1–15', '16–28', 'Όλος']);
    expect(halfItems(31).map((i) => i.label)).toEqual(['1–15', '16–31', 'Όλος']);
  });
  it('το εύρος του καθενός', () => {
    expect(halfRange('a', 31)).toEqual({ from: 0, to: 14 });
    expect(halfRange('b', 30)).toEqual({ from: 15, to: 29 });
    expect(halfRange('all', 30)).toBeUndefined();
  });
});

describe('MonthGrid με μισό μήνα', () => {
  it('δείχνει τις μέρες 16–31 και κάθε κελί κρατά τη θέση του στον μήνα', async () => {
    const days = Array.from({ length: 31 }, (_, i) => ({ n: i + 1, dow: 'Δ', we: false }));
    const rows = [{ id: '1', head: 'Α', cells: days.map((d) => ({ text: 'x' + d.n })) }];
    const picked: number[] = [];
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        React.createElement(MonthGrid, {
          days,
          rows,
          headLabel: 'Ν',
          half: { from: 15, to: 30 },
          onPick: (_r: string, i: number) => picked.push(i),
        }),
      );
    });
    const cells = [...host.querySelectorAll('td.mg-c')] as HTMLElement[];
    expect(cells).toHaveLength(16);
    expect(cells[0].textContent).toBe('x16');
    expect(cells[0].dataset.i).toBe('15');
    expect(host.querySelectorAll('thead .mg-d')).toHaveLength(16);
    await act(async () => {
      cells[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    });
    expect(picked).toEqual([15]);
    act(() => root.unmount());
    host.remove();
  });
});

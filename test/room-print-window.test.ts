// @vitest-environment jsdom
// «Εκτύπωση…» of the θάλαμοι: the button, the window, what it asks main and the three ways out.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import type { RoomPaper } from '../src/core/rooms/paper';
import * as page from './support/rooms-page';
import { paperWorld } from './support/room-paper-world';
import { world } from './support/room-world';

vi.mock('../src/renderer/shared/lib/svgPng', () => ({ svgPng: vi.fn(async () => 'UE5H') }));

const preview = vi.fn(async (_p: RoomPaper) => ({
  css: '',
  warnings: [],
  marks: [],
  ms: 0,
  sheets: [{ name: 'ΘΑΛΑΜΟΣ 1', pages: 1, html: '<div></div>' }],
}));
const exported = vi.fn(async (_p: RoomPaper, _how: string) => ({
  ok: true as const,
  file: 'C:\\x\\a.xlsx',
  warnings: [],
}));

beforeAll(() => {
  Object.assign(window, {
    api: { roomPreview: preview, roomExport: exported },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
});
afterEach(() => {
  page.close();
  preview.mockClear();
  exported.mockClear();
});

const wait = (ms = 20) => act(async () => new Promise((done) => setTimeout(done, ms)));
const asked = () => preview.mock.calls[preview.mock.calls.length - 1]?.[0];
const ticks = () => page.all<HTMLInputElement>('.rprint__rooms input');

async function openWindow() {
  await page.press('Εκτύπωση…');
  await vi.waitFor(() => expect(page.q('.rprint')).toBeTruthy());
  await vi.waitFor(() => expect(preview).toHaveBeenCalled());
}

describe('the button', () => {
  it('is on the overview and on a room, only with a κάτοψη', async () => {
    page.open(paperWorld());
    expect(page.buttons('Εκτύπωση…')).toHaveLength(1);
    page.close();
    page.open(paperWorld(), { rmId: '1' });
    expect(page.buttons('Εκτύπωση…')).toHaveLength(1);
    page.close();
    page.open(world([1, 2]));
    expect(page.buttons('Εκτύπωση…')).toHaveLength(0);
  });
  it('is there for another office, and the window asks with that office', async () => {
    page.open(paperWorld(), {}, { office: { id: 'x', name: 'Γ' } as never });
    await openWindow();
    expect(asked()!.scope).toBe('x');
  });
});

describe('the window', () => {
  it('opens with every θάλαμος from the overview and asks for the pictures', async () => {
    page.open(paperWorld());
    await openWindow();
    expect(asked()).toMatchObject({ what: 'plan', rooms: ['a', 'b'], day: '2027-01-01', names: true, list: true });
    expect(asked()!.pics).toEqual([
      { plan: 'a', png: 'UE5H' },
      { plan: 'b', png: 'UE5H' },
    ]);
  });

  it('opens with the room it came from', async () => {
    page.open(paperWorld(), { rmId: '2' });
    await openWindow();
    expect(asked()!.rooms).toEqual(['b']);
    expect(ticks().map((t) => t.checked)).toEqual([false, true]);
  });

  it('asks again after a change and closes the buttons with nothing ticked', async () => {
    page.open(paperWorld());
    await openWindow();
    await page.press('Κενή κάτοψη');
    await wait(320);
    expect(asked()).toMatchObject({ names: false });
    await page.press('Κανένας');
    expect(page.buttons('Εκτύπωση')[0].hasAttribute('disabled')).toBe(true);
    // why: the page under the window has its own «Όλοι» (the switch of whose θάλαμοι)
    await page.click([...page.q('.rprint')!.querySelectorAll('button')].find((b) => b.textContent === 'Όλοι')!);
    expect(page.buttons('Εκτύπωση')[0].hasAttribute('disabled')).toBe(false);
  });

  it('offers the θάλαμοι with no κάτοψη for the coverage only, without pictures', async () => {
    page.open(paperWorld());
    await openWindow();
    expect(ticks()).toHaveLength(2);
    await page.press('Κάλυψη');
    await wait(320);
    expect(ticks()).toHaveLength(3);
    expect(asked()).toMatchObject({ what: 'cover', rooms: ['a', 'b', 'r3'] });
    expect(asked()!.pics).toBeUndefined();
  });

  it('asks for the labels the user ticks', async () => {
    page.open(paperWorld());
    await openWindow();
    await page.press('Καρτελάκια');
    await page.click(page.all<HTMLInputElement>('.rprint__opts input')[2]);
    await wait(320);
    expect(asked()).toMatchObject({ what: 'labels', beds: true, lockers: true, free: true });
  });

  it('sends the paper out as Excel, PDF or print', async () => {
    page.open(paperWorld(), { rmId: '1' });
    await openWindow();
    for (const [label, how] of [
      ['Excel', 'xlsx'],
      ['PDF', 'pdf'],
      ['Εκτύπωση', 'print'],
    ]) {
      await page.press(label);
      await wait();
      expect(exported.mock.calls[exported.mock.calls.length - 1]).toEqual([
        expect.objectContaining({ what: 'plan', rooms: ['a'], pics: [{ plan: 'a', png: 'UE5H' }] }),
        how,
      ]);
    }
  });
});

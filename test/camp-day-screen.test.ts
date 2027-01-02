// @vitest-environment jsdom
// The day view of the camp (widgets/camp/CampDay): strip, labels, selection and «Βάλε άτομο». Invented men only.
import React, { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CampPlan } from '../src/core/camp/types';
import { emptyState } from '../src/core/model/state';
import type { AppState } from '../src/core/model/state';
import { CampDay, type CampDayProps } from '../src/renderer/widgets/camp/ui/CampDay';
import { all, btn, click, mount, press, text, unmount } from './support/own-mount';

vi.mock('../src/renderer/shared/lib/clock', async (load) => ({
  ...(await load<object>()),
  useNowMin: () => 15 * 60,
}));

const DAY = '2027-01-01';

const PLAN: CampPlan = {
  id: 'p1',
  name: 'Δοκιμή',
  w: 2400,
  h: 1600,
  items: [
    {
      id: 'gate',
      k: 'place',
      x: 200,
      y: 200,
      w: 40,
      h: 40,
      label: 'Πύλη',
      phone: '214',
      note: 'Κλειδί στον Θαλαμοφύλακα',
      links: [{ t: 'svc', id: 'th', name: 'Θαλαμοφύλακες' }],
    },
    { id: 'bare', k: 'place', x: 1600, y: 900, w: 40, h: 40, label: 'Αποθήκη' },
  ],
};

function state(): AppState {
  const man = (id: number, last: string) => ({ id, rank: 'ΣΤΡ', last, first: 'Γεώργιος', active: true });
  return {
    ...emptyState(),
    people: [man(1, 'Αλφας'), man(2, 'Βητας')] as AppState['people'],
    guards: { [DAY]: { th1: 1 } },
  };
}

async function show(x: Partial<CampDayProps> = {}): Promise<CampDayProps> {
  const props: CampDayProps = {
    plan: PLAN,
    plans: [PLAN],
    date: DAY,
    onDate: vi.fn(),
    actions: null,
    onPick: vi.fn(),
    onSeats: vi.fn(),
    onPlace: vi.fn(),
    ...x,
  };
  await mount(React.createElement(CampDay, props), state());
  return props;
}

const hours = () => all('.campday__hour');
const mark = (id: string) => document.querySelector(`[data-place="${id}"]`)!;
const side = () => document.querySelector('.campday__side')!.textContent!;

beforeAll(() => {
  // jsdom has none; the hours strip watches its width
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(unmount);

describe('the hours strip', () => {
  it('has a button for each piece, opens on the running one and counts the empty seats', async () => {
    await show();
    expect(hours()).toHaveLength(12);
    expect(hours()[0]!.textContent).toBe('14–16τώρα');
    expect(hours()[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(hours()[1]!.textContent).toBe('16–181 κενή');
  });
  it('moves with the arrow keys and with a press', async () => {
    await show();
    await press(hours()[0]!, 'keydown', { key: 'ArrowRight' });
    expect(hours()[1]!.getAttribute('aria-pressed')).toBe('true');
    await click(hours()[5]!);
    expect(hours()[5]!.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('the labels', () => {
  it('say who stands there now, «Κενή», and only the name with no links', async () => {
    await show();
    expect(mark('gate').getAttribute('aria-label')).toContain('Πύλη, Αλφας');
    expect(mark('gate').getAttribute('class')).toContain('campday__pl--on');
    expect(mark('bare').getAttribute('aria-label')).toBe('Αποθήκη');
    await click(hours()[1]!);
    expect(mark('gate').getAttribute('aria-label')).toBe('Πύλη, Κενή');
    expect(mark('gate').textContent).toContain('Κενή');
  });
  it('say how many seats are filled in «Όλη η μέρα», which has no strip', async () => {
    await show();
    await click(btn('Όλη η μέρα'));
    expect(hours()).toHaveLength(0);
    expect(mark('gate').getAttribute('aria-label')).toBe('Πύλη, 1 από 4');
  });
});

describe('the side panel', () => {
  it('lists who is where at the hour, and a press chooses the place', async () => {
    await show();
    expect(all('.campday__title')[0]!.textContent).toBe('14–16');
    expect(all('.campday__at').map((b) => b.textContent)).toEqual(['ΠύληΣΤΡ Αλφας Γ.']);
    expect(side()).toContain('Δεν έχουν σημείο στο σχέδιο');
    await click(hours()[1]!);
    expect(all('.campday__val.is-empty').map((e) => e.textContent)).toEqual(['Κενή θέση']);
    await click(all('.campday__at')[0]!);
    expect(side()).toContain('Τηλέφωνο 214');
  });
  it('has the day with its empty seats and the services with no place', async () => {
    const p = await show();
    await click(btn('Όλη η μέρα'));
    expect(side()).toContain('1 από 4 θέσεις');
    expect(side()).toContain('Δεν έχουν σημείο στο σχέδιο');
    await click(btn('Βάλε άτομο'));
    expect(p.onPick).toHaveBeenCalledWith('th2');
    await click(btn("Βάλ' το"));
    expect(p.onPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 'ly1' }));
  });
  it('shows a chosen place, and Esc or a second press takes it away', async () => {
    const p = await show();
    await press(mark('gate'), 'click');
    expect(mark('gate').getAttribute('aria-pressed')).toBe('true');
    expect(side()).toContain('Τηλέφωνο 214');
    expect(side()).toContain('Κλειδί στον Θαλαμοφύλακα');
    expect(all('.campday__row.is-now')).toHaveLength(1);
    await click(btn('Βάλε άτομο'));
    expect(p.onPick).toHaveBeenCalledWith('th2');
    await click(btn('Άνοιξε στις Θέσεις'));
    expect(p.onSeats).toHaveBeenCalled();
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(side()).not.toContain('Τηλέφωνο');
    await press(mark('gate'), 'keydown', { key: 'Enter' });
    expect(side()).toContain('Τηλέφωνο');
    await press(mark('gate'), 'click');
    expect(side()).not.toContain('Τηλέφωνο');
  });
  it('has no «Βάλε άτομο» when the page gives no onPick', async () => {
    await show({ onPick: undefined });
    expect(btn('Βάλε άτομο')).toBeUndefined();
    await press(mark('gate'), 'click');
    expect(btn('Βάλε άτομο')).toBeUndefined();
  });
});

describe('the head row', () => {
  it('names the day and offers «Σήμερα» only on another day', async () => {
    const p = await show();
    expect(text()).toContain('Παρασκευή');
    expect(btn('Σήμερα')).toBeUndefined();
    unmount();
    const other = await show({ date: '2027-01-04' });
    await click(btn('Σήμερα'));
    expect(other.onDate).toHaveBeenCalledWith(DAY);
    expect(p.onDate).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// PR 2.6 (P-120, P-221 a, P-111 a): the people step of «Δήλωση κατάστασης» for many soldiers. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PersonPicker } from '../src/renderer/entities/person';
import { roomChips } from '../src/renderer/entities/person/model/rooms';
import { StoreCtx } from '../src/renderer/store';
import type { AppState } from '../src/shared/domain';
import { fakePeople, fakeState } from './fixtures';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('σειρές θαλάμου', () => {
  const people = fakePeople(40); // rooms 1…8, five soldiers each
  it('«θ3» δίνει τον θάλαμο 3 με τους πέντε· «θ» όλους· κανονικό όνομα τίποτα', () => {
    expect(roomChips(people, 'θ3', []).map((c) => [c.room, c.ids.length])).toEqual([[3, 5]]);
    expect(roomChips(people, 'Θ', []).map((c) => c.room)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(roomChips(people, 'δοκιμ', [])).toEqual([]);
    expect(roomChips(people, 'θ9', [])).toEqual([]);
  });
  it('όσοι έχουν διαλεχτεί ή δεν μπορούν δεν μπαίνουν στο chip', () => {
    const c = roomChips(people, 'θ3', [people[2].id], (p) => (p.id === people[10].id ? 'εκτός' : null));
    expect(c[0].ids).toHaveLength(3);
  });
});

function Harness({ s, seen }: { s: AppState; seen: number[][] }) {
  const [v, setV] = useState<number[]>([]);
  return React.createElement(StoreCtx.Provider, { value: { state: s, today: '2026-12-03' } as any }, React.createElement(PersonPicker, { multiple: true, bulk: true, value: v, onChange: (ids: number[]) => { seen.push(ids); setV(ids); } }));
}
async function show(s: AppState) {
  const seen: number[][] = [];
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(Harness, { s, seen })); });
  const input = host.querySelector('input') as HTMLInputElement;
  const type = async (t: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, t); input.dispatchEvent(new Event('input', { bubbles: true })); });
  const key = async (k: string) => act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  return { seen, input, type, key };
}

describe('Δήλωση: το πεδίο των στρατιωτών', () => {
  it('το chip «Όλος ο Θ3 (5)» βάζει όλο τον θάλαμο με ένα πάτημα και καθαρίζει το κείμενο', async () => {
    const { seen, type, input } = await show(fakeState(40));
    await type('θ3');
    const chip = [...host!.querySelectorAll('.picker__room')] as HTMLButtonElement[];
    expect(chip.map((b) => b.textContent)).toEqual(['+ Όλος ο Θ3 (5)']);
    await act(async () => { chip[0].click(); });
    expect(seen.at(-1)).toHaveLength(5);
    expect(input.value).toBe('');
    expect(host!.querySelectorAll('.picker__chip')).toHaveLength(5);
  });
  it('το Enter προσθέτει μόνο όταν ταιριάζει ένα όνομα· αλλιώς τίποτα, και το κείμενο μένει', async () => {
    const s = fakeState(40);
    const { seen, type, key, input } = await show(s);
    await type('δοκιμιος'); // ΔΟΚΙΜΙΟΣ is the first surname: five soldiers match
    await key('Enter');
    expect(seen).toEqual([]);
    expect(input.value).toBe('δοκιμιος');
    await type(s.people[1].asm); // an ΑΣΜ matches one man
    await key('Enter');
    expect(seen).toHaveLength(1);
    expect(seen[0]).toEqual([s.people[1].id]);
    expect(input.value).toBe(s.people[1].asm); // the text stays after a pick
  });
  it('μετά από βέλος το Enter παίρνει τη γραμμή που διάλεξε', async () => {
    const { seen, type, key } = await show(fakeState(40));
    await type('δοκιμιος');
    await key('ArrowDown');
    await key('Enter');
    expect(seen).toHaveLength(1);
  });
  it('δύο ομώνυμοι (ίδιο επώνυμο, ίδιο αρχικό) φαίνονται στα chips με το πατρώνυμο', async () => {
    const s = fakeState(6);
    s.people = s.people.map((p, i) => i === 1 ? { ...p, last: 'ΚΑΤΣΑΡΟΣ', first: 'ΑΝΑΣΤΑΣΙΟΣ', father: 'ΓΕΩΡΓΙΟΣ' } : i === 2 ? { ...p, last: 'ΚΑΤΣΑΡΟΣ', first: 'ΑΘΑΝΑΣΙΟΣ', father: 'ΝΙΚΟΛΑΟΣ' } : p);
    const { seen, type, key } = await show(s);
    await type(s.people[1].asm); await key('Enter');
    await type(s.people[2].asm); await key('Enter');
    const chips = [...host!.querySelectorAll('.picker__chip')].map((c) => c.firstChild?.textContent);
    expect(chips).toEqual(['ΚΑΤΣΑΡΟΣ Α. του ΓΕΩΡΓΙΟΣ', 'ΚΑΤΣΑΡΟΣ Α. του ΝΙΚΟΛΑΟΣ']);
    expect(seen).toHaveLength(2);
  });
});

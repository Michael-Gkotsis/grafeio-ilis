// @vitest-environment jsdom
// biome-ignore-all format: dense test code, one line per check
// UX v2 step 2 (plan 4/12, mockup 20): step 2 of «Δήλωση κατάστασης» starts with six large choices, one per group of statuses; each
// opens the list of its group through the same `catF` filter, and every group of the list has a tile.
import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { StatusTiles, STATUS_TILES } from '../src/renderer/features/declare-status/ui/StatusTiles';
import { CATS } from '../src/renderer/features/declare-status/model/statusPicks';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('οι έξι μεγάλες επιλογές της δήλωσης', () => {
  it('έχουν από ένα πλακίδιο για κάθε ομάδα καταστάσεων, και το κλικ δίνει την ομάδα', async () => {
    const got: string[] = [];
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(StatusTiles, { onPick: (c: string) => got.push(c) })); });
    const tiles = [...host.querySelectorAll<HTMLButtonElement>('.stiles__tile')];
    expect(tiles).toHaveLength(6);
    expect(tiles.map(t => t.querySelector('b')!.textContent)).toEqual(['Άδεια', 'Ιατρικό, ΣΤΕΠ ή νοσοκομείο', 'Έξοδος', 'Ποινή', 'Κωλυόμενος', 'Κάτι άλλο']);
    // no group of the list is left without a tile (ΣΤΕΠ and νοσοκομείο are inside «med», as the filter always did)
    expect(STATUS_TILES.map(t => t.cat).sort()).toEqual(CATS.map(([c]) => c).sort());
    await act(async () => { tiles[2].click(); tiles[0].click(); });
    expect(got).toEqual(['out', 'abs']);
  });
});

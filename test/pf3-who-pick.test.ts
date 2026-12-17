// biome-ignore-all format: dense test code, one line per check
// PF.3: the choices of «ποιους μετρά» of the ΗΚΑΙ screen «Χάρτης…» offer a guest row only while the unit hosts a series.
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { guestRowKey } from '../src/core/esso/guestSplit';
import { WhoPick } from '../src/renderer/features/cell-map/ui/HkPicks';
import { fakeState } from './fixtures';

const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const html = (st: Record<string, unknown>, keys: string[]) => renderToString(React.createElement(WhoPick, { settings: { ...fakeState(3).settings, ...st } as never, row: { keys }, onRow: () => {} }));

describe('PF.3: WhoPick', () => {
  it('offers «Στρατιώτες ΕΣΣΟ 2026 Δ΄» with a series, ticked when the rule holds its key', () => {
    const on = html({ mode: 'unit', centreToo: true, guests: [G] }, [guestRowKey(G)]);
    expect(on).toContain('Στρατιώτες ΕΣΣΟ 2026 Δ΄');
    expect(on).toMatch(/checked=""[^>]*\/><span>Στρατιώτες ΕΣΣΟ 2026 Δ΄/);
  });
  it('shows no guest row without guests', () => {
    expect(html({}, ['Στρατιώτες'])).not.toContain('ΕΣΣΟ');
    expect(html({ mode: 'unit', centreToo: false, guests: [G] }, [])).not.toContain('ΕΣΣΟ');
  });
});

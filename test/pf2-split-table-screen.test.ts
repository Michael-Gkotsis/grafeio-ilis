// biome-ignore-all format: dense test code, one line per check
// PF.2 follow-up: the table on Δύναμη (only with guests + «Όλοι») and the ΕΣΣΟ mark on the phone card.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { StrengthScreen } from '../src/renderer/screens/other';
import { PersonCard } from '../src/renderer/pages/people/ui/PersonRow';
import type { AppState } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
let world: H.World;
beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
function withGuests(over: Record<string, unknown> = {}): H.World {
  const s0 = world.state;
  const s: AppState = { ...s0, people: s0.people.map((p) => ({ ...p, essos: p.id > 8 ? '2026 Δ΄' : '2026 Γ΄' })), settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G], ...over } as never };
  return { ...world, state: s, store: { ...world.store, state: s } };
}
const draw = (w: H.World, params: Record<string, unknown>) => H.renderIn(w, 'strength', params, createElement(StrengthScreen as ComponentType<object>));
const flat = (h: string) => h.replace(/>\s+/g, '>').replace(/\s+</g, '<');

describe('PF.2: table on Δύναμη', () => {
  it('guests + «Όλοι»: the table with the header and the bold last row', () => {
    const h = flat(draw(withGuests(), {}));
    expect(h).toContain('stsplit'); expect(h).toContain('Οργανική</th>'); expect(h).toContain('Όλοι</th>');
    expect(h).toContain('stsplit__row--total"><th scope="row" class="stsplit__c stsplit__c--label">Διαθέσιμοι');
  });
  it('no table with a group chosen, with the cadre view, or without guests', () => {
    expect(draw(withGuests(), { ess: 'o' })).not.toContain('stsplit');
    expect(draw(withGuests(), { ess: 'e' })).not.toContain('stsplit');
    expect(draw(withGuests(), { svWho: 'cadre' })).not.toContain('stsplit');
    expect(draw(withGuests({ centreToo: undefined }), {})).not.toContain('stsplit');
  });
});

describe('PF.2: phone card', () => {
  const card = (ess?: string) => H.renderIn(world, 'people', {}, createElement(PersonCard, { p: world.state.people[11] ?? world.state.people[0], style: {}, st: undefined, lists: undefined, onOpen: () => {}, ess }));
  it('has the mark only for a guest', () => {
    expect(flat(card('2027 Α΄'))).toContain('esplit__mark">2027 Α΄'); expect(card()).not.toContain('esplit__mark'); expect(card('')).not.toContain('esplit__mark');
  });
});

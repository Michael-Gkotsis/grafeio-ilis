// biome-ignore-all format: dense test code, one line per check
// PD.2b: the switch «Οργανική / ΕΣΣΟ / Όλοι» on Δύναμη, Στρατιώτες, Εξοδούχοι and «Ημερολόγιο μήνα» (server render).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { StrengthScreen } from '../src/renderer/screens/other';
import { OutsScreen } from '../src/renderer/screens/guard';
import { PeopleScreen } from '../src/renderer/screens/people';
import { PersonRow } from '../src/renderer/pages/people/ui/PersonRow';
import type { AppState } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01' };
const G2 = { s: 'Α' as const, y: 2027, from: '2027-01-05' };
let world: H.World;
beforeAll(async () => { H.quietKnownWarnings(); H.installBrowserStubs(); H.freezeClock(); world = await H.makeWorld(); });
// ids 1-8 organic, 9-11 series Δ΄, 12 series 2027 Α΄ (a guest only when the settings list that series)
function withGuests(over: Record<string, unknown> = {}): H.World {
  const s0 = world.state;
  const essos = (id: number) => (id === 12 ? '2027 Α΄' : id > 8 ? '2026 Δ΄' : '2026 Γ΄');
  const s: AppState = { ...s0, people: s0.people.map((p) => ({ ...p, essos: essos(p.id) })), settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G], ...over } as never };
  return { ...world, state: s, store: { ...world.store, state: s } };
}
const noGuests = (): H.World => withGuests({ centreToo: undefined });
const draw = (w: H.World, view: string, params: Record<string, unknown>, comp: unknown) => H.renderIn(w, view, params, createElement(comp as ComponentType<object>));
const flat = (h: string) => h.replace(/>\s+/g, '>').replace(/\s+</g, '<');
const kpi = (h: string, label: string) => new RegExp(label + '</span><span class="ui-kpi__n">(\\d+)<').exec(flat(h))?.[1];

describe('PD.2b: Δύναμη', () => {
  it('no guests: no switch, no line, no second lines', () => {
    const h = draw(noGuests(), 'strength', {}, StrengthScreen);
    expect(h).not.toContain('esplit'); expect(h).not.toContain('οργανική');
  });
  it('«Όλοι»: the switch, the line and a second line on each counter', () => {
    const h = draw(withGuests(), 'strength', {}, StrengthScreen);
    expect(h).toContain('esplit'); expect(h).toContain('ΕΣΣΟ 2026 Δ΄'); expect(h).toContain('Οργανική 9 · ΕΣΣΟ 2026 Δ΄ 3');
    expect(h.match(/ui-kpi__s/g)).toHaveLength(4); expect(h).toMatch(/\d+ οργανική · \d+ ΕΣΣΟ/);
  });
  it('o and e count only their own men', () => {
    const all = Number(kpi(draw(withGuests(), 'strength', {}, StrengthScreen), 'Δύναμη'));
    const o = draw(withGuests(), 'strength', { ess: 'o' }, StrengthScreen), e = draw(withGuests(), 'strength', { ess: 'e' }, StrengthScreen);
    expect(Number(kpi(o, 'Δύναμη'))).toBe(9); expect(Number(kpi(e, 'Δύναμη'))).toBe(3); expect(all).toBe(12);
    expect(o).not.toContain('ui-kpi__s'); expect(o).not.toContain('Οργανική 9 ·');
  });
  it('the cadre view has no switch', () => { expect(draw(withGuests(), 'strength', { svWho: 'cadre' }, StrengthScreen)).not.toContain('esplit'); });
  it('two series: the button says only ΕΣΣΟ and the line lists both', () => {
    const h = draw(withGuests({ guests: [G, G2] }), 'strength', {}, StrengthScreen);
    expect(h).toContain('Οργανική 8 · ΕΣΣΟ 2026 Δ΄ 3 · ΕΣΣΟ 2027 Α΄ 1');
  });
});

describe('PD.2b: Στρατιώτες › λίστα', () => {
  const list = (w: H.World, params: Record<string, unknown> = {}) => draw(w, 'people', params, PeopleScreen);
  it('no guests: no switch', () => { expect(list(noGuests())).not.toContain('esplit'); });
  it('the count follows the group', () => {
    const w = withGuests();
    expect(list(w, { ess: 'o' })).toContain('9 από 12'); expect(list(w, { ess: 'e' })).toContain('3 από 12'); expect(list(w)).toContain('12 από 12');
  });
  it('a guest row has the mark of its series only when it is given (two series)', () => {
    const w = withGuests({ guests: [G, G2] });
    const p = w.state.people[11];
    const row = (ess?: string) => H.renderIn(w, 'people', {}, createElement(PersonRow, { p, n: 1, odd: false, style: {}, grid: '1fr', st: undefined, lists: undefined, selected: false, onOpen: () => {}, narrow: true, nm: undefined, ess }));
    expect(flat(row('2027 Α΄'))).toContain('esplit__mark">2027 Α΄'); expect(row()).not.toContain('esplit__mark'); expect(row('')).not.toContain('esplit__mark');
  });
});

describe('PD.2b: Εξοδούχοι', () => {
  it('o draws only organic rows and says so; e the same for guests; «Όλοι» says nothing', () => {
    const w = withGuests();
    const o = draw(w, 'outs', { ess: 'o' }, OutsScreen), e = draw(w, 'outs', { ess: 'e' }, OutsScreen), all = draw(w, 'outs', {}, OutsScreen);
    expect(o).toContain('Δείχνει μόνο την οργανική· το χαρτί έχει όλους.'); expect(e).toContain('Δείχνει μόνο την ΕΣΣΟ· το χαρτί έχει όλους.');
    expect(all).not.toContain('το χαρτί έχει όλους'); expect(all).toContain('esplit');
    expect(o).toContain('9 άτομα'); expect(e).toContain('3 άτομα'); expect(all).toContain('12 άτομα');
  });
  it('no guests: no switch', () => { expect(draw(noGuests(), 'outs', {}, OutsScreen)).not.toContain('esplit'); });
});

describe('PD.2b: Στρατιώτες › Ημερολόγιο μήνα', () => {
  const cal = (w: H.World, params: Record<string, unknown> = {}) => flat(draw(w, 'people', { ptab: 'cal', ...params }, PeopleScreen));
  it('no guests: no switch; with guests the rows drawn follow it (the model keeps all rows)', () => {
    expect(cal(noGuests())).not.toContain('esplit');
    const w = withGuests();
    const ids = (h: string) => [...h.matchAll(/<tr data-row="(\d+)"/g)].map((m) => +m[1]);
    expect(cal(w)).toContain('esplit');
    const all = ids(cal(w)), o = ids(cal(w, { ess: 'o' })), e = ids(cal(w, { ess: 'e' }));
    expect(all.length).toBeGreaterThan(2); expect(e.length).toBeGreaterThan(0); expect(e.every((i) => i >= 9 && i <= 11)).toBe(true); expect(o.some((i) => i >= 9 && i <= 11)).toBe(false);
    expect([...o, ...e].sort((a, b) => a - b)).toEqual([...all].sort((a, b) => a - b));
  });
});

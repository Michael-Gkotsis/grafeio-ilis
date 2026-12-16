// biome-ignore-all format: dense test code, one line per check
// L3.5c: the opted-in buttons of each screen show in the view of ONE office («child») and in the own office, never in «Όλη η Μονάδα».
// Opted in: Στρατιώτες «+ Νέος στρατιώτης» «Δήλωσε κατάσταση»; Δύναμη «+ Δήλωσε κατάσταση»; Στελέχη «+ Νέο στέλεχος»;
// Καταστάσεις «Νέο ιατρικό» «Νέα ποινή» «Νέα άδεια». The cards and the lines of the lists are in levels-17-readonly.test.ts.
// What a press does (`run` asks the order dialog) is in levels-scope-orders.test.ts. Papers, imports and exports stay hidden.
import { createElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ChildOffice } from '../src/core/org';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { PeopleScreen } from '../src/renderer/pages/people';
import { StatusesPage } from '../src/renderer/pages/statuses';
import { StrengthScreen } from '../src/renderer/pages/strength';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import { loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import * as H from './support/screens-harness';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const child: ChildOffice = { id: 'c1', level: 'company', name: '1ος Λόχος' };
const scopeOf = (office: ScopeValue['office'], all: ScopeValue['all']): ScopeValue => ({ office, all, loading: false, setScope() {}, notice: null, closeNotice() {} });
const SCOPES = { child: scopeOf(child, null), all: scopeOf(null, [child]), own: scopeOf(null, null) };
type ScopeName = keyof typeof SCOPES;

let bw: BehaviourWorld;
let world: H.World;
beforeAll(async () => { bw = await loadWorld(); world = withState(bw.world, bw.world.state); });
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');
const render = (s: ScopeName, view: string, params: Record<string, unknown>, el: ReturnType<typeof createElement>) =>
  flat(H.renderIn(world, view, params, createElement(ScopeCtx.Provider, { value: SCOPES[s] }, el)));

/** The button is drawn in the own office and in one office; gone in all; `hidden` stays out of one office. */
function orderable(html: (s: ScopeName) => string, shown: string[], hidden: string[] = []) {
  for (const s of ['own', 'child'] as ScopeName[]) for (const w of shown) expect(html(s), s + ': ' + w).toContain(w);
  for (const w of shown) expect(html('all'), 'all: ' + w).not.toContain(w);
  for (const w of hidden) {
    expect(html('own'), 'own: ' + w).toContain(w);
    for (const s of ['child', 'all'] as ScopeName[]) expect(html(s), s + ': ' + w).not.toContain(w);
  }
}

describe('opted-in buttons by screen', () => {
  it('Στρατιώτες: «+ Νέος στρατιώτης» and «Δήλωσε κατάσταση»; the menus with papers are not drawn', () => {
    orderable((s) => render(s, 'people', {}, createElement(PeopleScreen)), ['Νέος στρατιώτης', 'Δήλωσε κατάσταση']);
  });
  it('Δύναμη: «+ Δήλωσε κατάσταση»', () => {
    orderable((s) => render(s, 'strength', {}, createElement(StrengthScreen)), ['+ Δήλωσε κατάσταση']);
  });
  it('Στελέχη: «+ Νέο στέλεχος»', () => {
    orderable((s) => render(s, 'cadre', {}, createElement(CadreScreen)), ['+ Νέο στέλεχος']);
  });
  it('Καταστάσεις: «Νέο ιατρικό», «Νέα ποινή», «Νέα άδεια»', () => {
    for (const [tab, label] of [['med', 'Νέο ιατρικό'], ['pun', 'Νέα ποινή'], ['leave', 'Νέα άδεια']]) {
      orderable((s) => render(s, 'records', { stTab: tab }, createElement(StatusesPage)), [label]);
    }
  });
});

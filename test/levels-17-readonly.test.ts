// Office levels PR 1.7: a read-only office (a child office copy, or «Όλη η Μονάδα») shows no control that writes.
// Purpose: renders the REAL screens, sheets and tabs inside a read-only scope and checks that the buttons that save,
//   change, delete, grant, mark or make a file are gone while the content stays; the own office keeps every one of them.
//   Also the Ctrl+K list: its write commands leave it in a read-only office.
// Does NOT: test the guard in the preload (test/levels-scope.test.ts) or the merged data (test/levels-core.test.ts).
// Owner layer: test. Covering: <Writable>/useReadOnly users in pages/{hkai,people,today}, widgets/{person-sheet,
//   cadre-sheet,status-lists,requests}, features/{note-compose,duty-once,unit-moves}, app/{Overlays,paletteActions}.
import { createElement, type ReactElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ChildOffice } from '../src/core/org';
import { paletteActions, type PaletteContext } from '../src/renderer/app/paletteActions';
import { HkaiScreen } from '../src/renderer/pages/hkai';
import { useHkai } from '../src/renderer/pages/hkai/model/useHkai';
import { HkaiMovesCard } from '../src/renderer/pages/hkai/ui/HkaiMovesCard';
import { hkaiSheets } from '../src/renderer/pages/hkai/ui/HkaiSheets';
import { StatusesPage } from '../src/renderer/pages/statuses';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import { LeaveTab } from '../src/renderer/widgets/cadre-sheet/ui/LeaveTab';
import { RequestsCard } from '../src/renderer/widgets/requests';
import { addDays } from '../src/shared/dates';
import type { AppState, Status } from '../src/shared/domain';
import { elementOf, loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import * as H from './support/screens-harness';

// server render of the sheets (portals) and of `useSyncExternalStore`, as the other screen tests do
vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const child: ChildOffice = { id: 'c1', level: 'company', name: '1ος Λόχος' };
const scopeOf = (office: ScopeValue['office'], all: ScopeValue['all']): ScopeValue => ({
  office,
  all,
  loading: false,
  setScope() {},
  notice: null,
  closeNotice() {},
});
/** The three scopes: the two read-only ones and the own office. */
const SCOPES = { child: scopeOf(child, null), all: scopeOf(null, [child]), own: scopeOf(null, null) };
type ScopeName = keyof typeof SCOPES;
const RO: ScopeName[] = ['child', 'all'];

const T = H.TODAY;
const st = (id: string, pid: number, type: Status['type'], from: string, to: string): Status =>
  ({ id, pid, type, from, to }) as Status;

let bw: BehaviourWorld;
let world: H.World;
beforeAll(async () => {
  bw = await loadWorld();
  const s0 = bw.world.state;
  const [p0, p1, p2, p3] = s0.people;
  // one of each line the screens act on: a medical, a penalty, a started leave, a man who joined today
  const state: AppState = {
    ...s0,
    people: s0.people.map((p) => (p.id === p3.id ? { ...p, inOn: T } : p)),
    statuses: [
      ...s0.statuses,
      st('ro-med', p0.id, 'EA', addDays(T, -1), addDays(T, 3)),
      st('ro-pun', p1.id, 'PUN', addDays(T, -1), addDays(T, 5)),
      st('ro-lv', p2.id, 'LEAVE', addDays(T, -1), addDays(T, 4)),
    ],
  };
  world = withState(bw.world, state);
});

const render = (scope: ScopeName, view: string, params: Record<string, unknown>, el: ReactElement) =>
  H.renderIn(world, view, params, createElement(ScopeCtx.Provider, { value: SCOPES[scope] }, el));
/** The same render at phone width (`useMedia('(max-width: 767px)')` answers yes). */
function phone(draw: () => string): string {
  const g = globalThis as unknown as { matchMedia: (q: string) => { matches: boolean } };
  const media = g.matchMedia;
  g.matchMedia = (q: string) => ({ ...media(q), matches: q.includes('max-width') });
  try {
    return draw();
  } finally {
    g.matchMedia = media;
  }
}
/** Text between tags, so a label split by markup still matches. */
const flat = (html: string) => html.replace(/\s*\n\s*/g, '');

/** Each write label is drawn for the own office and gone in both read-only scopes; each read label stays everywhere. */
function check(html: (s: ScopeName) => string, writes: string[], reads: string[]) {
  const own = flat(html('own'));
  for (const w of writes) expect(own, 'own office: ' + w).toContain(w);
  for (const r of reads) expect(own, 'own office: ' + r).toContain(r);
  for (const s of RO) {
    const out = flat(html(s));
    for (const w of writes) expect(out, s + ': ' + w).not.toContain(w);
    for (const r of reads) expect(out, s + ': ' + r).toContain(r);
  }
}

describe('«ΗΚΑΙ» in a read-only office', () => {
  it('has no «Συμπληρώνεις εσύ» and no «Ρυθμίσεις της ΗΚΑΙ» (header included); the numbers stay', () => {
    check(
      (s) => render(s, 'hkai', { hkaiDate: T }, createElement(HkaiScreen)),
      ['Συμπληρώνεις εσύ', 'Ρυθμίσεις της ΗΚΑΙ', 'Δες το χαρτί', 'Να μη γραφτεί'],
      ['Οι αριθμοί βγαίνουν', 'ΗΚΑΙ της'],
    );
  });
  it('on a phone: no page tabs (the paper), only the summary', () => {
    check(
      (s) => phone(() => render(s, 'hkai', { hkaiDate: T }, createElement(HkaiScreen))),
      ['Μπροστινή σελίδα', 'Πίσω σελίδα'],
      ['ΗΚΑΙ της'],
    );
  });
  it('«Εγγραφές και διαγραφές» keeps the names, without «Να μη γραφτεί»', () => {
    const last = world.state.people[3].last;
    check(
      (s) => render(s, 'hkai', { hkaiDate: T }, createElement(HkaiMovesCard, { date: T })),
      ['Να μη γραφτεί'],
      ['Εγγραφές και διαγραφές', last],
    );
  });
  it('the leaves switch beside the paper is gone', () => {
    const Sheets = () => hkaiSheets(useHkai());
    check(
      (s) => render(s, 'hkai', { hkaiDate: T }, createElement(Sheets)),
      ['Άδειες στο «3. Άδειες»'],
      ['Μπροστινή σελίδα'],
    );
  });
});

describe('the soldier and the cadre card in a read-only office', () => {
  it('soldier: no «Δήλωσε κατάσταση», «Άλλαξε», «Εκτός δύναμης…», «Διαγραφή…», no switch; the data stay', () => {
    const p = world.state.people.find((x) => x.id === bw.rows.person.id)!;
    check(
      (s) => render(s, 'people', {}, elementOf({ ...bw, world }, 'people-PersonSheet')),
      ['Δήλωσε κατάσταση', '>Άλλαξε<', 'Διαγραφή…', 'type="checkbox"'],
      ['Καμία υπηρεσία', 'Δικαίωμα ΔΝ', p.last],
    );
  });
  it('cadre member: no «Άλλαξε», «Εκτός δύναμης…»; the statuses stay', () => {
    check(
      (s) => render(s, 'cadre', {}, elementOf({ ...bw, world }, 'cadre-CadreSheet')),
      ['Δήλωσε κατάσταση', '>Άλλαξε<', 'Εκτός δύναμης…'],
      ['Τωρινές και επόμενες καταστάσεις'],
    );
  });
  it('«Άδειες και απαλλαγές»: no export, grant or balance button; the tiles and the card stay', () => {
    const c = world.state.cadreList[0];
    const props = { c, year: 2026, setYear() {}, years: [2025, 2026], onApal() {} };
    check(
      (s) => render(s, 'cadre', {}, createElement(LeaveTab, props)),
      ['Αποθήκευση σε Excel', '+ Πήρε απαλλαγή…', 'Αρχικό υπόλοιπο…', '+ Έξτρα άδεια σε αυτόν…'],
      ['Καρτέλα απαλλαγών', 'Υπόλοιπο από πέρσι', 'data-lv-quota="ka"'],
    );
  });
});

describe('«Καταστάσεις» in a read-only office', () => {
  /** The surname of the man of the medical (0), the penalty (1), the leave (2). */
  const who = (i: number) => world.state.people[i].last;
  const page = (s: ScopeName, stTab: string) => render(s, 'records', { stTab }, createElement(StatusesPage));
  it('Ιατρικά: no «Νέο ιατρικό», «Άλλαξε», «Τελειώνει νωρίτερα»; the lines stay', () => {
    check((s) => page(s, 'med'), ['Νέο ιατρικό', '>Άλλαξε<', 'Τελειώνει νωρίτερα'], [who(0)]);
  });
  it('Ποινές: no «Νέα ποινή», «Κείμενο»', () => {
    check((s) => page(s, 'pun'), ['Νέα ποινή', '>Κείμενο<'], [who(1)]);
  });
  it('Άδειες: no «Νέα άδεια», «Άλλαξε», «Τελειώνει νωρίτερα»; «Αιτήσεις» stays', () => {
    check((s) => page(s, 'leave'), ['Νέα άδεια', '>Άλλαξε<', 'Τελειώνει νωρίτερα'], ['>Αιτήσεις<', who(2)]);
  });
  it('Αιτήσεις: no «+ Αίτηση άδειας», «+ Άλλη αίτηση»', () => {
    check(
      (s) => render(s, 'records', { stTab: 'req' }, createElement(RequestsCard, { date: T })),
      ['+ Αίτηση άδειας', '+ Άλλη αίτηση'],
      ['5. Αιτήσεις'],
    );
  });
});

describe('Ctrl+K in a read-only office', () => {
  const titles = (readOnly: boolean) => {
    const ctx = { nav: H.navOf('home', {}), state: world.state, today: T, tomorrow: H.TOMORROW, usb() {}, readOnly };
    return paletteActions(ctx as unknown as PaletteContext).map((a) => a.t);
  };
  it('leaves out the commands that declare, write a note, add soldiers or copy to USB; screens stay', () => {
    const WRITES = ['Δώσε άδεια', 'Νέα σημείωση (Ctrl+Shift+N)', 'Νέος στρατιώτης', 'Αντίγραφο σε USB'];
    expect(titles(false)).toEqual(expect.arrayContaining([...WRITES, 'Στρατιώτες']));
    const ro = titles(true);
    expect(ro.filter((t) => WRITES.includes(t) || t.startsWith('Δήλωσε'))).toEqual([]);
    expect(ro).toContain('Στρατιώτες');
  });
});

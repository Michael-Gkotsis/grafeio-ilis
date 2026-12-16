// Office levels PR 1.7: a read-only office (a child office copy, or «Όλη η Μονάδα») shows no control that writes.
// Purpose: renders the REAL screens, sheets and tabs inside a read-only scope and checks that the buttons that save,
//   change, delete, grant, mark or make a file are gone while the content stays; the own office keeps every one of them.
//   Also the Ctrl+K list: its write commands leave it in a read-only office.
// Does NOT: test the guard in the preload (test/levels-scope.test.ts) or the merged data (test/levels-core.test.ts).
// Owner layer: test. Covering: <Writable>/useReadOnly users in pages/{hkai,people,today,cadre}, widgets/{person-sheet,
//   cadre-sheet,status-lists,requests}, features/{note-compose,duty-once,unit-moves,personal-data}, app/{Overlays,paletteActions}.
import { createElement, type ReactElement } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ChildOffice } from '../src/core/org';
import { paletteActions, type PaletteContext } from '../src/renderer/app/paletteActions';
import { PersonalTab } from '../src/renderer/features/personal-data';
import { CadreScreen } from '../src/renderer/pages/cadre';
import { HkaiScreen } from '../src/renderer/pages/hkai';
import { useHkai } from '../src/renderer/pages/hkai/model/useHkai';
import { HkaiMovesCard } from '../src/renderer/pages/hkai/ui/HkaiMovesCard';
import { hkaiSheets } from '../src/renderer/pages/hkai/ui/HkaiSheets';
import { PeopleScreen } from '../src/renderer/pages/people';
import { StatusesPage } from '../src/renderer/pages/statuses';
import { ScopeCtx, type ScopeValue } from '../src/renderer/shared/model';
import { LeaveTab } from '../src/renderer/widgets/cadre-sheet/ui/LeaveTab';
import { RequestsCard } from '../src/renderer/widgets/requests';
import { addDays } from '../src/shared/dates';
import type { AppState, Status } from '../src/shared/domain';
import { elementOf, loadWorld, withState, type BehaviourWorld } from './support/behaviour';
import { startSession } from './support/probe';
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
function check(html: (s: ScopeName) => string, writes: string[], reads: string[], orders: string[] = []) {
  const own = flat(html('own'));
  for (const w of writes) expect(own, 'own office: ' + w).toContain(w);
  for (const r of reads) expect(own, 'own office: ' + r).toContain(r);
  for (const s of RO) {
    const out = flat(html(s));
    // L3.5c: the buttons in `orders` run only a command, so the view of ONE office (`child`) keeps them (they send an order)
    for (const w of writes) {
      if (s === 'child' && orders.includes(w)) expect(out, s + ': ' + w).toContain(w);
      else expect(out, s + ': ' + w).not.toContain(w);
    }
    for (const r of reads) expect(out, s + ': ' + r).toContain(r);
  }
}

describe('«ΗΚΑΙ» in a read-only office', () => {
  it('has no «Συμπληρώνεις εσύ» and no «Στήσιμο της ΗΚΑΙ» entry (header included); the numbers stay', () => {
    check(
      (s) => render(s, 'hkai', { hkaiDate: T }, createElement(HkaiScreen)),
      ['Συμπληρώνεις εσύ', 'Στήσιμο της ΗΚΑΙ…', 'Δες το χαρτί', 'Να μη γραφτεί'],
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
      ['Δήλωσε κατάσταση', '>Άλλαξε<'],
    );
  });
  it('cadre member: no «Άλλαξε», «Εκτός δύναμης…»; the statuses stay', () => {
    check(
      (s) => render(s, 'cadre', {}, elementOf({ ...bw, world }, 'cadre-CadreSheet')),
      ['Δήλωσε κατάσταση', '>Άλλαξε<', 'Εκτός δύναμης…'],
      ['Τωρινές και επόμενες καταστάσεις'],
      ['Δήλωσε κατάσταση', '>Άλλαξε<'],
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
    check((s) => page(s, 'med'), ['Νέο ιατρικό', '>Άλλαξε<', 'Τελειώνει νωρίτερα'], [who(0)], [
      'Νέο ιατρικό',
      '>Άλλαξε<',
      'Τελειώνει νωρίτερα',
    ]);
  });
  it('Ποινές: no «Νέα ποινή», «Κείμενο»', () => {
    check((s) => page(s, 'pun'), ['Νέα ποινή', '>Κείμενο<'], [who(1)], ['Νέα ποινή']);
  });
  it('Άδειες: no «Νέα άδεια», «Άλλαξε», «Τελειώνει νωρίτερα»; «Αιτήσεις» stays', () => {
    check(
      (s) => page(s, 'leave'),
      ['Νέα άδεια', '>Άλλαξε<', 'Τελειώνει νωρίτερα'],
      ['>Αιτήσεις<', who(2)],
      ['Νέα άδεια', '>Άλλαξε<', 'Τελειώνει νωρίτερα'],
    );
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

describe('«Στελέχη» in a read-only office: the last write gestures', () => {
  const roster = (s: ScopeName, w = world, params = {}) =>
    H.renderIn(w, 'cadre', params, createElement(ScopeCtx.Provider, { value: SCOPES[s] }, createElement(CadreScreen)));
  it('no ▲ ▼ and no drag handle; the order column stays, empty', () => {
    check(
      (s) => roster(s),
      ['Πιο πάνω:', 'Πιο κάτω:', 'draggable="true"', 'Σύρε για να αλλάξεις σειρά'],
      [world.state.cadreList[0].last],
    );
    // a direct child span per column: the row has as many as the header in every scope
    for (const s of [...RO, 'own'] as ScopeName[]) {
      const html = flat(roster(s));
      expect(html, s).toMatch(
        s === 'own'
          ? /role="row" tabindex="0" draggable="true"><span class="cadre-ord"/
          : /role="row" tabindex="0"><span><\/span>/,
      );
    }
  });
  it('Alt+↓ and a drop move nobody in a read-only office; the own office moves', () => {
    const moves = (s: ScopeName) => {
      const run = vi.fn(async () => null);
      const w = withState(world, world.state, { run });
      const session = startSession(() => roster(s, w));
      try {
        session.render();
        const [row] = session.handlers('onKeyDown', /./).filter((r) => r.props.role === 'row');
        (row.props.onKeyDown as (e: object) => void)({ key: 'ArrowDown', altKey: true, preventDefault() {} });
        expect(row.props.onDragStart === undefined, s).toBe(s !== 'own');
        return run.mock.calls.length;
      } finally {
        session.stop();
      }
    };
    expect(moves('own')).toBe(1);
    expect(moves('child')).toBe(0);
    expect(moves('all')).toBe(0);
  });
  it('an empty list: no «Φέρε τα στελέχη από Excel…» button (it replaced «Πέρασε το πρώτο», PR 2.28); the sentence stays', () => {
    const empty = withState(world, { ...world.state, cadreList: [] });
    check((s) => roster(s, empty), ['Φέρε τα στελέχη από Excel…'], ['Δεν έχουν μπει στελέχη']);
  });
  it('the drag hint of «Πρόγραμμα αδειών» and the click hint of «Υπηρεσίες στελεχών» are gone; the legend stays', () => {
    const view = (s: ScopeName, cview: string, w = world) => roster(s, w, { cview });
    // «Υπηρεσίες στελεχών» draws its grid only with a group of services and a member in it
    const cid = world.state.cadreList.find((c) => c.active)?.id as string;
    const svc = { id: 's1', name: 'Αξιωματικός ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: 'yp' };
    const cadreDuty = { groups: [{ id: 'g1', name: 'ΑΥΔΜ', services: [svc] }] } as AppState['settings']['cadreDuty'];
    const duty = withState(world, {
      ...world.state,
      settings: { ...world.state.settings, cadreDuty },
      cadreDutyOf: { [cid]: { group: 'g1' } },
    });
    check(
      (s) => view(s, 'plan'),
      ['Σύρε πάνω στις μέρες ενός στελέχους', 'Σύρε πάνω στις μέρες για να βάλεις'],
      ['Πρόγραμμα αδειών του μήνα: ποιος λείπει και πότε.', 'Αργία'],
    );
    check((s) => view(s, 'duty', duty), ['Κλικ σε κελί'], ['Δεν θέλει υπηρεσία']);
  });
});

describe('«Δυναμολόγιο» in a read-only office: the last write gestures', () => {
  const tab = (s: ScopeName, ptab: string) => render(s, 'people', { ptab }, createElement(PeopleScreen));
  it('«Ημερολόγιο μήνα»: no «Σύρε πάνω στις μέρες…»; «Ημερολόγιο κωλυομένων»: no «Πάτα ένα κελί…»', () => {
    check((s) => tab(s, 'cal'), ['Σύρε πάνω στις μέρες ενός στρατιώτη'], ['Υπόμνημα']);
    check((s) => tab(s, 'imer'), ['Πάτα ένα κελί'], ['Γεμίζει μόνο του από άδειες, ιατρικά, υπηρεσίες και πόστα.']);
  });
  it('no «Επιλογή» to turn on in a read-only office, so no bar; the own office turns it on', () => {
    const EVENT = { preventDefault() {}, stopPropagation() {}, target: {}, currentTarget: {} };
    for (const s of [...RO, 'own'] as ScopeName[]) {
      const session = startSession(() => tab(s, 'list'));
      try {
        session.render();
        // only what is drawn can be pressed: the «⋯» of the list, then its «Επιλογή…»
        const press = (label: RegExp) => {
          for (const r of session.handlers('onClick', label)) (r.props.onClick as (e: object) => void)(EVENT);
          session.render();
        };
        press(/Περισσότερα/);
        press(/^Επιλογή…/);
        expect(session.render().includes('aria-label="Επιλογή στρατιωτών"'), s).toBe(s === 'own');
      } finally {
        session.stop();
      }
    }
  });
});

describe('«Προσωπικά» in a read-only office', () => {
  const p = () => world.state.people[0];
  const personal = (s: ScopeName, w = world) =>
    H.renderIn(
      w,
      'people',
      {},
      createElement(
        ScopeCtx.Provider,
        { value: SCOPES[s] },
        createElement(PersonalTab, { who: { pid: p().id }, rec: p() }),
      ),
    );
  it('the fields stay where they are, read only (text) or disabled (lists); the own office edits', () => {
    const own = personal('own');
    expect(own).not.toMatch(/readonly|disabled/);
    for (const s of RO) {
      const out = personal(s);
      expect(out.match(/readonly=""/g)?.length, s).toBe(9); // IBAN, ΑΜΚΑ, ΑΦΜ, e-mail, relative's e-mail + the four family fields (PR 2.31)
      expect(out, s).toContain('disabled=""');
      expect(out.replace(/ (readonly|disabled)=""/g, ''), s).toBe(own);
    }
  });
  it('neither a blur nor closing the card saves in a read-only office', () => {
    const saves = (s: ScopeName) => {
      const run = vi.fn(async () => null);
      const session = startSession(() => personal(s, withState(world, world.state, { run })));
      session.render();
      session.seedState((v) => typeof v === 'object' && v !== null && 'iban' in v, {
        ...{ iban: '', amka: '', afm: '', email: '', relEmail: '', blood: '' },
        iban: 'GR16 0110 1250 0000 0001 2300 695',
      });
      session.render();
      session.flushEffects();
      const iban = session.elements().find((r) => r.props.id === 'pr-iban');
      (iban!.props.onBlur as () => void)();
      session.stop(); // the close of the card: its cleanup saves what was typed
      return run.mock.calls.length;
    };
    expect(saves('own')).toBeGreaterThan(0);
    expect(saves('child')).toBe(0);
    expect(saves('all')).toBe(0);
  });
});

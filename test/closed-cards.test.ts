// The soldier card, the cadre card and the windows with closed functions («Ρυθμίσεις › Λειτουργίες», step 3, part A):
// no name of a closed side and no word of a closed function; a hidden field never changes what is saved.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ReactElement } from 'react';
import * as H from './support/screens-harness';
import { settle, startSession, type Session } from './support/probe';
import { pickRows } from './support/dialog-fixtures';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { DeclareStatusDialog } from '../src/renderer/features/declare-status';
import { CadreDeclare, CadreDialog, DutyPersonDialog, StatusDialog } from '../src/renderer/features/cadre-edit';
import { EditPersonDialog, NewPersonDialog } from '../src/renderer/features/person-edit';
import { LeaveEndDialog, LeaveTimesDialog, LeavesEndDialog } from '../src/renderer/features/leave-end';
import { CadreLeaveDialog, LeaveDialog } from '../src/renderer/features/leave-strength';
import { DischargeDialog, MoveDialog } from '../src/renderer/features/unit-moves';
import { DeletePersonDialog } from '../src/renderer/features/person-delete';
import { StatusFixDialog } from '../src/renderer/features/fix-status';
import { NewRanks } from '../src/renderer/features/new-ranks';
import { PersonSheet } from '../src/renderer/widgets/person-sheet';
import { CadreSheet } from '../src/renderer/widgets/cadre-sheet';
import { ReturnsList } from '../src/renderer/widgets/returns-list';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { fnShown, setupHide, statusFn } from '../src/renderer/shared/lib/functions';
import { addDays } from '../src/shared/dates';
import { askedDuties } from '../src/renderer/pages/cadre/model/planOps';
import type { AppState, Status } from '../src/shared/domain';
import type { StoreValue } from '../src/renderer/shared/model/store';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const TYPES_ALL = ['EY', 'EO', 'NOS', 'PUN', 'LEAVE', 'HON', 'SICK', 'OUT', 'DN', 'APS', 'STEP', 'AGN'];
const CADRE_KINDS = ['ey', 'nos', 'tim', 'ka', 'os', 'kin', 'apal'];

/** The snapshot unit where the first soldier and the first member have a record of every kind. */
function richState(base: AppState): AppState {
  const day = (n: number) => addDays(H.TODAY, n);
  const pid = base.people.find((p) => p.active)!.id;
  const cid = base.cadreList[0].id;
  const st = (type: string, i: number): Status =>
    ({ id: 'r' + i, pid, type, from: day(i < 3 ? -1 : -40 - i * 3), to: day(i < 3 ? 2 : -39 - i * 3) }) as Status;
  return {
    ...base,
    cadreList: base.cadreList.map((c, i) => ({ ...c, last: 'ΖΩΓΡΑΦΟΣ' + i })),
    people: base.people.map((p) =>
      p.id === pid ? { ...p, weapon: '123456', essos: '2026 Γ΄', phone: '6900000000' } : p,
    ),
    statuses: [...TYPES_ALL.map(st), ...base.statuses.filter((s) => s.pid !== pid)],
    cadreAbs: CADRE_KINDS.map((kind, i) => ({ id: 'c' + i, cid, kind, from: day(-1), to: day(2) })),
  };
}

let world: H.World;
let rows: ReturnType<typeof pickRows>;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  const w = await H.makeWorld();
  const state = richState(w.state);
  world = { ...w, state, store: { ...w.store, state } };
  const book = await (await import('../src/renderer/shared/api/mockApi')).mockApi().srcRead('people');
  rows = pickRows(world, book as never);
});

const withHide = (hide: string[], store: Partial<StoreValue> = {}): H.World => {
  const state = { ...world.state, settings: { ...world.state.settings, hide } };
  return { ...world, state, store: { ...world.store, ...store, state } };
};

let session: Session | null = null;
afterEach(() => {
  session?.stop();
  session = null;
});
const open = (w: H.World, element: () => ReactElement): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(w, 'people', {}, element()));
  return session;
};
const el = (comp: unknown, props: object) => () => createElement(comp as never, props);
const noop = () => {};

/** Press what matches, when it is there (a closed function takes the button away). */
const tryPress = (s: Session, re: RegExp): boolean => {
  if (!s.handlers('onClick', re).length) return false;
  s.press(re, { index: 0 });
  return true;
};

type View = {
  name: string;
  side: 'p' | 'c';
  comp: () => () => ReactElement;
  after?: RegExp[];
  needs?: (hide: string[]) => boolean;
};
const pid = () => rows.person.id;
const cid = () => world.state.cadreList[0].id;
const statusOf = (type: string) => world.state.statuses.find((s) => s.pid === pid() && s.type === type)!;
const kindOpen = (type: string) => (hide: string[]) =>
  fnShown({ hide }, statusFn(statusOf(type), world.state.settings.lists), 'p');

const SHEET = () => el(PersonSheet, { pid: pid(), onMove: noop, onClose: noop });
const CSHEET = () => el(CadreSheet, { cid: cid(), onClose: noop, onMove: noop });
const sheetView = (after: RegExp[]): View => ({ name: 'soldier card ' + after, side: 'p', comp: SHEET, after });
const csheetView = (after: RegExp[]): View => ({ name: 'cadre card ' + after, side: 'c', comp: CSHEET, after });

const VIEWS: View[] = [
  sheetView([]),
  ...['Διοικητικά', 'Προσωπικά', 'Υπηρεσίες', 'Ιστορικό', 'Σημειώσεις'].map((t) => sheetView([new RegExp('^' + t)])),
  csheetView([]),
  ...['Άδειες και απαλλαγές', 'Στοιχεία', 'Σημειώσεις', 'Προσωπικά', 'Υπηρεσίες'].map((t) =>
    csheetView([new RegExp('^' + t)]),
  ),
  { name: 'declare 1', side: 'p', comp: () => el(DeclareStatusDialog, { initial: {}, onClose: noop }) },
  { name: 'declare 2', side: 'p', comp: () => el(DeclareStatusDialog, { initial: { pids: [pid()] }, onClose: noop }) },
  ...['EY', 'PUN', 'LEAVE', 'OUT', 'APS', 'HON', 'NOS', 'STEP'].flatMap((type): View[] => {
    const comp = () =>
      el(DeclareStatusDialog, {
        initial: { pids: [pid()], type, from: H.TODAY, to: addDays(H.TODAY, 1) },
        onClose: noop,
      });
    return [
      { name: 'declare 3 ' + type, side: 'p', comp, needs: kindOpen(type) },
      { name: 'declare 4 ' + type, side: 'p', comp, needs: kindOpen(type), after: [/^Συνέχεια/, /^Συνέχεια/] },
    ];
  }),
  { name: 'edit person', side: 'p', comp: () => el(EditPersonDialog, { p: rows.person, onClose: noop }) },
  { name: 'new person', side: 'p', comp: () => el(NewPersonDialog, { onClose: noop, onMany: noop }) },
  {
    name: 'leave end',
    side: 'p',
    comp: () => el(LeaveEndDialog, { st: rows.leaveStarted, onClose: noop }),
    needs: (hide) => fnShown({ hide }, 'records.leave', 'p'),
  },
  {
    name: 'leave cancel',
    side: 'p',
    comp: () => el(LeaveEndDialog, { st: rows.leaveFuture, onClose: noop }),
    needs: (hide) => fnShown({ hide }, 'records.leave', 'p'),
  },
  {
    name: 'leave times',
    side: 'p',
    comp: () => el(LeaveTimesDialog, { st: rows.leaveStarted, onClose: noop }),
    needs: (hide) => fnShown({ hide }, 'records.leave', 'p'),
  },
  {
    name: 'leaves end',
    side: 'p',
    comp: () => el(LeavesEndDialog, { sts: [rows.leaveStarted], onClose: noop }),
    needs: (hide) => fnShown({ hide }, 'records.leave', 'p'),
  },
  ...['EY', 'PUN', 'LEAVE'].map(
    (type): View => ({
      name: 'status fix ' + type,
      side: 'p',
      comp: () => el(StatusFixDialog, { st: statusOf(type), onClose: noop }),
      needs: kindOpen(type),
      after: [/^Σβήσε/],
    }),
  ),
  { name: 'leave strength', side: 'p', comp: () => el(LeaveDialog, { pids: [pid()], onClose: noop }) },
  {
    name: 'move',
    side: 'p',
    comp: () => el(MoveDialog, { p: rows.person, onClose: noop }),
    needs: (hide) => fnShown({ hide }, 'records.kin', 'p'),
  },
  { name: 'discharge', side: 'p', comp: () => el(DischargeDialog, { esso: '2026 Γ΄', onClose: noop }) },
  {
    name: 'delete person',
    side: 'p',
    comp: () => el(DeletePersonDialog, { who: { pid: pid() }, last: rows.person.last, onClose: noop, onDone: noop }),
  },
  { name: 'returns', side: 'p', comp: () => el(ReturnsList, { date: H.TODAY, limit: 1 }) },
  {
    name: 'duty person',
    side: 'c',
    comp: () => el(DutyPersonDialog, { c: world.state.cadreList[0], onClose: noop }),
    needs: (hide) => fnShown({ hide }, 'cadre.duty'),
  },
  { name: 'cadre declare', side: 'c', comp: () => el(CadreDeclare, { onClose: noop }) },
  { name: 'cadre status', side: 'c', comp: () => el(StatusDialog, { c: world.state.cadreList[0], onClose: noop }) },
  { name: 'cadre edit', side: 'c', comp: () => el(CadreDialog, { c: world.state.cadreList[0], onClose: noop }) },
  { name: 'cadre new', side: 'c', comp: () => el(CadreDialog, { c: {}, onClose: noop }) },
  {
    name: 'cadre leave',
    side: 'c',
    comp: () => el(CadreLeaveDialog, { cid: cid(), name: 'ΖΩΓΡΑΦΟΣ0', onClose: noop }),
  },
  {
    name: 'delete cadre',
    side: 'c',
    comp: () => el(DeletePersonDialog, { who: { cid: cid() }, last: 'ΖΩΓΡΑΦΟΣ0', onClose: noop, onDone: noop }),
  },
  { name: 'new ranks', side: 'c', comp: () => el(NewRanks, { onClose: noop }) },
];

const sideOpen = (hide: string[], v: View) =>
  fnShown({ hide }, v.side === 'p' ? 'people' : 'cadre') && (!v.needs || v.needs(hide));

const render = (hide: string[], v: View): string => {
  const s = open(withHide(hide), v.comp());
  let html = s.render();
  for (const re of v.after ?? []) {
    if (!tryPress(s, re)) break;
    html = s.render();
  }
  return html;
};

/** The words of the cadre's own duties. */
const CADRE_DUTY =
  /Υπηρεσίες τον μήνα|Κάθε υπηρεσία δίνει 1 απαλλαγή|Οι υπηρεσίες του από τότε|Υπηρεσίες ως και σήμερα|στις παλιές υπηρεσίες|Στις Υπηρεσίες στελεχών|σε ποιες υπηρεσίες μπαίνει|ελαφράς υπηρεσίας|καμία υπηρεσία|Ρυθμίσεις › Υπηρεσίες στελεχών/i;

const leaks = (hide: string[], closed: ClosedWord[], extra?: RegExp) =>
  VIEWS.filter((v) => sideOpen(hide, v)).flatMap((v) => {
    const html = render(hide, v);
    let lines = leaksOf(html, world.state, closed);
    // the cadre has its own «Υπηρεσίες» (cadre.duty): its card and windows keep the word while that function is open
    if (v.side === 'c' && fnShown({ hide }, 'cadre.duty')) lines = lines.filter((l) => !CADRE_DUTY.test(l));
    if (extra)
      lines.push(
        ...textsOf(html)
          .split('\n')
          .filter((l) => extra.test(l)),
      );
    // two real records clash and one would be cut: the question names both, also a leave (rule 6)
    lines = lines.filter((l) => !/^\s*Έχει ήδη .* Στην ΗΚΑΙ μετρά μία κατάσταση τη μέρα/.test(l));
    return lines.map((l) => v.name + ': ' + l.trim());
  });

const one = (...ids: string[]) => [HIDE_V2, ...ids];
const CASES: [string, string[], ClosedWord[], RegExp?][] = [
  ['Στελέχη', setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'hd']],
  ['only Υπηρεσίες closed', one('guard'), ['guard']],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
  ['only Οπλισμός closed', one('weapons'), ['weapons']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  // the leaves of the cadre are also «Πρόγραμμα αδειών»: both closed for the strict check
  ['only Άδειες closed', one('records.leave', 'cadre.plan'), [], /άδει/i],
  ['Υπηρεσίες of soldiers and cadre closed', one('guard', 'cadre.duty'), ['guard']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
];

describe('the cards and windows say nothing about a closed function', () => {
  it('everything open names every word', () => {
    const all = VIEWS.map((v) => render([], v)).join('\n');
    for (const c of ['guard', 'hkai', 'outs', 'weapons', 'records', 'cadre'] as ClosedWord[])
      expect(leaksOf(all, world.state, [c]).length, c).toBeGreaterThan(0);
  });
  it.each(CASES)('%s', (_name, hide, closed, extra) => {
    expect(leaks(hide, closed, extra)).toEqual([]);
  });
});

/** Open `element`, press the buttons in turn and return the commands that were sent. */
const sent = async (hide: string[], element: () => ReactElement, presses: RegExp[], patch: Partial<AppState> = {}) => {
  const run = vi.fn(async (_cmd: unknown, _undo?: boolean) => null);
  const w = withHide(hide, { run } as never);
  const state = { ...w.state, ...patch };
  const s = open({ ...w, state, store: { ...w.store, state } }, element);
  s.render();
  for (const re of presses) {
    tryPress(s, re);
    await settle();
    s.render();
  }
  expect(run, 'nothing was saved').toHaveBeenCalled();
  return run.mock.calls.map((c) => c[0]);
};

describe('a hidden field never changes what is saved', () => {
  const HIDDEN = one('hkai', 'weapons', 'guard', 'outs', 'cadre.duty');
  const NEXT = [/^Συνέχεια/, /^Συνέχεια/, /^Αποθήκευση/];

  it('a new leave with the ΗΚΑΙ closed sends the same command', async () => {
    const leave = () =>
      el(DeclareStatusDialog, {
        initial: { pids: [pid()], type: 'LEAVE', kind: 'Κανονική', from: '2026-11-20', to: '2026-11-22' },
        onClose: noop,
      })();
    const free = { statuses: [] };
    expect(await sent(one('hkai'), leave, NEXT, free)).toEqual(await sent([], leave, NEXT, free));
  });

  it('a corrected ΕΥ keeps its ΗΚΑΙ column', async () => {
    const st = {
      id: 'col',
      pid: pid(),
      type: 'EY',
      from: '2026-11-20',
      to: '2026-11-22',
      col: 'ey',
    } as never as Status;
    const fix = () =>
      el(DeclareStatusDialog, {
        initial: { replace: 'col', pids: [pid()], type: 'EY', from: '2026-11-20', to: '2026-11-22', col: 'ey' },
        onClose: noop,
      })();
    const patch = { statuses: [st] };
    expect(await sent(one('hkai'), fix, NEXT, patch)).toEqual(await sent([], fix, NEXT, patch));
  });

  it('an edited member keeps the ΗΚΑΙ row, the weapon and the duties', async () => {
    const c = {
      ...world.state.cadreList[0],
      hk: 'ΛΧΙΑΣ',
      weapon: '999',
      wtype: 'G3A3',
      rack: 'Ε',
      monthMax: 3,
      si: 'Ι1',
    };
    const edit = () => el(CadreDialog, { c, onClose: noop })();
    const save = [/^Αποθήκευση/];
    const closed = await sent(HIDDEN, edit, save);
    expect(closed).toEqual(await sent([], edit, save));
    expect(JSON.stringify(closed)).toContain('999');
    expect(JSON.stringify(closed)).toContain('ΛΧΙΑΣ');
  });

  it('an edited soldier keeps the weapon and the limits', async () => {
    const p = { ...world.state.people.find((x) => x.id === pid())!, weapon: '999', monthMax: 4, dutyMax: 7 };
    const edit = () => el(EditPersonDialog, { p, onClose: noop })();
    const patch = { people: world.state.people.map((x) => (x.id === p.id ? p : x)) };
    const save = [/^Αποθήκευση/];
    expect(await sent(HIDDEN, edit, save, patch)).toEqual(await sent([], edit, save, patch));
  });
});

it('the leave plan asks only about the duties of open functions', () => {
  const list = [{ kind: 'duty' }, { kind: 'seat' }] as Parameters<typeof askedDuties>[1];
  const kinds = (...ids: string[]) => askedDuties({ hide: ids.length ? one(...ids) : [] }, list).map((x) => x.kind);
  expect(kinds()).toEqual(['duty', 'seat']);
  expect(kinds('guard')).toEqual(['duty']);
  expect(kinds('cadre.duty')).toEqual(['seat']);
  expect(kinds('guard', 'cadre.duty')).toEqual([]);
});

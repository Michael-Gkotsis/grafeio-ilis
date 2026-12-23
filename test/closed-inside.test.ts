// The pages that stay open with closed functions («Ρυθμίσεις › Λειτουργίες», step 3, part B): Υπηρεσίες, Εξοδούχοι,
// Οπλισμός, Οχήματα, Στρατιώτες, Στελέχη, the windows of Αιτήσεις, the list editor and the legend say nothing about a
// closed function.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { settle, startSession } from './support/probe';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { AddBlockDialog, EditBlockDialog } from '../src/renderer/features/duty-blocks';
import { ListEditor } from '../src/renderer/features/list-edit';
import { OutsScreen } from '../src/renderer/pages/outs';
import { GuardScreen } from '../src/renderer/pages/guard';
import { SetupTab } from '../src/renderer/pages/guard/ui/setup/SetupTab';
import { SistatTab } from '../src/renderer/pages/guard/ui/setup/SistatTab';
import { WhoDoes } from '../src/renderer/screens/whodoes';
import { SkipsView } from '../src/renderer/screens/skips';
import { WeaponsScreen } from '../src/renderer/screens/weapons';
import { VehiclesScreen } from '../src/renderer/pages/vehicles';
import { PeopleScreen } from '../src/renderer/screens/people';
import { CadreScreen } from '../src/renderer/screens/cadre';
import { ApproveDialog } from '../src/renderer/widgets/requests/ui/ApproveDialog';
import { RequestDialog } from '../src/renderer/widgets/requests/ui/RequestDialog';
import { LegendDialog } from '../src/renderer/shared/ui/LegendDialog';
import { HIDE_V2 } from '../src/renderer/shared/lib/shown';
import { fnShown, screenShown, setupHide, tabShown } from '../src/renderer/shared/lib/functions';
import { approvalPlan } from '../src/shared/rules';
import { blocksOf } from '../src/core/model/settingsAccess';
import { addDays } from '../src/shared/dates';
import type { AppState, PersonRequest, Status } from '../src/shared/domain';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
// «Ποιοι γυρίζουν» and the status chip of the cadre are cards of their own (test/closed-cards.test.ts)
vi.mock('../src/renderer/widgets/returns-list', () => ({ ReturnsList: () => null }));
vi.mock('../src/renderer/entities/person/ui/CadreStatusBadge', () => ({ cadreStatusBadge: () => null }));

const one = (...ids: string[]) => [HIDE_V2, ...ids];
const day = (n: number) => addDays(H.TODAY, n);

const REQUEST: PersonRequest = {
  id: 'rq1',
  pid: 1,
  date: H.TODAY,
  text: 'για οικογενειακούς λόγους',
  leave: { type: 'LEAVE', kind: 'Κανονική', from: day(1), to: day(3) },
} as PersonRequest;

/** The snapshot unit with a record of every kind for soldiers and cadre, exits and a request. */
function richState(base: AppState): AppState {
  const st = (id: string, pid: number, type: string, from: number, to: number) =>
    ({ id, pid, type, from: day(from), to: day(to) }) as Status;
  const soldiers = ['EY', 'EO', 'NOS', 'PUN', 'LEAVE', 'HON', 'SICK', 'OUT', 'DN', 'APS', 'STEP', 'AGN'];
  const cadre = ['ey', 'nos', 'tim', 'ka', 'os', 'kin'];
  return {
    ...base,
    // no surname of the cadre may hold the surname of a soldier, or the search for names would hit it
    cadreList: base.cadreList.map((c, i) => ({ ...c, last: 'ΖΩΓΡΑΦΟΣ' + i })),
    statuses: soldiers.map((t, i) => st('s' + i, i + 1, t, -1, 2)),
    cadreAbs: cadre.map((kind, i) => ({ id: 'c' + i, cid: base.cadreList[i].id, kind, from: day(-1), to: day(2) })),
    requests: [REQUEST],
  };
}

let world: H.World;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  const w = await H.makeWorld();
  const state = richState(w.state);
  world = { ...w, state, store: { ...w.store, state } };
});

const withHide = (hide: string[]): H.World => {
  const state = { ...world.state, settings: { ...world.state.settings, hide } };
  return { ...world, state, store: { ...world.store, state } };
};

type Params = Record<string, unknown>;
interface Page {
  name: string;
  view: string;
  tab?: string;
  comp: ComponentType<object>;
  params: Params;
  props: (w: H.World) => object;
}
const page = (view: string, comp: unknown, params: Params = {}, tab?: string, props: object = {}): Page => ({
  name: view + ' ' + (comp as { name?: string }).name + ' ' + JSON.stringify(params) + JSON.stringify(props),
  view,
  tab,
  comp: comp as ComponentType<object>,
  params,
  props: () => props,
});
const noop = () => {};
const SETUP = { onTab: noop, onFixed: noop };
const LISTS = [
  'soldierRanks',
  'cadreRanks',
  'origins',
  'specs',
  'eids',
  'religions',
  'essos',
  'posts',
  'roles',
  'cadreRoles',
  'medKinds',
  'punKinds',
  'leaveKinds',
  'cadreAbs',
  'weaponTypes',
  'weaponOut',
  'moveWhys',
];

const PAGES: Page[] = [
  page('guard', GuardScreen),
  page('guard', GuardScreen, { guardDate: H.TODAY }),
  page('guard', SkipsView),
  page('guard', WhoDoes, {}, undefined, { date: H.TOMORROW }),
  page('guard', SistatTab),
  ...['', 'blocks', 'hol', 'rules', 'order', 'hours'].map((gset) =>
    page('guard', SetupTab, { gset }, undefined, SETUP),
  ),
  page('guard', AddBlockDialog, {}, undefined, { onClose: noop }),
  page('outs', OutsScreen),
  page('weapons', WeaponsScreen),
  page('weapons', WeaponsScreen, { wtab: 'moves' }),
  page('weapons', WeaponsScreen, { wtab: 'moves', wmoves: 'all' }),
  page('weapons', WeaponsScreen, { wtab: 'mitroo' }),
  page('vehicles', VehiclesScreen),
  page('people', PeopleScreen),
  page('people', PeopleScreen, { ptab: 'imer' }, 'imer'),
  page('people', PeopleScreen, { ptab: 'cal' }, 'cal'),
  page('cadre', CadreScreen),
  page('cadre', CadreScreen, { cview: 'plan' }, 'plan'),
  ...['', 'groups', 'limits', 'who', 'si'].map((cpart) => page('cadre', CadreScreen, { cview: 'duty', cpart }, 'duty')),
  page('cadre', CadreScreen, { cview: 'measures' }, 'measures'),
];

/** The list editor: each list alone, so every help text and row is read. */
const listPages = (): Page[] => LISTS.map((id) => page('templates', ListEditor, {}, undefined, { ids: [id] }));

const legend = page('today', LegendDialog, {}, undefined, { onClose: noop });

const requestPages = (): Page[] => {
  const plan = approvalPlan(world.state, REQUEST, H.TODAY)!;
  return [
    page('records', RequestDialog, {}, 'req', { req: { date: H.TODAY }, onClose: noop }),
    page('records', RequestDialog, {}, 'req', { req: REQUEST, onClose: noop }),
    page('records', ApproveDialog, {}, 'req', { r: REQUEST, plan, hour: '14:00', onClose: noop, onGo: noop }),
  ];
};

/** The pages of a set-up that lead somewhere. */
const openPages = (hide: string[]) =>
  [...PAGES, ...listPages(), legend, ...requestPages()].filter(
    (p) =>
      screenShown({ hide }, p.view) &&
      (!p.tab || tabShown({ hide }, p.view, p.tab)) &&
      // a list of a closed side or function is not offered (the editor would show another one)
      !listClosed(hide, (p.props(world) as { ids?: string[] }).ids?.[0]),
  );
const listClosed = (hide: string[], id?: string) => {
  const st = { hide };
  if (!id) return false;
  if (id.startsWith('weapon')) return !fnShown(st, 'weapons');
  if (id.startsWith('cadre')) return !fnShown(st, 'cadre');
  // the lists of the statuses and of the soldiers' fields have no way in without the soldiers
  if (['soldierRanks', 'essos', 'posts', 'roles', 'medKinds', 'punKinds', 'leaveKinds', 'moveWhys'].includes(id))
    if (!fnShown(st, 'people')) return true;
  if (id === 'medKinds') return !fnShown(st, 'records.med');
  if (id === 'punKinds') return !fnShown(st, 'records.pun');
  if (id === 'leaveKinds') return !fnShown(st, 'records.leave');
  if (id === 'moveWhys') return !fnShown(st, 'records.kin');
  return false;
};

const render = (hide: string[], p: Page, w = withHide(hide)) =>
  H.renderIn(w, p.view, p.params as never, createElement(p.comp, p.props(world)));

/** The cadre duties are a function of their own: their pages say «υπηρεσία» when the soldiers' duties are closed. */
const cadreDutyPage = (p: Page) => p.view === 'cadre';

const CASES: [string, string[], ClosedWord[]][] = [
  ['Στελέχη', setupHide('cadre'), ['people', 'hkai', 'outs', 'weapons', 'hd']],
  ['Στρατιώτες', setupHide('people'), ['cadre']],
  ['Υπηρεσίες', setupHide('guard'), ['cadre', 'hkai', 'outs', 'weapons', 'hd']],
  ['Οπλισμό', setupHide('weapons'), ['cadre', 'guard', 'hkai', 'outs', 'records', 'hd']],
  ['only Υπηρεσίες closed', one('guard'), ['guard']],
  ['only Εξοδούχοι closed', one('outs'), ['outs']],
  ['only Οπλισμός closed', one('weapons'), ['weapons']],
  ['only ΗΚΑΙ closed', one('hkai'), ['hkai']],
  ['only Στελέχη closed', one('cadre'), ['cadre']],
];

/** Rule 6: why a man does not go out stays; so do «άδειασμα» of a seat and the requests page («Νέα αίτηση»). */
const STAYS = /(Κανονική|Τιμητική|Αναρρωτική) άδεια (ως|έως) [\d/]+|Σε άδεια[^\n]*|\d+ σε άδεια|άδειασμα|Νέα αίτηση/g;

describe('closed functions on the open pages', () => {
  it.each(CASES)('%s', (_name, hide, closed) => {
    const leaks = openPages(hide).flatMap((p) => {
      const words = cadreDutyPage(p) ? closed.filter((c) => c !== 'guard') : closed;
      return leaksOf(render(hide, p), withHide(hide).state, words).map((l) => p.name + ': ' + l.trim());
    });
    expect([...new Set(leaks)]).toEqual([]);
  });

  it('«Άδειες» closed: no leave is offered on the soldiers’ pages and the lists', () => {
    const hide = one('records.leave');
    const leaks = openPages(hide)
      // the cadre leave plan is a tab of its own («Στελέχη»), and «Δικαίωμα ΔΝ» is not a leave
      // the cadre leave plan is a tab of its own, and a stored leave request keeps its own words
      .filter((p) => p.view !== 'cadre' && !p.name.includes('"leave":'))
      .flatMap((p) =>
        textsOf(render(hide, p))
          .replace(STAYS, '')
          .split('\n')
          .filter((line) => /άδει|αίτησ/i.test(line))
          .map((l) => p.name + ': ' + l.trim()),
      );
    expect([...new Set(leaks)]).toEqual([]);
  });
});

/** Open `p`, press «Αποθήκευση» and return the commands that were sent. */
async function sent(hide: string[], p: Page) {
  const run = vi.fn(async (_cmd: unknown, _ok?: string | false) => null);
  const w = withHide(hide);
  const s = startSession(() => render(hide, p, { ...w, store: { ...w.store, run } }));
  s.render();
  s.press(/^Αποθήκευση/, { index: 0 });
  await settle();
  s.stop();
  expect(run, 'nothing was saved').toHaveBeenCalled();
  return run.mock.calls.map((c) => c[0]);
}

describe('a hidden field never changes what is saved', () => {
  const HIDDEN = one('hkai', 'weapons', 'guard', 'outs', 'cadre.duty');
  const request = (req: object) => page('records', RequestDialog, {}, 'req', { req, onClose: noop });
  const newLeave = { date: H.TODAY, pid: 1, leave: REQUEST.leave };

  it('a new leave with the ΗΚΑΙ closed sends the same command', async () => {
    const p = request(newLeave);
    expect(await sent(one('hkai'), p)).toEqual(await sent([], p));
  });

  it('a stored leave request goes back as it is', async () => {
    const stored = { ...REQUEST, leave: { ...REQUEST.leave, fromTime: '12:00', dest: 'Πάτρα' } };
    const p = request(stored);
    expect(await sent(HIDDEN, p)).toEqual(await sent([], p));
  });

  it('an edited service keeps the ΗΚΑΙ column, the weapon and who does it', async () => {
    const phase = world.state.settings.phase;
    const b = blocksOf(world.state.settings).find((x) => x.name && !x.hidden)!;
    const p = page('guard', EditBlockDialog, {}, undefined, {
      phase,
      b: { ...b, hkCol: 'ey', armed: true },
      onClose: noop,
      onDelete: noop,
      onCopy: noop,
    });
    expect(await sent(HIDDEN, p)).toEqual(await sent([], p));
  });
});

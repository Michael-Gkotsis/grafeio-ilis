// «Έντυπα», the Ημερήσια Διαταγή and the words of the «ΗΚΑΙ» with closed functions («Ρυθμίσεις › Λειτουργίες», step 4,
// part A): no tab, step or panel speaks about a closed function; a saved form keeps what it has; the paper is the same.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ReactElement } from 'react';
import * as H from './support/screens-harness';
import { settle, startSession, type Session } from './support/probe';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { HdTab } from '../src/renderer/widgets/hd';
import { HkColsCard, TypeColsCard } from '../src/renderer/features/hk-rows';
import { HkVehSwitch } from '../src/renderer/features/hk-veh-switch';
import { dayItems } from '../src/renderer/features/day-forms';
import { fnsNext, setupHide, STATUS_FNS } from '../src/renderer/shared/lib/functions';
import { formShown, kindShown, metricShown } from '../src/renderer/shared/lib/formShown';
import { colFn } from '../src/renderer/shared/lib/colFn';
import { thingCols } from '../src/core/tableview/things/catalogue';
import { fieldShown, shownPresets } from '../src/renderer/pages/reports/model/repShown';
import { dayPapers } from '../src/renderer/pages/reports/model/dayPapers';
import { editForm, newForm } from '../src/shared/repPage';
import type { Report, RepKind } from '../src/shared/reports';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const KINDS: RepKind[] = ['people', 'cadre', 'status', 'duty', 'weapon', 'wmove', 'blank'];

let world: H.World;
let base: Report;
beforeAll(async () => {
  H.installBrowserStubs();
  H.freezeClock();
  H.quietKnownWarnings();
  world = await H.makeWorld();
  base = world.state.settings.reports![0];
});

let session: Session | null = null;
afterEach(() => {
  session?.stop();
  session = null;
});

const formOf = (kind: RepKind): Report => ({
  ...base,
  id: 'f_' + kind,
  name: 'Ζ-' + kind,
  kind,
  pick: { from: 'all', mode: 'all' },
  daily: true,
});

/** The unit with a saved form of every kind and the given closed functions. */
const withHide = (hide: string[]): H.World => {
  const state = { ...world.state, settings: { ...world.state.settings, hide, reports: KINDS.map(formOf) } };
  return { ...world, state, boot: { ...world.boot, state }, store: { ...world.store, state } };
};

const open = (w: H.World, element: () => ReactElement, params: Record<string, unknown> = {}): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(w, 'reports', params, element()));
  return session;
};
const screen = () => createElement(ReportsScreen as never);
// a form reads its template after the first paint: the effects run, their promises settle, then the page is drawn
const draw = async (s: Session): Promise<string> => {
  s.render();
  s.flushEffects();
  await settle();
  s.render();
  s.flushEffects();
  await settle();
  return s.render();
};
const tryPress = (s: Session, re: RegExp): boolean => {
  if (!s.handlers('onClick', re).length) return false;
  s.press(re, { index: 0 });
  return true;
};

/** The three tabs of the list. */
async function listPages(w: H.World): Promise<string[]> {
  const out: string[] = [];
  for (const repTab of [undefined, 'ready', 'tpls']) out.push(await draw(open(w, screen, { repTab })));
  return out;
}

/** A new form from «start», every step to the end, with the lists and rows that open inside them. */
async function walk(w: H.World, start: RegExp): Promise<string[]> {
  const s = open(w, screen, newForm({}) as Record<string, unknown>);
  const out = [await draw(s)];
  if (!tryPress(s, start)) return out;
  out.push(await draw(s));
  for (let i = 0; i < 6; i++) {
    if (tryPress(s, /^\+ Πρόσθεσε (όρο|στήλη)/)) {
      out.push(await draw(s));
      if (!tryPress(s, /^‹ Πίσω σ/)) break;
      await draw(s);
    }
    if (!tryPress(s, /^Επόμενο/)) break;
    out.push(await draw(s));
  }
  return out;
}

/** Every start of a new form that is offered: the simple list, the blank table and the ready examples. */
const startsOf = (w: H.World): RegExp[] => [
  /^Απλή λίστα/,
  ...shownPresets(w.state.settings).map((p) => new RegExp('^' + p.name.replace(/[()]/g, '\\$&'))),
];

/** Every kind a new form offers, taken to the end. */
async function kindPages(w: H.World): Promise<string[]> {
  const all: string[] = [];
  for (const kind of KINDS.filter((k) => kindShown(w.state.settings, k))) {
    if (!formShown(w.state.settings, formOf(kind))) continue; // the list does not show it
    const s = open(w, screen, editForm(formOf(kind).id) as Record<string, unknown>);
    const out = [await draw(s)];
    for (const step of [/^Ποιους αφορά/, /^Ποιοι μπαίνουν/, /^Στήλες/, /^Η σελίδα/, /^Πού βγαίνει/]) {
      if (tryPress(s, step)) out.push(await draw(s));
      if (tryPress(s, /^\+ Πρόσθεσε (όρο|στήλη)/)) {
        out.push(await draw(s));
        tryPress(s, /^‹ Πίσω σ/);
      }
    }
    all.push(...out);
  }
  return all;
}

/** «+ Πίνακας με αριθμούς», its row open, with «Μόνο κάποιοι…». */
async function valPages(w: H.World): Promise<string[]> {
  const s = open(w, screen, newForm({}) as Record<string, unknown>);
  await draw(s);
  if (!tryPress(s, /^Απλή λίστα/)) return [];
  await draw(s);
  for (let i = 0; i < 3; i++) {
    tryPress(s, /^Επόμενο/);
    await draw(s);
  }
  tryPress(s, /^\+ Πίνακας με αριθμούς/);
  const out = [await draw(s)];
  tryPress(s, /^\(χωρίς κείμενο/);
  out.push(await draw(s));
  tryPress(s, /^Μόνο κάποιοι/);
  out.push(await draw(s));
  return out;
}

async function pages(w: H.World): Promise<string[]> {
  const out = await listPages(w);
  for (const re of startsOf(w)) out.push(...(await walk(w, re)));
  out.push(...(await kindPages(w)), ...(await valPages(w)));
  return out;
}

const close = (fns: string[]) => fnsNext({ hide: [] }, fns, true);

const CASES: [name: string, hide: () => string[], closed: ClosedWord[]][] = [
  ['Υπηρεσίες', () => close(['guard']), ['guard']],
  ['Εξοδούχοι', () => close(['outs']), ['outs']],
  ['Οπλισμός', () => close(['weapons']), ['weapons']],
  ['ΗΚΑΙ', () => close(['hkai']), ['hkai']],
  ['Καταστάσεις', () => close([...STATUS_FNS]), ['records']],
  ['Στελέχη κλειστά', () => close(['cadre']), ['cadre']],
  ['Στρατιώτες κλειστοί', () => close(['people', 'guard', 'outs', 'records.req']), ['people', 'guard', 'outs']],
  ['Ημερήσια Διαταγή', () => close(['hd']), ['hd']],
  ['ρύθμιση «Στελέχη»', () => setupHide('cadre'), ['people', 'guard', 'hkai', 'outs', 'weapons', 'hd']],
  ['ρύθμιση «Στρατιώτες»', () => setupHide('people'), ['cadre']],
];

// words of another function that only look like a closed one: a weapon goes «out», weapons «move», an «empty» table,
// «where to start», and the duty of a cadre member (part of «Στελέχη»)
const LOOKALIKE = /έξοδο όπλου|[Κκ]ινήσεις όπλων|κινήσεις όπλων|άδει[οα]ς? |άδειο|ξεκινήσεις|Υπηρεσία της μέρας/g;
// the columns of the cadre duties say «υπηρεσίες»; they follow their own function, so only their exact names pass
const cadreDutyNames = (w: H.World): string[] =>
  thingCols(w.state, 'cadre')
    .filter((c) => colFn(c)?.fn === 'cadre.duty')
    .map((c) => c.name)
    .sort((a, b) => b.length - a.length);
const leaksIn = (w: H.World, htmls: string[], closed: ClosedWord[]) => {
  const names = cadreDutyNames(w);
  const clean = (html: string) => names.reduce((h, n) => h.split(n).join('·'), html.replace(LOOKALIKE, '·'));
  return [...new Set(htmls.flatMap((html) => leaksOf(clean(html), w.state, closed)))];
};

describe('«Έντυπα» with a closed function', () => {
  it.each(CASES)('%s: no tab, step or list speaks about it', async (_name, hide, closed) => {
    const w = withHide(hide());
    expect(leaksIn(w, await pages(w), closed)).toEqual([]);
  });

  it('hides the forms of a closed kind from the list and the papers of the day, and keeps them saved', async () => {
    const w = withHide(close(['weapons']));
    const names = dayItems(w.state, H.TODAY, H.TOMORROW).map((i) => i.name);
    expect(names).toContain('Ζ-people');
    expect(names).not.toContain('Ζ-weapon');
    expect(names).not.toContain('Ζ-wmove');
    expect(textsOf(await draw(open(w, screen, { repTab: 'ready' })))).not.toMatch(/Ζ-weapon|Ζ-wmove/);
    expect(w.state.settings.reports).toHaveLength(KINDS.length);
  });

  it('shows everything again with both sides closed, as with no side limit', () => {
    const st = { hide: close(['people', 'cadre']) };
    expect(kindShown(st, 'people')).toBe(true);
    expect(kindShown(st, 'cadre')).toBe(true);
  });

  it('offers no count, column or paper row of a closed function', () => {
    const st = { hide: close(['outs', 'guard', 'hd']) };
    expect(metricShown(st, 'out.outs')).toBe(false);
    expect(metricShown(st, 'str.total')).toBe(true);
    expect(fieldShown(st, 'people', 'dn')).toBe(false);
    expect(fieldShown(st, 'duty', 'duty')).toBe(true);
    expect(formShown(st, formOf('duty'))).toBe(false);
    const rows = dayPapers(withHide(st.hide).state, H.TODAY, H.TOMORROW).map((r) => r.key);
    expect(rows).not.toContain('hd');
    expect(rows).not.toContain('froura');
    expect(rows).not.toContain('outs');
  });
});

describe('a saved form with a closed column', () => {
  const saved = (): Report => ({ ...formOf('people'), cols: [...base.cols], vals: undefined });
  const hidden = (hide: string[]) => {
    const state = { ...world.state, settings: { ...world.state.settings, hide, reports: [saved()] } };
    return { ...world, state, store: { ...world.store, state } };
  };

  it('keeps it when it is saved again: the same stored object as with everything open', async () => {
    const save = async (hide: string[]) => {
      const run = vi.fn(async () => true);
      const w = hidden(hide);
      const s = open({ ...w, store: { ...w.store, run: run as never } }, screen, editForm(saved().id) as never);
      await draw(s);
      s.press(/^Αποθήκευση$/, { index: 0 });
      await settle();
      const cmd = run.mock.calls[0] as unknown as [{ settings: { reports: Report[] } }];
      return cmd?.[0].settings.reports;
    };
    const all = await save([]);
    expect(all).toHaveLength(1);
    expect(await save(close(['weapons', 'guard', 'outs']))).toEqual(all);
  });

  it('asks main for the same paper', async () => {
    const send = async (hide: string[]) => {
      const spy = vi.spyOn(window.api, 'repRun');
      const s = open(hidden(hide), screen, { repTab: 'ready' });
      await draw(s);
      s.press(/^(Βγάλ|Φτιάξε|Εκτύπωση|Άνοιγμα)/, { index: 0 });
      await draw(s);
      s.press(/^(Βγάλ|Φτιάξε|Εκτύπωση)/, { index: 0 });
      await settle();
      const [report, , ids, day] = spy.mock.calls.at(-1) ?? [];
      spy.mockRestore();
      return { report, ids, day };
    };
    const all = await send([]);
    expect(all.report).toBeTruthy();
    expect(await send(close(['weapons', 'guard', 'outs']))).toEqual(all);
  });
});

describe('the Ημερήσια Διαταγή and the «ΗΚΑΙ» cards', () => {
  const hd = () => createElement(HdTab as never);
  it('says nothing of closed «Υπηρεσίες στελεχών», «Στελέχη» or «ΗΚΑΙ» in its page words', async () => {
    const w = withHide(close(['cadre', 'hkai']));
    const text = textsOf(await draw(open(w, hd)));
    expect(text).not.toMatch(/Υπηρεσίες στελεχών|από Στελέχη|ΗΚΑ[ΙΛΠ]|από τις υπηρεσίες/);
  });

  it('the columns card offers no leave kind and no status of a closed page', async () => {
    const w = withHide(close(['records.leave']));
    const text = textsOf(await draw(open(w, () => createElement(TypeColsCard as never))));
    expect(text).not.toMatch(/Είδη άδειας|Κανονική άδεια/);
    expect(textsOf(await draw(open(w, () => createElement(HkColsCard as never))))).not.toContain('Είδος άδειας');
  });

  it('the vehicles line goes with «ΗΚΑΙ»', async () => {
    const w = withHide(close(['hkai']));
    expect(textsOf(await draw(open(w, () => createElement(HkVehSwitch as never))))).not.toMatch(/ΗΚΑ/);
  });
});

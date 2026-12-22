// The ranks of 2027, PR 2, on the screen: the window «Νέοι βαθμοί 2027», the job of «Σήμερα», the line on the card, the
// words and checks. All names are invented.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import * as H from './support/screens-harness';
import { startSession } from './support/probe';
import { NewRanksDialog } from '../src/renderer/features/new-ranks/ui/NewRanksDialog';
import { RankNextRow } from '../src/renderer/features/new-ranks';
import {
  countsText,
  rankCommand,
  rankList,
  rankRows,
  saveLabel,
  saveWhy,
} from '../src/renderer/features/new-ranks/model/view';
import { ranksTask } from '../src/renderer/pages/today/model/ranksTask';
import { Select } from '../src/renderer/shared/ui';
import { newerActions } from '../src/renderer/app/paletteMore';
import type { Cadre } from '../src/core/model/cadreRecord';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});

const member = (id: string, rank: string, hk: string, more: Partial<Cadre> = {}): Cadre => ({
  id,
  rank,
  hk,
  last: 'ΔΟΚΙΜΗ' + id,
  first: 'ΑΛΦΑ',
  active: true,
  ...more,
});
const run = vi.fn(async () => ({}) as never);
const withCadre = (...cadreList: Cadre[]): H.World => {
  const people = world.state.people.map((p) => ({ ...p, origin: undefined }));
  const state = { ...world.state, people, cadreList };
  return { ...world, state, store: { ...world.store, state, run } };
};
const two = () =>
  withCadre(member('s1', 'ΑΝΘΣΤΗΣ', 'Ανθυπασπιστές'), member('s2', 'ΔΝΕΑΣ', 'Δεκανείς', { origin: 'ΕΠΟΠ' }));

describe('rows and words', () => {
  it('no category, no proposal; an ΕΠΟΠ starts as ΕΠΟΠ; the year brings the proposal and the ΗΚΑΙ row', () => {
    const s = two().state;
    const people = rankList(s);
    const none = rankRows(s, people, {});
    expect(none.map((r) => [r.cat, r.rank, r.status])).toEqual([
      ['', '', 'open'],
      ['epop', '', 'open'],
    ]);
    expect(saveWhy('2027-01-01', none)).toBe('Διάλεξε νέο βαθμό σε έναν τουλάχιστον');
    const rows = rankRows(s, people, { 'c:s1': { cat: 'perm', year: '2026' }, 'c:s2': { year: '2017' } });
    expect(rows[0]).toMatchObject({ rank: '', why: 'Το ΦΕΚ Β΄ 5690/2026 δεν έχει τη σειρά 2026', status: 'open' });
    expect(rows[1]).toMatchObject({ rank: 'ΛΧΙΑΣ Β΄', hk: 'Λοχίες', status: 'change', why: '' });
    expect(countsText(rows)).toBe('1 αλλάζει, 1 θέλει απάντηση');
    expect(rankCommand(rows, '2027-01-01')).toEqual({
      t: 'setNewRanks',
      from: '2027-01-01',
      rows: [{ who: 'c', id: 's2', rank: 'ΛΧΙΑΣ Β΄' }],
    });
  });
  it("ΕΜΘ keeps the rank; the user's pick wins; a planned rank stays out until touched", () => {
    const s = withCadre(
      member('s1', 'ΑΝΘΣΤΗΣ', 'Ανθυπασπιστές'),
      member('s2', 'ΑΛΧΙΑΣ', 'Αρχιλοχίες', { rankNext: { rank: 'ΑΛΧΙΑΣ Α΄', from: '2027-01-01' } }),
    ).state;
    const rows = rankRows(s, rankList(s), { 'c:s1': { cat: 'emth' } });
    expect(rows.map((r) => [r.rank, r.status])).toEqual([
      ['ΑΝΘΣΤΗΣ', 'keep'],
      ['ΑΛΧΙΑΣ Α΄', 'planned'],
    ]);
    expect(countsText(rows)).toBe('1 μένει όπως είναι, 1 έχει ήδη νέο βαθμό');
    expect(rankRows(s, rankList(s), { 'c:s1': { cat: 'emth', pick: '' } })[0].status).toBe('open');
  });
  it('the button says what it does', () => {
    expect(saveLabel('2027-01-01', '2026-12-22')).toBe('Αποθήκευση για 01/01/2027');
    expect(saveLabel('2027-01-01', '2027-01-03')).toBe('Αλλαγή βαθμών τώρα');
    expect(saveWhy('', [])).toBe('Λείπει: Ισχύουν από');
  });
});

describe('the window', () => {
  const open = (w: H.World) =>
    startSession(() =>
      H.renderIn(
        w,
        'cadre',
        { ranks: '1' },
        createElement(NewRanksDialog as ComponentType<{ onClose(): void }>, { onClose() {} }),
      ),
    );
  it('six columns, nothing chosen; a year proposes and only the button saves', () => {
    run.mockClear();
    const session = open(two());
    let html = session.render();
    for (const word of ['Νέοι βαθμοί 2027', 'Ισχύουν από', 'Στέλεχος', 'Τώρα', 'Κατηγορία', 'Σειρά ή έτος'])
      expect(html).toContain(word);
    expect(html).toContain('2 θέλουν απάντηση');
    session.type('2017', 'Έτος κατάταξης: ΔΟΚΙΜΗs2 ΑΛΦΑ');
    html = session.render();
    expect(html).toContain('ΛΧΙΑΣ Β΄');
    expect(html).toContain('1 αλλάζει, 1 θέλει απάντηση');
    expect(run).not.toHaveBeenCalled();
    session.press('Αποθήκευση για 01/01/2027');
    expect(run).toHaveBeenCalledWith(
      { t: 'setNewRanks', from: '2027-01-01', rows: [{ who: 'c', id: 's2', rank: 'ΛΧΙΑΣ Β΄' }] },
      false,
    );
    session.stop();
  });
  it('a rank can be picked by hand; «Δεν το χρειάζομαι» closes the question', () => {
    run.mockClear();
    const session = open(two());
    session.render();
    const rank = session
      .elements()
      .find((e) => e.type === Select && /^Νέος βαθμός/.test(String(e.props['aria-label'])));
    (rank!.props.onChange as (e: unknown) => void)({ target: { value: 'ΑΝΘΣΤΗΣ Α΄' } });
    expect(session.render()).toContain('1 αλλάζει');
    session.press('Δεν το χρειάζομαι');
    expect(run).toHaveBeenCalledWith({ t: 'setNewRanks', from: '', rows: [], off: true }, false);
    session.stop();
  });
  it('nobody with an old rank: one sentence, no table', () => {
    const html = open(withCadre(member('s1', 'ΙΛΧΟΣ', 'Ίλαρχοι'))).render();
    expect(html).toContain('Κανένα στέλεχος δεν έχει βαθμό από πριν από το 2027.');
    expect(html).not.toContain('<table');
  });
});

describe('«Σήμερα», the card and Ctrl+K', () => {
  it('one job with the number of people who wait; none when answered or closed', () => {
    const nav = { ...H.navOf('today'), go: vi.fn() };
    const s = two().state;
    const [job] = ranksTask(s, nav);
    expect([job.title, job.btn]).toEqual(['Νέοι βαθμοί 2027: 2 στελέχη', 'Άνοιξε']);
    job.fn();
    expect(nav.go).toHaveBeenCalledWith('cadre', { ranks: '1' });
    const one = { ...s, settings: { ...s.settings, rankAsk: { done: ['c:s1'] } } };
    expect(ranksTask(one, nav)[0].title).toBe('Νέοι βαθμοί 2027: 1 στέλεχος');
    expect(ranksTask({ ...s, settings: { ...s.settings, rankAsk: { off: true } } }, nav)).toEqual([]);
    expect(ranksTask(withCadre().state, nav)).toEqual([]);
  });
  it("the card says from when, with «Βγάλ' το»", () => {
    run.mockClear();
    const w = two();
    const props = { who: 'c', id: 's1', next: { rank: 'ΑΝΘΣΤΗΣ Α΄', from: '2027-01-01' } };
    const session = startSession(() =>
      H.renderIn(w, 'cadre', {}, createElement(RankNextRow as ComponentType<object>, props)),
    );
    expect(session.render()).toContain('Από 01/01/2027: ΑΝΘΣΤΗΣ Α΄');
    session.press("Βγάλ' το");
    expect(run).toHaveBeenCalledWith({ t: 'setNewRanks', from: '', rows: [{ who: 'c', id: 's1', rank: '' }] }, false);
    session.stop();
  });
  it('Ctrl+K opens the window on Στελέχη', () => {
    const got: unknown[] = [];
    newerActions(
      (t, _k, view, params) => (t.startsWith('Νέοι βαθμοί') ? got.push([view, params]) : 0) as never,
      (a) => a,
    );
    expect(got).toEqual([['cadre', { ranks: '1' }]]);
  });
});

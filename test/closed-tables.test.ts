// @vitest-environment jsdom
// «Αναλύσεις» with closed functions («Ρυθμίσεις › Λειτουργίες», step 4, part B): their views, columns and words do not
// show, and a saved view keeps what is closed.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { catalogueOf, readyViews, THINGS, thingCols, type TableDef, type ThingKey } from '../src/core/tableview';
import { colFn, defShown, viewShown, withClosed } from '../src/renderer/pages/tableview';
import { shownViews } from '../src/renderer/pages/tableview/model/shownViews';
import { colWords } from '../src/renderer/pages/tableview/model/shownWords';
import { listViews } from '../src/renderer/pages/tableview/model/savedViews';
import { fnsNext, setupHide } from '../src/renderer/shared/lib/functions';
import type { AppState } from '../src/shared/domain';
import { leaksOf, textsOf, type ClosedWord } from './support/leak';
import { $, $$, press, setUp, show, tearDown, tick } from './support/tableview-screen';
import { thingsWorld } from './support/tableview-things-world';

beforeAll(() => {
  setUp();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(tearDown);

const view = (id: string, def: TableDef) => ({ id, name: 'Δική ' + id, def, at: '2026-12-01', share: 'mine' as const });
const thingView = (of: ThingKey) =>
  view('v-' + of, {
    v: 1,
    row: { by: 'thing', of },
    cols: thingCols(thingsWorld(), of)
      .slice(0, 4)
      .map((c) => c.id),
    period: { k: 'month' },
  });

const MIXED: TableDef = {
  v: 1,
  row: { by: 'day' },
  cols: ['str.present', 'duty.men', 'cat.abs'],
  period: { k: 'month' },
  sort: { col: 'duty.men', dir: 'down' },
  bars: ['duty.men', 'str.present'],
};

/** The unit with a saved view of every thing and one of days. */
const world = (hide: string[]): AppState => {
  const s = thingsWorld();
  return {
    ...s,
    settings: { ...s.settings, hide },
    tableViews: [...(Object.keys(THINGS) as ThingKey[]).map(thingView), view('v-mixed', MIXED)],
  };
};

const pageViews = (s: AppState) =>
  shownViews(listViews({ own: s.tableViews ?? [], copy: [], desk: 'main', deskNames: {}, hasOffices: false }), s);

const closing = (...fns: string[]) => fnsNext({ hide: [] }, fns, true);

interface Case {
  name: string;
  hide: string[];
  words: readonly ClosedWord[];
  also?: RegExp;
}

const CASES: Case[] = [
  { name: 'guard', hide: closing('guard'), words: ['guard'] },
  { name: 'outs', hide: closing('outs'), words: ['outs'] },
  { name: 'weapons', hide: closing('weapons'), words: ['weapons'] },
  { name: 'hkai', hide: closing('hkai'), words: ['hkai'] },
  { name: 'records.leave', hide: closing('records.leave'), words: [], also: /άδει(?!ασμα)|αναρρωτικ/i },
  { name: 'records.med', hide: closing('records.med'), words: [], also: /ιατρικ|ΣΤΕΠ/ },
  { name: 'cadre', hide: closing('cadre'), words: ['cadre'] },
  { name: 'people', hide: closing('people', 'guard', 'outs', 'records.req'), words: ['people', 'guard', 'outs'] },
  { name: 'setup cadre', hide: setupHide('cadre'), words: ['people', 'guard', 'hkai', 'outs', 'weapons'] },
  { name: 'setup people', hide: setupHide('people'), words: ['cadre'] },
];

const TABS = ['rows', 'cols', 'filters', 'sort', 'period', 'compare'];

/** Every panel of the open view. */
async function walk(look: () => void) {
  look();
  for (const tab of TABS) {
    const tool = $(`.tv__tool[data-tool="${tab}"]`);
    if (!tool) continue;
    await press(tool);
    look();
    await press($(`.tv__tool[data-tool="${tab}"]`));
  }
}

describe('closed functions on the tables page', () => {
  it('every column of the catalogue and of every thing has a function', () => {
    const s = thingsWorld();
    const all = [...catalogueOf(s), ...(Object.keys(THINGS) as ThingKey[]).flatMap((of) => thingCols(s, of))];
    expect(all.filter((c) => !colFn(c)).map((c) => c.id)).toEqual([]);
  });

  it('with everything open nothing changes', () => {
    const s = world([]);
    for (const v of readyViews(true)) expect(defShown(s.settings, v.def)).toBe(v.def);
    for (const c of catalogueOf(s)) expect(colWords(s.settings, c)).toBe(c);
    expect(pageViews(s)).toHaveLength((s.tableViews?.length ?? 0) + 7);
  });

  it('a view goes when its lines, its filter or all its columns are closed', () => {
    const st = { hide: closing('guard') };
    expect(viewShown(st, { def: MIXED })).toBe(true);
    expect(defShown(st, MIXED)).toMatchObject({ cols: ['str.present', 'cat.abs'], bars: ['str.present'] });
    expect(defShown(st, MIXED).sort).toBeUndefined();
    expect(viewShown(st, { def: { ...MIXED, cols: ['duty.men'] } })).toBe(false);
    expect(viewShown(st, { def: { ...MIXED, rows: [[{ f: 'duty.men', op: 'min', v: 1 }]] } })).toBe(false);
    expect(viewShown(st, { def: { ...MIXED, row: { by: 'thing', of: 'seat' } } })).toBe(false);
    expect(viewShown({ hide: setupHide('cadre') }, { def: { ...MIXED, row: { by: 'person' } } })).toBe(false);
  });

  it('with only the cadre left the first ready view is a table of the cadre', () => {
    const ready = pageViews(world(setupHide('cadre'))).filter((v) => v.section === 'ready');
    expect(ready[0].def.cols.length).toBeGreaterThan(0);
  });

  it('writing over a view keeps the closed columns, sort and bars at their place', () => {
    const st = { hide: closing('guard') };
    const next = { ...defShown(st, MIXED), cols: ['cat.abs', 'str.present'] };
    const saved = withClosed(st, MIXED, next);
    expect(saved.cols).toEqual(['cat.abs', 'str.present', 'duty.men']);
    expect(saved.sort).toEqual(MIXED.sort);
    expect(saved.bars).toEqual(['str.present', 'duty.men']);
    expect(withClosed(st, MIXED, defShown(st, MIXED)).cols).toEqual(MIXED.cols);
  });

  it('«Αποθήκευση» on the page writes the view back with its closed column', async () => {
    const { sent } = await show({ tvw: 'v-mixed' }, world(closing('guard')));
    await press($('.tv__tool[data-tool="cols"]'));
    await press(tick('Απόντες'));
    await press($$('button').find((b) => b.textContent === 'Αποθήκευση'));
    const cmd = sent[0] as { t: string; view: { def: TableDef } };
    expect(cmd.t).toBe('saveView');
    expect(cmd.view.def.cols.slice(0, 2)).toEqual(['str.present', 'duty.men']);
    expect(cmd.view.def.sort).toEqual(MIXED.sort);
  });

  it.each(CASES)(
    '$name: no view, panel or window says it',
    async (c) => {
      const state = world(c.hide);
      const leaks = new Set<string>();
      let at = '';
      let data = false;
      const look = () => {
        const body = document.body.cloneNode(true) as HTMLElement;
        // the lines of a table of things are the records themselves (a holder's name, a status kind): not words of the page
        if (data) for (const t of body.querySelectorAll('.tv__t tbody')) t.remove();
        const html = body.innerHTML;
        const lines = leaksOf(html, state, c.words);
        if (c.also)
          lines.push(
            ...textsOf(html)
              .split('\n')
              .filter((line) => c.also!.test(line)),
          );
        for (const line of lines) {
          // «Άδειες» alone heads the request columns: a request asks for a leave
          if (line === 'Άδειες') continue;
          // the duties of the cadre are a function of their own: the cadre table keeps them while the cadre is open
          if (
            /^([^«]*στήλη )?(Υπηρεσίες|Τελευταία υπηρεσία)$/.test(line) &&
            /cadre|switch|new/.test(at) &&
            !c.words.includes('cadre')
          )
            continue;
          leaks.add(at + ' | ' + line);
        }
      };
      for (const v of pageViews(state)) {
        at = v.id;
        data = v.def.row.by === 'thing';
        await show({ tvw: v.id }, state);
        await walk(look);
        tearDown();
      }
      at = 'switch';
      // the first view stays behind the windows
      data = pageViews(state)[0]?.def.row.by === 'thing';
      await show({ tvs: '1' }, state);
      look();
      at = 'new';
      await press($$('button').find((b) => b.textContent === '+ Νέα προβολή'));
      look();
      for (let i = 0; i < $$('.tv__tile').length; i += 1) {
        await press($$('.tv__tile')[i]);
        look();
      }
      expect([...leaks]).toEqual([]);
    },
    60_000,
  );
});

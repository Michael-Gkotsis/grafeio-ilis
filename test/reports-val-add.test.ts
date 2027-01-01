// «+ Πρόσθεσε αριθμό» of «Πίνακας με αριθμούς»: the list of the measures, and the mark of a row an older version
// cannot count.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, useState } from 'react';
import { catalogueOf } from '../src/core/tableview';
import { dayMetricsOf } from '../src/core/reports/dayMetrics';
import { isMan } from '../src/core/reports/valueRows';
import type { ValueTable, VRow } from '../src/core/model/reportTypes';
import { addGroups, FOLD, pressChip } from '../src/renderer/pages/reports/model/valAdd';
import { useColsView } from '../src/renderer/pages/reports/model/useColsView';
import { MAX_ROWS } from '../src/renderer/pages/reports/model/valRows';
import { ValueTableEditor } from '../src/renderer/pages/reports/ui/values/ValueTableEditor';
import { colShown } from '../src/renderer/shared/lib/colFn';
import { metricShown } from '../src/renderer/shared/lib/formShown';
import { fnNext } from '../src/renderer/shared/lib/functions';
import type { AppState } from '../src/shared/domain';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { flat, textOfHtml } from './support/html';
import { startSession, type Session } from './support/probe';
import { thingsWorld } from './support/tableview-things-world';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let s: AppState;
let bw: BehaviourWorld;
// a slow CI machine needs more than the 10 s of a hook for this world
beforeAll(async () => {
  s = thingsWorld();
  bw = await loadWorld();
}, 60_000);

let session: Session | null = null;
let table: ValueTable;
afterEach(() => {
  session?.stop();
  session = null;
});

const row = (label: string, metric: string, more: Partial<VRow> = {}): VRow => ({
  label,
  expr: [{ sign: '+', metric }],
  ...more,
});
const tab = (rows: VRow[]): ValueTable => ({ id: 'v1', title: '', rows });

function Editor({ start }: { start: ValueTable }) {
  const [t, setT] = useState(start);
  const cv = useColsView('vals');
  table = t;
  return createElement(ValueTableEditor, {
    t,
    n: 1,
    set: (x: ValueTable) => setT(x),
    del: () => {},
    at: undefined,
    setAt: () => {},
    d: H.TODAY,
    cv,
  });
}
const draw = (x: Session): string => {
  x.render();
  x.flushEffects();
  return x.render();
};
const open = (start: ValueTable): Session => {
  session = startSession(() => H.renderIn(bw.world, 'reports', {}, createElement(Editor, { start })));
  draw(session);
  session.press('+ Πρόσθεσε αριθμό');
  draw(session);
  return session;
};
const text = (x: Session) => textOfHtml(flat(draw(x)));
const chips = (x: Session) =>
  [
    ...flat(draw(x)).matchAll(
      /<button type="button" class="ui-chip" aria-pressed="(true|false)"[^>]*>(.*?)<\/button>/g,
    ),
  ].map((m) => ({ name: textOfHtml(m[2]), on: m[1] === 'true' }));
const LEAVE = 'Στελέχη σε άδεια';

describe('the list «Πρόσθεσε αριθμό»', () => {
  it('takes the place of the rows, and a press adds the row with the name of the measure, then takes it out', () => {
    const x = open(tab([row('Α', 'str.total')]));
    expect(text(x)).toContain('‹ Πίσω στις γραμμές');
    expect(text(x)).not.toContain('Σβήσε τον πίνακα');
    x.press(LEAVE);
    expect(text(x)).toContain('Μπήκε η γραμμή «' + LEAVE + '».');
    expect(chips(x).find((c) => c.name === LEAVE)?.on).toBe(true);
    expect(table.rows[1]).toEqual({
      label: LEAVE,
      expr: [{ sign: '+', metric: 'x:cadre.leave' }],
      man: '',
      calc: true,
    });
    x.press(LEAVE);
    draw(x);
    expect(table.rows.map((r) => r.label)).toEqual(['Α']);
    expect(chips(x).find((c) => c.name === LEAVE)?.on).toBe(false);
  });

  it('an old measure gets no mark', () => {
    const t = tab([]);
    const chip = addGroups(s, t, '', [])[0].chips[0];
    expect(chip.id).toBe('str.total');
    expect(pressChip(t, chip)!.t.rows[0]).toEqual(row(chip.name, 'str.total'));
  });

  it('searches with no accents, and folds a long family after ' + FOLD, () => {
    const found = addGroups(s, tab([]), 'οχημα', []).flatMap((g) => g.chips);
    expect(found.some((c) => c.id === 'x:veh.all')).toBe(true);
    const ranks = (list: ReturnType<typeof addGroups>) =>
      list.flatMap((g) => g.chips).filter((c) => c.id.startsWith('x:cadre.rk:')).length;
    const all = dayMetricsOf(s).filter((m) => m.id.startsWith('x:cadre.rk:')).length;
    const closed = addGroups(s, tab([]), '', []);
    expect(all).toBeGreaterThan(FOLD);
    expect(ranks(closed)).toBe(FOLD);
    const cadre = closed.find((g) => g.chips.some((c) => c.id.startsWith('x:cadre.rk:')))!;
    expect(cadre.more).toBeGreaterThan(0);
    expect(ranks(addGroups(s, tab([]), '', [cadre.key]))).toBe(all);
  });

  it('keeps a row that has the user’s own text, and says why', () => {
    const x = open(tab([row('Δικό μου', 'x:cadre.leave', { man: '', calc: true })]));
    x.press(LEAVE);
    draw(x);
    expect(table.rows).toHaveLength(1);
    expect(flat(draw(x))).toContain('Η γραμμή έχει δικό σου κείμενο');
  });

  it('a row with a filter, a percentage or two measures does not press the chip', () => {
    const rows = [
      row('α', 'str.total', { percentOf: [{ sign: '+', metric: 'str.total' }] }),
      { label: 'β', expr: [{ sign: '+' as const, metric: 'str.total', filter: { room: 1 } }] },
      row('γ', 'str.total', { man: '7' }),
    ];
    expect(addGroups(s, tab(rows), '', [])[0].chips[0].pressed).toBe(false);
  });

  it('«Δικός μου υπολογισμός» adds the row of today and opens it', () => {
    const x = open(tab([row('Α', 'str.total')]));
    x.press('Δικός μου υπολογισμός');
    draw(x);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[1]).toEqual(row('', 'str.total'));
    const out = flat(draw(x));
    expect(out).toContain('aria-label="Κείμενο της γραμμής 2"');
  });

  it('a row of a new measure that becomes «Τον γράφω εγώ» loses the mark, and gets it back', () => {
    const x = open(tab([]));
    x.press(LEAVE);
    x.press('‹ Πίσω στις γραμμές');
    draw(x);
    x.press(new RegExp('^' + LEAVE));
    draw(x);
    x.press('Τον γράφω εγώ');
    draw(x);
    expect(isMan(table.rows[0])).toBe(true);
    expect(table.rows[0]).toMatchObject({ man: '' });
    expect(table.rows[0]).not.toHaveProperty('calc');
    x.press('Τον μετρά η εφαρμογή');
    draw(x);
    expect(table.rows[0]).toMatchObject({ man: '', calc: true });
  });

  it('closes the other chips at ' + MAX_ROWS + ' rows', () => {
    const x = open(tab(Array.from({ length: MAX_ROWS }, () => row('Α', 'str.present'))));
    const out = flat(draw(x));
    expect(out).toContain('Δεν χωράει άλλη.');
    expect(out).toMatch(/class="ui-chip" aria-pressed="false"[^>]*disabled/);
    expect(pressChip(table, addGroups(s, table, '', [])[0].chips[0])).toBeNull();
  });

  it('follows the closed functions by the rules of the columns of «Αναλύσεις»', () => {
    const cols = new Map(catalogueOf(s).map((c) => [c.id, c]));
    const FNS = ['people', 'cadre', 'guard', 'outs', 'weapons', 'vehicles', 'hkai', 'ends', 'strength', 'notes'];
    for (const fn of [...FNS, 'records.leave', 'records.pun', 'records.med']) {
      const st = { ...s.settings, hide: fnNext(s.settings, fn, true) };
      for (const m of dayMetricsOf(s)) {
        expect([fn, m.id, metricShown(st, m.id)]).toEqual([fn, m.id, colShown(st, cols.get(m.id.slice(2))!)]);
      }
    }
    const off = { ...s.settings, hide: fnNext(s.settings, 'vehicles', true) };
    const ids = (t: ValueTable) =>
      addGroups({ ...s, settings: off }, t, '', []).flatMap((g) => g.chips.map((c) => c.id));
    expect(ids(tab([]))).not.toContain('x:veh.all');
    expect(ids(tab([row('Οχήματα', 'x:veh.all')]))).toContain('x:veh.all');
  });
});

// «Από ποια γραφεία» on the screens of «Έντυπα»: who sees it, what a tick writes, the column «Γραφείο», the words, a
// late answer, the two choices of people, a table of all offices from «Αναλύσεις» and the line of a second desk.
// Only made-up names.
import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { OrgFile } from '../src/core/org';
import { DESK_LINE } from '../src/core/reports/officeTypes';
import { pickText } from '../src/core/reports/picks';
import { readRec, type RecDef } from '../src/core/reports/recShape';
import { newRec, recCols } from '../src/core/reports/recTable';
import { officeAnswers } from '../src/main/features/reports/officeAnswers';
import { repOfficesOf } from '../src/main/features/reports/repOffices';
import {
  cameWords,
  choose,
  officeSay,
  rowNames,
  storedSay,
  ticked,
  toggle,
  withOfficeCol,
  withOffices,
} from '../src/renderer/pages/reports/model/recOffices';
import { askLater, officeRowsOf, WAIT } from '../src/renderer/pages/reports/model/useOfficeRows';
import { NO_OFFICE } from '../src/renderer/pages/reports/model/flow';
import { tableWord } from '../src/renderer/pages/reports/model/anaWords';
import { StepKind } from '../src/renderer/pages/reports/ui/steps/StepKind';
import { formClosed, formScope } from '../src/renderer/pages/tableview/model/toForm';
import { manyOffices, StoreCtx } from '../src/renderer/shared/model';
import { repOfficesMock } from '../src/renderer/shared/api/repOfficesMock';
import type { RepOffice } from '../src/shared/ipc/repOffices';
import { emptyState } from '../src/shared/domain';
import { recForm, col, TODAY } from './support/rec-paper';

const dir = await vi.hoisted(async () => {
  const [f, o, p] = [await import('fs'), await import('os'), await import('path')];
  return f.mkdtempSync(p.join(o.tmpdir(), 'ilh-rec-offs-'));
});
vi.mock('../src/main/app/paths', () => ({ DATA: dir }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const org: OrgFile = {
  self: { id: 'u', level: 'unit', name: 'Μονάδα Δοκιμής' },
  remindDays: 1,
  children: [
    { id: 'c1', level: 'company', name: '1ος Λόχος' },
    { id: 'c2', level: 'company', name: '2ος Λόχος' },
  ],
};
const ALL: RepOffice[] = [
  { id: 'u', name: 'Μονάδα Δοκιμής', depth: 0, n: 2, self: true },
  { id: 'c1', name: '1ος Λόχος', depth: 1, n: 3, at: TODAY, time: '08:10' },
  { id: 'c2', name: '2ος Λόχος', depth: 1, n: 0, why: 'noPack' },
];

describe('who sees «Από ποια γραφεία»', () => {
  it('only an office with offices below, on the main desk', () => {
    expect(manyOffices(org)).toBe(true);
    expect(manyOffices({ ...org, children: [] })).toBe(false);
    expect(
      manyOffices({
        ...org,
        desks: [
          { id: 'main', name: 'Α' },
          { id: 'x', name: 'Β' },
        ],
        desk: 'x',
      }),
    ).toBe(false);
    expect(manyOffices(null)).toBe(false);
  });
});

describe('what a tick writes', () => {
  const rec: RecDef = { v: 1, of: 'vehicle', period: { k: 'today' } };
  it('the first other office makes v 2; back to the own office is the shape of before', () => {
    expect([...ticked(undefined, ALL)]).toEqual(['u']);
    const one = toggle(undefined, ALL, 'c1');
    expect(one).toEqual({ ids: ['u', 'c1'] });
    const two = withOffices(rec, one);
    expect(two.v).toBe(2);
    expect(readRec(two)).toEqual(two);
    expect(withOffices(two, toggle(one, ALL, 'c1'))).toEqual(rec);
  });
  it('every office ticked means «all»; none ticked is kept as an empty list', () => {
    expect(toggle({ ids: ['u', 'c1'] }, ALL, 'c2')).toEqual({});
    expect(choose(new Set(), ALL, true)).toEqual({ ids: [], each: true });
    expect(toggle({ each: true }, ALL, 'c1')).toEqual({ ids: ['u', 'c2'], each: true });
  });
});

describe('the column «Γραφείο»', () => {
  const cols = [
    { f: 'aa', h: 'Α/Α', w: 'auto' as const },
    { f: 'x:veh.plate', h: 'ΠΙΝΑΚΙΔΑ', w: 'auto' as const },
  ];
  it('is put after Α/Α for one table and taken back when the app put it', () => {
    const put = withOfficeCol(cols, undefined, {});
    expect(put.map((c) => c.f)).toEqual(['aa', 'x:office', 'x:veh.plate']);
    expect(withOfficeCol(put, {}, { each: true })).toEqual(cols);
    expect(withOfficeCol(put, {}, undefined)).toEqual(cols);
    expect(withOfficeCol(put, {}, { ids: ['c1'] })).toBe(put);
  });
  it('stays when the user renamed or moved it', () => {
    const [aa, off, plate] = withOfficeCol(cols, undefined, {});
    const renamed = [aa, { ...off, h: 'ΛΟΧΟΣ' }, plate];
    expect(withOfficeCol(renamed, {}, undefined)).toBe(renamed);
    const moved = [aa, plate, off];
    expect(withOfficeCol(moved, {}, { each: true })).toBe(moved);
    expect(withOfficeCol(moved, { each: true }, {})).toBe(moved);
  });
});

describe('the words', () => {
  it('say from how many offices with data, and for each how new', () => {
    expect(officeSay('vehicle', {}, ALL)).toBe('Τα οχήματα από 2 γραφεία');
    expect(cameWords('vehicle', ALL[0], TODAY)).toBe('2 οχήματα');
    expect(cameWords('vehicle', ALL[1], TODAY)).toBe('3 · στοιχεία από σήμερα 08:10');
    expect(cameWords('vehicle', { ...ALL[1], at: '2026-12-05' }, TODAY)).toBe('3 · στοιχεία από 05/12');
    expect(cameWords('vehicle', ALL[2], TODAY)).toBe('δεν έχει στείλει στοιχεία');
    expect(rowNames([{ name: 'ΕΣ-1', office: '1ος Λόχος' }])).toEqual(['ΕΣ-1 · 1ος Λόχος']);
    expect(storedSay({ ids: ['c1'] }, org)).toBe('Οι γραμμές βγαίνουν από τα γραφεία που είχαν διαλεχτεί: 1ος Λόχος.');
  });
  it('no rows before the answer, and none of its own for a table of one office', () => {
    const rec: RecDef = { v: 2, of: 'vehicle', period: { k: 'today' }, offices: {} };
    expect(officeRowsOf(rec, undefined)).toBeNull();
    expect(officeRowsOf({ ...rec, v: 1, offices: undefined }, undefined)).toBeUndefined();
    expect(NO_OFFICE).toContain('τουλάχιστον ένα γραφείο');
  });
});

describe('asking main', () => {
  it('waits, and an answer that comes after a newer question is dropped', async () => {
    vi.useFakeTimers();
    const answers: ((v: unknown) => void)[] = [];
    const repOffices = vi.fn(() => new Promise((done) => answers.push(done)));
    vi.stubGlobal('window', { api: { repOffices } });
    const tables = [
      { rec: { v: 2, of: 'vehicle', period: { k: 'today' }, offices: {} } as RecDef, tday: undefined },
      null,
    ];
    const got = vi.fn();
    const stop = askLater(tables, TODAY, WAIT, got);
    await vi.advanceTimersByTimeAsync(WAIT - 1);
    expect(repOffices).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    stop();
    askLater(tables, TODAY, 0, got);
    await vi.advanceTimersByTimeAsync(0);
    answers[1]({ ok: true, offices: [], rows: [] });
    answers[0]({ ok: false, error: 'παλιό' });
    await vi.advanceTimersByTimeAsync(0);
    expect(got).toHaveBeenCalledTimes(1);
    expect(got.mock.calls[0][0][0]).toEqual({ of: 'vehicle', got: { ok: true, offices: [], rows: [] } });
  });
});

describe('people of many offices', () => {
  const tiles = (many: boolean): string =>
    renderToStaticMarkup(
      createElement(
        StoreCtx.Provider,
        { value: { state: emptyState(), today: TODAY } as never },
        createElement(StepKind, {
          kind: 'cadre',
          mode: 'build',
          many,
          of: 'cadre',
          offices: many,
          counts: () => ({}),
        } as never),
      ),
    );
  it('two more choices under «Άτομα», only for an office with offices below', () => {
    const out = tiles(true);
    expect(out).toContain('Στρατιώτες από πολλά γραφεία');
    expect(out).toContain('Στελέχη από πολλά γραφεία');
    expect(tiles(false)).not.toContain('πολλά γραφεία');
  });
  it('the table opens with «Γραφείο», the rank and the name', () => {
    expect(readRec(newRec('soldier', true))?.offices).toEqual({});
    for (const of of ['soldier', 'cadre'] as const)
      expect(recCols(emptyState(), of, true).map((c) => c.f)).toEqual(
        expect.arrayContaining(['aa', 'x:office', 'x:label']),
      );
  });
});

describe('a table of all offices from «Αναλύσεις»', () => {
  const m = (scope: string, every?: true) => ({ scope, view: { every } }) as never;
  const shown = { def: { row: { by: 'group' } } } as never;
  it('opens for all offices and for one with those under it; one office stays closed', () => {
    const all = 'Όλη η Μονάδα';
    expect(formClosed(m('own', true), shown, all)).toBe('');
    expect(formClosed(m('ALL'), shown, all)).toBe('');
    expect(formClosed(m('sub:c1'), shown, all)).toBe('');
    expect(formClosed(m('c1'), shown, all)).toBe('Άνοιξε «Όλη η Μονάδα» ή το δικό σου γραφείο');
    expect(formScope(m('own', true))).toBe('ALL');
    expect(formScope(m('sub:c1'))).toBe('sub:c1');
    expect(formScope(m('own'))).toBeUndefined();
  });
  it('a company sees the reason of before', () => {
    expect(formClosed(m('own', true), shown)).toBe('Σε έντυπο μπαίνει μόνο ο πίνακας του γραφείου σου');
  });
});

describe('a desk that is not the main one', () => {
  it('says where the data of the offices are, in the numbers of the screen', async () => {
    const desks = [
      { id: 'main', name: 'Α' },
      { id: 'x', name: 'Β' },
    ];
    fs.writeFileSync(path.join(dir, 'org.json'), JSON.stringify({ ...org, desks, desk: 'x' }));
    const s = emptyState();
    const clock = { today: TODAY, now: 600 };
    const rec: RecDef = { v: 2, of: 'vehicle', period: { k: 'today' }, offices: {} };
    const form = recForm(rec, { cols: [{ c: 1, ...col('label') }] });
    expect((await officeAnswers(s, form, TODAY, clock))?.away).toBe(true);
    expect(await repOfficesOf(s, rec, undefined, TODAY, clock)).toEqual({ ok: false, error: DESK_LINE });
  });
});

describe('the browser mode', () => {
  it('gives the offices of the fake tree and the rows of the chosen ones', async () => {
    const got = await repOfficesMock.repOffices({ v: 1, of: 'vehicle', period: { k: 'today' } }, undefined, TODAY);
    expect(got.ok && got.offices.length > 0).toBe(true);
  });
});

describe('the words of the form about its offices', () => {
  const say = (offices?: RecDef['offices']) =>
    pickText(
      recForm({ v: 2, of: 'vehicle', period: { k: 'today' }, ...(offices ? { offices } : {}) }, { cols: [] }),
      emptyState(),
    );
  it('the summary and the kind name them only when there is a choice', () => {
    expect(say()).toBe('Όλα τα οχήματα');
    expect(say({})).toBe('Όλα τα οχήματα, από όλα τα γραφεία');
    expect(say({ ids: ['u', 'c1'] })).toBe('Όλα τα οχήματα, από 2 γραφεία');
    expect(tableWord('blank', undefined, newRec('soldier', true))).toBe('Στρατιώτες από πολλά γραφεία');
    expect(tableWord('blank', undefined, newRec('vehicle'))).toBe('Οχήματα');
  });
});

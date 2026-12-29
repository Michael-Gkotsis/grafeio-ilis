// L6.3: the screen words and rules of an office with NO app: the dialog checks, the row of «Ανταλλαγή», the cells, the choices of
// «κοινές ρυθμίσεις», the Δυναμολόγιο ανά λόχο list and the form dialog's range words.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { OrgFile } from '../src/core/org';
import { formDefaultRange } from '../src/core/org';
import {
  addProblem,
  cameWords,
  rangeLine,
  rangeProblem,
  NOAPP_INTRO,
} from '../src/renderer/features/noapp-office/model/view';
import { childCells, exchangeLines } from '../src/renderer/pages/exchange';
import { OfficeTable } from '../src/renderer/pages/exchange/ui/OfficeTable';
import { childChoices } from '../src/renderer/pages/exchange/model/common';
import { eachRows } from '../src/renderer/pages/unit-today/model/rosterEachView';

const org: OrgFile = {
  self: { id: 'u', level: 'unit', name: 'Μονάδα' },
  children: [
    {
      id: 'c1',
      level: 'company',
      name: '1ος Λόχος',
      last: { at: '2026-12-09T08:00:00', file: 'a.gil' },
      seq: { base: 'b', n: 2 },
    },
    {
      id: 'n1',
      level: 'company',
      name: 'Φυλάκιο',
      noApp: true,
      last: { at: '2026-12-10T10:05:00', file: 'f.xlsx', form: true },
    },
  ],
  remindDays: 1,
};
const rows = org.children.map((office) => ({ office, row: null, last: office.last, fresh: { ok: true as const } }));

describe('the dialog', () => {
  it('says what it is for', () => {
    expect(NOAPP_INTRO).toBe(
      'Για ένα γραφείο που δουλεύει ακόμα μόνο σε Excel. Του στέλνεις ένα έντυπο Excel, γράφει τα νούμερα κάθε μέρας και σου το στέλνει πίσω.',
    );
  });
  it('refuses an empty name and a twin name (any case)', () => {
    expect(addProblem(org, '   ')).toBeTruthy();
    expect(addProblem(org, ' φυλάκιο ')).toBe('Υπάρχει ήδη γραφείο με αυτό το όνομα.');
    expect(addProblem(org, 'Άλλο Φυλάκιο')).toBeNull();
  });
});

describe('the form dialog', () => {
  it('starts with the last 7 days up to today and counts them', () => {
    const r = formDefaultRange('2026-12-10');
    expect(r).toEqual({ from: '2026-12-04', until: '2026-12-10' });
    expect(rangeLine(r.from, r.until)).toBe('7 μέρες');
    expect(rangeLine('2026-12-10', '2026-12-10')).toBe('1 μέρα');
  });
  it('refuses more than 62 days and a wrong order', () => {
    expect(rangeProblem('2026-09-01', '2026-12-10')).toMatch(/62/);
    expect(rangeProblem('2026-12-10', '2026-12-01')).toBeTruthy();
    expect(rangeProblem('2026-12-04', '2026-12-10')).toBeNull();
  });
});

describe('the row in «Ανταλλαγή»', () => {
  it('«από Excel dd/mm HH:MM», nothing went out, nothing waits', () => {
    expect(cameWords('2026-12-10T10:05:00')).toBe('από Excel 10/12 10:05');
    const c = childCells(org.children[1], rows[1]);
    expect(c.came.chip?.text).toBe('από Excel 10/12 10:05');
    expect(c.went.main).toBe('—');
    expect(c.waits.main).toBe('—');
  });
  it('the line has no answer, no orders cell, no duties cell, and is marked', () => {
    const lines = exchangeLines(org, rows);
    const n = lines.find((l) => l.id === 'n1')!;
    expect(n).toMatchObject({ answerable: false, noApp: true });
    expect(n.orders).toBeUndefined();
    expect(n.ext).toBeUndefined();
    expect(lines.find((l) => l.id === 'c1')!.noApp).toBeUndefined();
  });
  it('the table shows the mark and «Φτιάξε το Excel…» only for that row', () => {
    const html = renderToStaticMarkup(
      createElement(OfficeTable, { lines: exchangeLines(org, rows), onForm: () => {} } as never),
    );
    expect(html).toContain('χωρίς εφαρμογή');
    expect(html.match(/Φτιάξε το Excel…/g)).toHaveLength(1);
  });
});

describe('other lists skip it quietly', () => {
  it('the order choices turn it off with a reason; the Δυναμολόγιο ανά λόχο list has no row for it', () => {
    const ch = childChoices(org).find((c) => c.id === 'n1')!;
    expect(ch).toMatchObject({ off: true, why: 'Δεν έχει εφαρμογή' });
    expect(eachRows(rows).map((r) => r.id)).toEqual(['c1']);
  });
});

// Found by use (L6.3 review): a unit whose only offices below send Excel numbers could not open «Όλη η Μονάδα», and the row
// of such an office had «Άνοιξε ›» to a copy that does not exist.
describe('L6.3 «Όλη η Μονάδα» with an office with no app', () => {
  it('scopePlan keeps the office with numbers apart from the copies', async () => {
    const { scopePlan, ALL } = await import('../src/renderer/app/scopeModel');
    const p = scopePlan(org, ALL);
    expect(p.joined.map((o) => o.id)).toEqual(['c1']);
    expect(p.numbers?.map((o) => o.id)).toEqual(['n1']);
    const only: OrgFile = { ...org, children: [org.children[1]] };
    const q = scopePlan(only, ALL);
    expect(q.joined).toEqual([]);
    expect(q.numbers?.map((o) => o.id)).toEqual(['n1']);
    // an office with no app that sent nothing yet gives no numbers
    const none: OrgFile = { ...org, children: [{ ...org.children[1], last: undefined }] };
    expect(scopePlan(none, ALL).numbers).toEqual([]);
  });
  it('«Σήμερα» shows «—» for the soldiers and cadre of an office with no app and does not open it', async () => {
    const { closedOffices, noSplitNote, todayCells } = await import('../src/renderer/pages/unit-today/model/view');
    expect([...closedOffices(rows)]).toEqual(['n1']);
    expect(todayCells(rows, new Map()).get('n1')?.slice(0, 2)).toEqual(['—', '—']);
    expect(noSplitNote(rows)).toBeUndefined(); // no numbers came for the day: it is not in the total
    const row = { total: 9, apo: 1, kol: 0, avail: 8, guardsN: 0 };
    expect(noSplitNote(rows.map((r) => ({ ...r, row })))).toBe('Στρατιώτες και στελέχη χωρίς: Φυλάκιο');
  });
});

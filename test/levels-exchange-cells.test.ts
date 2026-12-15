// L2.8: the cells of «Ανταλλαγή» (unit and company rows), the card «Προς τη Μονάδα» in its three states, and the render of the table.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { NextPack, OrgFile } from '../src/core/org';
import { exchangeLines, folderNote, childCells, parentCells } from '../src/renderer/pages/exchange';
import { OfficeTable } from '../src/renderer/pages/exchange/ui/OfficeTable';
import { TakeLines } from '../src/renderer/pages/exchange/ui/TakeLines';
import { ToParentCard } from '../src/renderer/pages/today/ui/ToParentCard';
import { cardWords } from '../src/renderer/pages/today/model/orgTask';

const unit: OrgFile = {
  self: { id: 'u', level: 'unit', name: 'Μονάδα' },
  children: [
    {
      id: 'c1',
      level: 'company',
      name: '1ος Λόχος',
      last: { at: '2026-12-11T08:10', file: 'a.gil', rows: 23 },
      seq: { base: 'b', n: 9 },
      answered: { at: '2026-12-11T08:30:00', place: 'folder', base: 'b', n: 9 },
    },
    {
      id: 'c2',
      level: 'company',
      name: '2ος Λόχος',
      last: { at: '2026-12-11T07:55', file: 'b.gil', full: true },
      seq: { base: 'b', n: 3 },
    },
    { id: 'c3', level: 'company', name: '3ος Λόχος', last: { at: '2026-12-05T18:20', file: 'c.gil', rows: 1 } },
    { id: 'c4', level: 'company', name: 'Διοίκησης', last: { at: '2026-12-09T09:00', file: 'd.gil' }, needFull: true },
  ],
  remindDays: 1,
};
const late = { ok: false as const, late: 6 };
const rows = unit.children.map((office, i) => ({
  office,
  row: null,
  last: office.last,
  fresh: i === 2 ? late : { ok: true as const },
}));

describe('unit rows', () => {
  const [c1, c2, c3, c4] = unit.children.map((c, i) => childCells(c, rows[i]));
  it('came: time chip + what it was + how late', () => {
    expect(c1.came).toEqual({ chip: { tone: 'ok', text: '11/12 08:10' }, small: '23 αλλαγές' });
    expect(c2.came).toEqual({ chip: { tone: 'ok', text: '11/12 07:55' }, small: 'πλήρες πακέτο' });
    expect(c3.came).toEqual({ chip: { tone: 'warn', text: '05/12 18:20' }, small: '1 αλλαγή · 6 μέρες πίσω' });
    expect(c4.came).toEqual({ chip: { tone: 'bad', text: 'δεν ταιριάζει' }, small: 'κράτησα το αντίγραφο της 09/12' });
    expect(childCells({ id: 'x', level: 'company', name: 'x' }).came.chip).toEqual({ tone: 'bad', text: 'ποτέ' });
  });
  it('went: the last answer and where it went, or not yet', () => {
    expect(c1.went).toEqual({ main: '11/12 08:30 · απάντηση', small: 'μέσω κοινού φακέλου' });
    expect(c2.went).toEqual({ main: 'δεν έφυγε ακόμα' });
    const usb = childCells({ ...unit.children[0], answered: { at: '2026-12-12T10:00:00', place: 'usb' } });
    expect(usb.went.small).toBe('USB');
    expect(childCells({ ...unit.children[0], answered: { at: '2026-12-12T10:00:00', place: 'file' } }).went.small).toBe(
      'αρχείο',
    );
  });
  it('waits: nothing, one answer, a full package', () => {
    expect(c1.waits).toEqual({ main: 'τίποτα' });
    expect(c2.waits).toEqual({ main: '1 απάντηση' });
    expect(c3.waits).toEqual({ main: 'τίποτα' });
    expect(c4.waits).toEqual({ chip: { tone: 'warn', text: 'ζητά πλήρες πακέτο' } });
  });
  it('a line is answerable only when the company sent a position', () => {
    const l = exchangeLines(unit, rows);
    expect(l.map((x) => x.answerable)).toEqual([true, true, false, true]);
  });
});

describe('the company row', () => {
  const co: OrgFile = {
    self: { id: 'c', level: 'company', name: '1ος' },
    parent: { id: 'm', level: 'unit', name: 'Μονάδα Δοκιμής' },
    children: [],
    remindDays: 1,
    sent: { at: '2026-12-11T08:05:00', to: 'm', seq: { base: 'b', n: 8 }, rows: 23 },
  };
  const next: NextPack = { kind: 'changes', rows: 4, since: '2026-12-11T08:05:00', kb: 3 };
  it('confirmed: «η Μονάδα το πήρε ✓»; not answered: warn', () => {
    const ok = parentCells({ ...co, acked: { base: 'b', n: 8 }, ackedAt: '2026-12-11T08:11:00' }, next);
    expect(ok.went).toEqual({
      main: '11/12 08:05',
      small: '23 αλλαγές',
      chip: { tone: 'ok', text: 'η Μονάδα το πήρε\u00a0✓' },
    });
    expect(ok.came).toEqual({ main: '11/12 08:11 · απάντηση', small: undefined });
    expect(ok.waits).toEqual({ main: '4 αλλαγές από 11/12 08:05' });
    const no = parentCells(co, next);
    expect(no.went.chip).toEqual({ tone: 'warn', text: 'η Μονάδα δεν απάντησε ακόμα' });
    expect(no.came).toEqual({ main: 'τίποτα ακόμα' });
  });
  it('full package sent, the office above asked for one, nothing sent', () => {
    expect(parentCells({ ...co, sent: { ...co.sent!, rows: undefined, full: true } }, null).went.small).toBe(
      'πλήρες πακέτο',
    );
    expect(parentCells({ ...co, askedFull: true, ackedAt: '2026-12-11T08:11:00' }, null).came.small).toBe(
      'ζήτησε πλήρες πακέτο',
    );
    expect(parentCells({ ...co, sent: undefined }, { kind: 'full', why: 'first' }).went).toEqual({
      main: 'δεν έφυγε ακόμα',
    });
    expect(parentCells(co, { kind: 'full', why: 'first' }).waits).toEqual({ main: 'πλήρες πακέτο' });
  });
  it('the folder card line', () => {
    expect(folderNote(true)).toBe('ελέγχεται κάθε 5 λεπτά · οι απαντήσεις φεύγουν μόνες τους');
    expect(folderNote(false)).toBe('ελέγχεται κάθε 5 λεπτά');
  });
  it('renders the table of a company: «Έφυγε» first, the chip and «Στείλε…» on the parent row only', () => {
    const lines = exchangeLines(co, [], next);
    const html = renderToStaticMarkup(
      createElement(OfficeTable, { lines, wentFirst: true, onSend: () => {}, onAnswer: () => {} }),
    );
    expect(html.indexOf('Έφυγε τελευταίο')).toBeLessThan(html.indexOf('Ήρθε τελευταίο'));
    expect(html).toContain('η Μονάδα δεν απάντησε ακόμα');
    expect(html).toContain('4 αλλαγές από 11/12 08:05');
    expect(html.match(/Στείλε…/g)).toHaveLength(1);
  });
});

describe('the table of a unit', () => {
  it('has a menu «Σε USB» / «Σε αρχείο…» on each answerable row', () => {
    const lines = exchangeLines(unit, rows);
    const html = renderToStaticMarkup(
      createElement(OfficeTable, { lines, wentFirst: false, onSend: () => {}, onAnswer: () => {} }),
    );
    expect(html.indexOf('Ήρθε τελευταίο')).toBeLessThan(html.indexOf('Έφυγε τελευταίο'));
    expect(html.match(/more__btn/g)).toHaveLength(3);
    expect(html).toContain('ζητά πλήρες πακέτο');
    expect(html).toContain('δεν ταιριάζει');
  });
});

describe('the lines after a take', () => {
  it('draw each tone and the hint', () => {
    const html = renderToStaticMarkup(
      createElement(TakeLines, {
        lines: [
          {
            file: 'a',
            status: 'new',
            text: 't',
            facts: { kind: 'changes', office: '1ος', rows: 2, at: '2026-12-11T08:10:00' },
          },
          { file: 'b', status: 'old', text: 't', facts: { kind: 'seen', office: '3ος' } },
          { file: 'c', status: 'refused', text: 'Ενημέρωσε την εφαρμογή.' },
        ],
        hint: 'Για να μάθει',
        onClose: () => {},
      }),
    );
    for (const tone of ['ok', 'info', 'bad']) expect(html).toContain('ex-take__line--' + tone);
    expect(html).toContain('1ος: πήρα 2 αλλαγές (πακέτο 11/12 08:10).');
    expect(html.match(/ex-take__line--info/g)).toHaveLength(2); // the seen line and the hint
  });
});

describe('the card «Προς τη Μονάδα»', () => {
  const co: OrgFile = {
    self: { id: 'c', level: 'company', name: '1ος' },
    parent: { id: 'm', level: 'unit', name: 'Μονάδα' },
    children: [],
    remindDays: 1,
    sent: { at: '2026-12-07T14:20:00', to: 'm', seq: { base: 'b', n: 8 } },
  };
  const ch = (rows: number): NextPack => ({ kind: 'changes', rows, since: '2026-12-07T14:20:00', kb: 2 });
  it('confirmed, not answered yet, and a full package next', () => {
    const a = cardWords({ ...co, acked: { base: 'b', n: 8 } }, ch(12), co.sent!.at, '2026-12-09');
    expect(a).toEqual({
      line: '12 αλλαγές από 07/12 περιμένουν να φύγουν.',
      last: { text: 'Τελευταίο πακέτο: 07/12 14:20 ·', chip: { tone: 'ok', text: 'η Μονάδα το πήρε\u00a0✓' } },
    });
    expect(cardWords(co, ch(5), co.sent!.at, '2026-12-09').last?.chip).toEqual({
      tone: 'warn',
      text: 'η Μονάδα δεν απάντησε ακόμα',
    });
    const full = cardWords({ ...co, askedFull: true }, { kind: 'full', why: 'asked' }, co.sent!.at, '2026-12-09');
    expect(full).toEqual({ line: 'Το επόμενο πακέτο θα είναι πλήρες: η Μονάδα το ζήτησε.', last: null });
  });
  it('before orgNext answers the old line stays; nothing sent says so', () => {
    expect(cardWords(co, null, co.sent!.at, '2026-12-09').line).toBe(
      'Τελευταίο πακέτο: 07/12/2026 14:20 (2 μέρες πριν).',
    );
    expect(cardWords({ ...co, sent: undefined }, ch(3), undefined, '2026-12-09').last).toEqual({
      text: 'Δεν έχεις στείλει ακόμα.',
    });
  });
  it('renders the chip; no office above = no card', () => {
    const html = renderToStaticMarkup(
      createElement(ToParentCard, {
        org: { ...co, acked: { base: 'b', n: 8 } },
        sentAt: co.sent!.at,
        today: '2026-12-09',
        next: ch(12),
        onSend: () => {},
      }),
    );
    expect(html).toContain('12 αλλαγές από 07/12 περιμένουν να φύγουν.');
    expect(html).toContain('η Μονάδα το πήρε\u00a0✓');
    const { parent: _p, ...none } = co;
    expect(
      renderToStaticMarkup(
        createElement(ToParentCard, { org: none, today: '2026-12-09', next: null, onSend: () => {} }),
      ),
    ).toBe('');
  });
});

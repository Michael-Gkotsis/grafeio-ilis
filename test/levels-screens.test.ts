// Office levels PR 1.3: the words and rules of «Ανταλλαγή», of the card «Επίπεδο γραφείου» and of the «Σήμερα» job.
import { describe, expect, it } from 'vitest';
import { hasTree, type OrgFile } from '../src/core/org';
import { sendButton, sendText, toParentTitle } from '../src/renderer/features/org-send';
import { exchangeLines, gotText } from '../src/renderer/pages/exchange';
import {
  LEVEL_CHOICES,
  belowLevel,
  levelRefusal,
  remindOf,
  aboveText,
} from '../src/renderer/pages/settings/model/levelView';
import { orgTask, sentLine } from '../src/renderer/pages/today/model/orgTask';
import { isShown } from '../src/renderer/shared/lib/shown';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';

const unit: OrgFile = {
  self: { id: 'u', level: 'unit', name: 'Μονάδα' },
  parent: { id: 'b', level: 'brigade', name: '1η Ταξιαρχία' },
  children: [
    { id: 'c1', level: 'company', name: '1ος Λόχος', last: { at: '2026-12-09T09:00', file: 'a.gil' } },
    { id: 'c2', level: 'company', name: '2ος Λόχος', last: { at: '2026-12-06T09:00', file: 'b.gil' } },
    { id: 'c3', level: 'company', name: '3ος Λόχος' },
  ],
  remindDays: 1,
};
const rows = [
  { office: unit.children[0], row: null, last: unit.children[0].last, fresh: { ok: true as const } },
  { office: unit.children[1], row: null, last: unit.children[1].last, fresh: { ok: false as const, late: 3 } },
  { office: unit.children[2], row: null, fresh: { ok: false as const, late: -1 } },
];

describe('«Ανταλλαγή»', () => {
  it('has the office above first, then one row per office below', () => {
    const lines = exchangeLines(unit, rows);
    expect(lines.map((l) => [l.name, l.up])).toEqual([
      ['1η Ταξιαρχία', true],
      ['1ος Λόχος', false],
      ['2ος Λόχος', false],
      ['3ος Λόχος', false],
    ]);
  });
  it('says when the last package came', () => {
    const [, a, b, c] = exchangeLines(unit, rows).map((l) => gotText(l.got));
    expect([a, b, c]).toEqual(['✓ 09/12', '⚠ 06/12 (3 μέρες πίσω)', 'Ποτέ']);
    expect(gotText(exchangeLines(unit, rows)[0].got)).toBe('Δεν στάλθηκε ακόμα');
    const sent = { ...unit, sent: { at: '2026-12-08T10:00:00', to: 'b' } };
    expect(gotText(exchangeLines(sent, rows)[0].got)).toBe('Στάλθηκε 08/12');
    expect(gotText(exchangeLines({ ...sent, sent: { at: sent.sent.at, to: 'other' } }, rows)[0].got)).toBe(
      'Δεν στάλθηκε ακόμα',
    );
  });
  it('still shows the last package when the rows could not be read', () => {
    expect(gotText(exchangeLines(unit, [])[1].got)).toBe('✓ 09/12');
  });
  it('is in the menu only for an office with a parent or children', () => {
    expect(hasTree(null)).toBe(false);
    expect(hasTree({ self: unit.self, children: [], remindDays: 1 })).toBe(false);
    expect(hasTree({ self: unit.self, parent: unit.parent, children: [], remindDays: 1 })).toBe(true);
    expect(hasTree({ ...unit, parent: undefined })).toBe(true);
  });
  it('can be hidden in «Οθόνες και καρτέλες»', () => {
    expect(isShown({ ...DEFAULT_SETTINGS, hide: ['@2', 'exchange'] }, 'exchange')).toBe(false);
    expect(isShown(DEFAULT_SETTINGS, 'exchange')).toBe(true);
  });
  it('words follow the level of the office above', () => {
    expect(toParentTitle('unit')).toBe('Προς τη Μονάδα');
    expect(toParentTitle('brigade')).toBe('Προς την Ταξιαρχία');
    expect(sendButton('unit')).toBe('Στείλε στη Μονάδα…');
    expect(sendText('E:\\Γραφείο\\x.gil')).toBe('Το πακέτο γράφτηκε: x.gil');
  });
});

describe('«Επίπεδο γραφείου»', () => {
  it('has three choices and the company is the default one', () => {
    expect(LEVEL_CHOICES.map((c) => c.title)).toEqual(['Λόχος / Ίλη', 'Μονάδα', 'Ταξιαρχία']);
    expect(LEVEL_CHOICES[0].help).toBe('Όπως σήμερα');
  });
  it('refuses «Λόχος / Ίλη» for an office that has offices below', () => {
    expect(levelRefusal(unit, 'company')).toMatch(/3 γραφεία/);
    expect(levelRefusal({ ...unit, children: [] }, 'company')).toBeNull();
    expect(levelRefusal({ ...unit, parent: undefined }, 'brigade')).toBeNull();
    // L5.2: the office above is a Ταξιαρχία, so this office must stay under it
    expect(levelRefusal(unit, 'brigade')).toMatch(/πάνω από εσένα είναι Ταξιαρχία/);
  });
  it('makes the new office one level below, none below a company', () => {
    expect([belowLevel('brigade'), belowLevel('unit'), belowLevel('company')]).toEqual(['unit', 'company', null]);
  });
  it('reads the reminder days: a whole number 1 to 30', () => {
    expect([remindOf('1'), remindOf('30'), remindOf('0'), remindOf('31'), remindOf('2.5'), remindOf('')]).toEqual([
      1,
      30,
      null,
      null,
      null,
      null,
    ]);
  });
  it('says «Κανένα» when there is no office above', () => {
    expect(aboveText({ ...unit, parent: undefined })).toBe('Κανένα');
  });
});

describe('«Σήμερα»: Προς τη Μονάδα', () => {
  const send = () => {};
  it('has no job for an office with no parent', () => {
    expect(orgTask({ ...unit, parent: undefined }, undefined, '2026-12-09', send)).toEqual([]);
    expect(orgTask(null, undefined, '2026-12-09', send)).toEqual([]);
  });
  it('has a job when nothing was sent for more than remindDays days, or ever', () => {
    expect(orgTask(unit, '2026-12-09T08:00', '2026-12-09', send)).toEqual([]);
    expect(orgTask(unit, '2026-12-08T08:00', '2026-12-09', send)).toEqual([]);
    const late = orgTask(unit, '2026-12-05T08:00', '2026-12-09', send);
    expect(late[0].title).toBe('Έχεις να στείλεις στην Ταξιαρχία 4 μέρες');
    expect(late[0].btn).toBe('Στείλε στην Ταξιαρχία…');
    expect(orgTask(unit, undefined, '2026-12-09', send)[0].title).toBe('Δεν έχεις στείλει ακόμα στην Ταξιαρχία');
  });
  it('writes the last package on the card', () => {
    expect(sentLine(undefined, '2026-12-09')).toBe('Δεν έχεις στείλει ακόμα.');
    expect(sentLine('2026-12-05T09:30', '2026-12-09')).toBe('Τελευταίο πακέτο: 05/12/2026 09:30 (4 μέρες πριν).');
  });
});

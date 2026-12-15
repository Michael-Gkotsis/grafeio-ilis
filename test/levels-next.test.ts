// L2.8: the new fields of `org.json` (read, clean), `takeAnswer` (`ackedAt`, `askedFull`), `markAnswered` / `waitingOf`,
// `nextOf` / `nextPack` agreeing with `sendPackage`, the words of the next package and the lines after a take.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  answerHint,
  cardLine,
  lineWords,
  markAnswered,
  nextNote,
  readOrg,
  takeAnswer,
  waitCell,
  waitingOf,
  whyText,
  type Answer,
  type ChildOffice,
  type NextPack,
  type OrgFile,
} from '../src/core/org';
import type { JournalRow } from '../src/main/shared/db/journal';
import { nextPack } from '../src/main/features/org/nextPack';
import { sendPackage, type Peek } from '../src/main/features/org/sendPack';

const self = { id: 'co-1', level: 'company' as const, name: '1ος Λόχος' };
const parent = { id: 'un-1', level: 'unit' as const, name: 'Μονάδα' };
const base: OrgFile = { self, parent, children: [], remindDays: 1 };
const newId = () => 'new-id';

describe('org.json: the L2.8 fields', () => {
  it('reads good values', () => {
    const o = readOrg(
      {
        self,
        children: [
          {
            ...parent,
            level: 'company',
            last: { at: '2026-12-11T08:10', file: 'a.gil', rows: 23 },
            answered: { at: '2026-12-11T09:00:00', place: 'usb', base: 'b', n: 5, needFull: true },
          },
          { id: 'c2', level: 'company', name: 'x', last: { at: '2026-12-11T08:10', file: 'b.gil', full: true } },
        ],
        sent: { at: '2026-12-11T08:00:00', to: 'un-1', rows: 4, full: true },
        ackedAt: '2026-12-11T08:05:00',
        askedFull: true,
      },
      newId,
    );
    expect(o.children[0].last).toEqual({ at: '2026-12-11T08:10', file: 'a.gil', rows: 23 });
    expect(o.children[0].answered).toEqual({
      at: '2026-12-11T09:00:00',
      place: 'usb',
      base: 'b',
      n: 5,
      needFull: true,
    });
    expect(o.children[1].last).toEqual({ at: '2026-12-11T08:10', file: 'b.gil', full: true });
    expect(o.sent).toEqual({ at: '2026-12-11T08:00:00', to: 'un-1', rows: 4, full: true });
    expect(o.ackedAt).toBe('2026-12-11T08:05:00');
    expect(o.askedFull).toBe(true);
  });
  it('drops bad values and keeps an old file as it was', () => {
    const o = readOrg(
      {
        self,
        children: [
          {
            id: 'c1',
            level: 'company',
            name: 'a',
            last: { at: 'x', file: 'f', rows: -1, full: 'yes' },
            answered: { at: 'x', place: 'mail', n: 1 },
          },
          { id: 'c2', level: 'company', name: 'b', answered: { at: 'x', place: 'file', base: 'b', n: 1.5 } },
        ],
        sent: { at: 'x', to: 'y', rows: 'many', full: 1 },
        ackedAt: 5,
        askedFull: 'yes',
      },
      newId,
    );
    expect(o.children[0].last).toEqual({ at: 'x', file: 'f' });
    expect(o.children[0].answered).toBeUndefined();
    expect(o.children[1].answered).toEqual({ at: 'x', place: 'file' });
    expect(o.sent).toEqual({ at: 'x', to: 'y' });
    expect(o.ackedAt).toBeUndefined();
    expect(o.askedFull).toBeUndefined();
    const old = readOrg(
      { self, children: [{ id: 'c', level: 'company', name: 'a', last: { at: 'x', file: 'f' } }] },
      newId,
    );
    expect(old.children[0]).toEqual({ id: 'c', level: 'company', name: 'a', last: { at: 'x', file: 'f' } });
  });
});

const ans = (seq: Answer['seq'], needFull = false): Answer => ({
  meta: { v: 1, kind: 'answer', from: parent, to: self, at: '2026-12-15T10:00:00', appVersion: 't' },
  seq,
  needFull,
});

describe('takeAnswer: ackedAt and askedFull', () => {
  const head = { base: 'b', next: 10 };
  it('a new position sets ackedAt (the time of the answer) and clears askedFull', () => {
    const r = takeAnswer({ ...base, askedFull: true }, head, ans({ base: 'b', n: 4 }));
    expect(r.ok && r.org).toMatchObject({ acked: { base: 'b', n: 4 }, ackedAt: '2026-12-15T10:00:00' });
    expect(r.ok && r.org.askedFull).toBeUndefined();
  });
  it('a request for a full package removes acked and keeps askedFull', () => {
    const r = takeAnswer({ ...base, acked: { base: 'b', n: 4 } }, head, ans(null, true));
    expect(r.ok && r.org.acked).toBeUndefined();
    expect(r.ok && r.org).toMatchObject({ askedFull: true, ackedAt: '2026-12-15T10:00:00' });
  });
  it('an old answer changes nothing', () => {
    const org = { ...base, acked: { base: 'b', n: 4 }, ackedAt: 'before' };
    const r = takeAnswer(org, head, ans({ base: 'b', n: 3 }));
    expect(r.ok && r.org).toBe(org);
  });
});

describe('markAnswered and waitingOf', () => {
  const child = (c: Partial<ChildOffice> = {}): ChildOffice => ({ id: 'c1', level: 'company', name: '1ος', ...c });
  it('marks only the child it was written for, with the position it said', () => {
    const org: OrgFile = {
      ...base,
      children: [child({ seq: { base: 'b', n: 7 } }), child({ id: 'c2', seq: { base: 'b', n: 1 } })],
    };
    const o = markAnswered(org, 'c1', 'usb', '2026-12-15T10:00:00');
    expect(o.children[0].answered).toEqual({ at: '2026-12-15T10:00:00', place: 'usb', base: 'b', n: 7 });
    expect(o.children[1]).toBe(org.children[1]);
    expect(markAnswered(org, 'zz', 'usb', 'x')).toEqual(org);
  });
  it('a child with no position gets no mark', () => {
    const org: OrgFile = { ...base, children: [child()] };
    expect(markAnswered(org, 'c1', 'file', 'x').children[0].answered).toBeUndefined();
  });
  it('waits: nothing, one answer, a full package', () => {
    expect(waitingOf(child())).toBe('none');
    expect(waitingOf(child({ seq: { base: 'b', n: 3 } }))).toBe('answer');
    const said = { at: 'x', place: 'folder' as const, base: 'b', n: 3 };
    expect(waitingOf(child({ seq: { base: 'b', n: 3 }, answered: said }))).toBe('none');
    expect(waitingOf(child({ seq: { base: 'b', n: 4 }, answered: said }))).toBe('answer');
    expect(waitingOf(child({ seq: { base: 'c', n: 1 }, answered: said }))).toBe('answer');
    expect(waitingOf(child({ needFull: true, answered: { at: 'x', place: 'usb', needFull: true } }))).toBe('full');
  });
});

describe('nextPack agrees with sendPackage', () => {
  const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gil-next-'));
  const row = (n: number): JournalRow => ({
    n,
    office: 'co-1',
    desk: 'main',
    area: 'people',
    tbl: 'people',
    key: String(n),
    data: '{"a":1}',
  });
  const peekOf = (next: number, rows: JournalRow[] | null, first = 1): Peek => ({
    head: { base: 'b', next, first },
    rows,
  });
  const send = (org: OrgFile, peek: Peek) =>
    sendPackage(
      dir(),
      org,
      '2026-12-15T10:00:00',
      { schema: 1, appVersion: 't' },
      peek,
      100000,
      () => new Uint8Array(4),
    );
  const full = { base: 'b', n: 2 };

  it('never answered: full, first', () => {
    const peek = peekOf(6, null);
    expect(nextPack(base, peek, 100000)).toEqual({ kind: 'full', why: 'first' });
    expect(send(base, peek)).toMatchObject({ ok: true, kind: 'full', why: 'first' });
  });
  it('answered: the changes since the answer', () => {
    const org = { ...base, acked: { base: 'b', n: 2 }, full, sent: { at: '2026-12-11T08:05:00', to: 'un-1' } };
    const peek = peekOf(6, [row(3), row(4), row(5)]);
    const n = nextPack(org, peek, 100000);
    expect(n).toEqual({ kind: 'changes', rows: 3, since: '2026-12-11T08:05:00', kb: 1 });
    const r = send(org, peek);
    expect(r).toMatchObject({ ok: true, kind: 'changes' });
    expect(r.ok && r.org.sent?.rows).toBe(3);
  });
  it('after an answer that asked for a full package: full, asked; the send clears askedFull', () => {
    const org = { ...base, askedFull: true as const, ackedAt: 'x' };
    const peek = peekOf(6, null);
    expect(nextPack(org, peek, 100000)).toEqual({ kind: 'full', why: 'asked' });
    const r = send(org, peek);
    expect(r).toMatchObject({ ok: true, kind: 'full' });
    expect(r.ok && r.org.askedFull).toBeUndefined();
    expect(r.ok && r.org.sent?.full).toBe(true);
  });
  it('other reasons: another series, a gap, too many rows', () => {
    const org = { ...base, acked: { base: 'b', n: 2 }, full };
    expect(nextPack({ ...org, acked: { base: 'old', n: 2 } }, peekOf(6, null), 100000)).toEqual({
      kind: 'full',
      why: 'base',
    });
    expect(nextPack(org, peekOf(9, [row(4)], 5), 100000)).toEqual({ kind: 'full', why: 'gap' });
    expect(nextPack(org, peekOf(6, [row(3), row(4), row(5)]), 100)).toEqual({ kind: 'full', why: 'size' });
  });
  it('no office above: null', () => {
    const { parent: _p, ...none } = base;
    expect(nextPack(none, peekOf(2, null), 1)).toBeNull();
  });
});

describe('the words of the next package', () => {
  const ch: NextPack = { kind: 'changes', rows: 4, since: '2026-12-11T08:05:00', kb: 3 };
  it('cell, note and card line', () => {
    expect(waitCell(ch)).toBe('4 αλλαγές από 11/12 08:05');
    expect(waitCell({ ...ch, rows: 1, since: null })).toBe('1 αλλαγή');
    expect(waitCell({ ...ch, rows: 0 })).toBe('τίποτα');
    expect(waitCell({ kind: 'full', why: 'first' })).toBe('πλήρες πακέτο');
    expect(nextNote(ch, 'unit')).toBe('Το επόμενο πακέτο θα έχει μόνο τις 4 αλλαγές (περίπου 3 KB).');
    expect(nextNote({ ...ch, rows: 1 }, 'unit')).toBe('Το επόμενο πακέτο θα έχει μόνο την 1 αλλαγή (περίπου 3 KB).');
    expect(cardLine({ ...ch, rows: 12, since: '2026-12-07T10:00:00' }, 'unit')).toBe(
      '12 αλλαγές από 07/12 περιμένουν να φύγουν.',
    );
    expect(cardLine({ ...ch, rows: 1 }, 'unit')).toBe('1 αλλαγή από 11/12 περιμένει να φύγει.');
  });
  it('every reason of a full package', () => {
    const why = (w: 'first' | 'base' | 'gap' | 'size' | 'asked') => nextNote({ kind: 'full', why: w }, 'unit');
    expect(why('first')).toBe('Το επόμενο πακέτο θα είναι πλήρες: είναι το πρώτο.');
    expect(why('base')).toBe('Το επόμενο πακέτο θα είναι πλήρες: έγινε επαναφορά αντιγράφου ή νέα ΕΣΣΟ.');
    expect(why('gap')).toBe('Το επόμενο πακέτο θα είναι πλήρες: λείπουν αλλαγές.');
    expect(why('size')).toBe('Το επόμενο πακέτο θα είναι πλήρες: οι αλλαγές είναι πολλές.');
    expect(why('asked')).toBe('Το επόμενο πακέτο θα είναι πλήρες: η Μονάδα το ζήτησε.');
    expect(whyText('asked', 'brigade')).toBe('η Ταξιαρχία το ζήτησε');
  });
});

describe('the lines after a take', () => {
  it('changes, full, seen, needFull: words and tones', () => {
    const l = (facts: Parameters<typeof lineWords>[0]['facts']) => lineWords({ status: 'new', text: 'old', facts });
    expect(l({ kind: 'changes', office: '1ος Λόχος', rows: 23, at: '2026-12-11T08:10:00' })).toEqual({
      text: '1ος Λόχος: πήρα 23 αλλαγές (πακέτο 11/12 08:10).',
      tone: 'ok',
    });
    expect(l({ kind: 'full', office: '2ος Λόχος', at: '2026-12-11T07:55:00' })).toEqual({
      text: '2ος Λόχος: πήρα πλήρες πακέτο (11/12 07:55).',
      tone: 'ok',
    });
    expect(l({ kind: 'seen', office: '3ος Λόχος' })).toEqual({
      text: '3ος Λόχος: αυτό το πακέτο το είχα πάρει. Δεν άλλαξε τίποτα.',
      tone: 'info',
    });
    expect(l({ kind: 'needFull', office: 'Λόχος Διοίκησης', copyAt: '2026-12-09T09:00' })).toEqual({
      text: 'Λόχος Διοίκησης: οι αλλαγές δεν ταιριάζουν με το αντίγραφο. Κράτησα το αντίγραφο της 09/12 και ζητώ πλήρες πακέτο.',
      tone: 'warn',
    });
    expect(lineWords({ status: 'old', text: 'x', facts: { kind: 'needFull', office: 'Α' } }).text).toMatch(
      /Δεν έχω αντίγραφο/,
    );
  });
  it('refused is bad with its own text; a line with no facts keeps its text; answers keep the sentence of takeAnswer', () => {
    expect(lineWords({ status: 'refused', text: 'Ενημέρωσε την εφαρμογή' })).toEqual({
      text: 'Ενημέρωσε την εφαρμογή',
      tone: 'bad',
    });
    expect(lineWords({ status: 'new', text: 'a' })).toEqual({ text: 'a', tone: 'ok' });
    expect(lineWords({ status: 'old', text: 'a' })).toEqual({ text: 'a', tone: 'info' });
    expect(lineWords({ status: 'new', text: 'S', facts: { kind: 'answer', office: 'M' } })).toEqual({
      text: 'S',
      tone: 'ok',
    });
    expect(lineWords({ status: 'new', text: 'S', facts: { kind: 'answerFull', office: 'M' } }).tone).toBe('warn');
    expect(lineWords({ status: 'old', text: 'S', facts: { kind: 'answerOld', office: 'M' } }).tone).toBe('info');
  });
  it('the hint «Στείλε…» only for USB or a file, only when a package was taken and a company has a position', () => {
    const org: OrgFile = {
      ...base,
      children: [{ id: 'c1', level: 'company', name: 'a', seq: { base: 'b', n: 3 } }],
    };
    const got = [{ facts: { kind: 'changes' as const, office: 'a' } }];
    expect(answerHint(got, org, 'usb')).toMatch(/πάτα «Στείλε…» στη γραμμή του/);
    expect(answerHint(got, org, 'file')).not.toBeNull();
    expect(answerHint(got, org, 'folder')).toBeNull();
    expect(answerHint([{ facts: { kind: 'seen' as const, office: 'a' } }], org, 'usb')).toBeNull();
    expect(answerHint(got, { ...org, children: [{ ...org.children[0], seq: undefined }] }, 'usb')).toBeNull();
  });
});

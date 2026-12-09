// The pure text helpers of the «Σήμερα» page (pages/today/model/view.ts): sub-title, end rows, κωλυόμενοι texts.
import { describe, expect, it } from 'vitest';
import {
  endRows,
  kolBadge,
  kolBadgeTip,
  kolNote,
  newsDay,
  recordWhat,
  todaySub,
  untilText,
} from '../src/renderer/pages/today/model/view';
import { todayDone, wantsYouText } from '../src/renderer/pages/today/model/done';
import type { Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

// Only the fields these helpers read.
const st = (o: Partial<Status>) =>
  ({ id: 1, pid: 1, type: 'EY', from: '2026-03-10', to: '2026-03-12', ...o }) as Status;
const lists = fakeState(2).settings.lists;

describe('today page view', () => {
  it('writes the sub-title for none, one and many tasks, with the duty start only when seats are empty', () => {
    const none = todaySub('2026-03-10', 0, 3, '08:00');
    expect(none).toBe('Ημερήσια κατάσταση Τρίτης 10/03/2026. Τίποτα δεν περιμένει από σένα αυτή τη στιγμή.');
    expect(todaySub('2026-03-10', 1, 0, '08:00')).toMatch(/\. 1 πράγμα θέλει εσένα\.$/);
    expect(todaySub('2026-03-10', 2, 1, '08:00')).toMatch(/\. 2 πράγματα θέλουν εσένα\. Το πρώτο πριν τις 08:00\.$/);
  });

  it('orders the ending rows: expired, today, tomorrow, and gives a tip only to expired and today', () => {
    const [a, b, c] = [st({ id: 1 } as never), st({ id: 2 } as never), st({ id: 3 } as never)];
    const rows = endRows({ expired: [a], ending: [b], endTom: [c], nRec: 3 }, (s) => 'tip' + s.id);
    expect(rows.map((r) => [r.s.id, r.when, r.tip])).toEqual([
      [1, 'έληξε χθες, αφαιρέθηκε αυτόματα', 'Από σήμερα δεν ισχύει· γράφτηκε στο Ιστορικό'],
      [2, 'λήγει σήμερα', 'tip2'],
      [3, 'λήγει αύριο', ''],
    ]);
  });

  it('shows when a status ends, with or without a time, or no end', () => {
    expect(untilText(st({ open: true }))).toBe('χωρίς λήξη');
    expect(untilText(st({}))).toBe('έως 12/03');
    expect(untilText(st({ toTime: '08:30' }))).toBe('έως 12/03 08:30');
  });

  it('writes the note of a prevented person by status type', () => {
    expect(kolNote(st({ type: 'STEP', note: 'x' }), lists)).toMatch(/ · x$/);
    expect(kolNote(st({ type: 'KOL' }), lists)).toBe('Κωλυόμενος');
    expect(kolNote(st({ type: 'KOL', note: 'ΣΤΕΠ' }), lists)).toBe('ΣΤΕΠ');
  });

  it('writes the κωλυόμενοι badge and its tip for stay-present, column and no-column cases', () => {
    expect(kolBadge(false, 'x')).toBe('παρών');
    expect(kolBadge(true, '-')).toMatch(/^εκτός /);
    expect(kolBadge(true, undefined)).toMatch(/^εκτός /);
    expect(kolBadgeTip(false, '-')).toMatch(/^Μένει στους παρόντες/);
    expect(kolBadgeTip(true, '-')).toMatch(/^Αφαιρείται από τους παρόντες· δεν μετρά σε στήλη/);
  });

  it('labels a penalty with its kind and anything else with the status label', () => {
    expect(recordWhat(st({ type: 'PUN', kind: 'x' as never }), lists)).toMatch(/^ποινή \(/);
    expect(recordWhat(st({ type: 'EY' }), lists)).not.toMatch(/^ποινή/);
  });

  it('leaves the news day empty for today and writes weekday and date for other days', () => {
    expect(newsDay('2026-03-10', '2026-03-10')).toBe('');
    expect(newsDay('2026-03-09', '2026-03-10')).toMatch(/ 09\/03 $/);
  });

  // UX v2 step 2: the done lines of «Οι δουλειές της μέρας»
  const doneIn = (paper: { at: string } | undefined, over: Record<string, unknown> = {}) =>
    todayDone({
      state: fakeState(2) as never,
      paper: paper && { date: '2026-03-11', ...paper },
      today: '2026-03-10',
      tomorrow: '2026-03-11',
      usbIsDue: false,
      nav: { go() {} } as never,
      usb() {},
      ...over,
    });

  it('says «3 θέλουν εσένα, 2 έγιναν» with the right number words', () => {
    expect(wantsYouText(3, 2)).toBe('3 θέλουν εσένα, 2 έγιναν');
    expect(wantsYouText(1, 1)).toBe('1 θέλει εσένα, 1 έγινε');
    expect(wantsYouText(0, 0)).toBe('όλα εντάξει');
    expect(wantsYouText(0, 1)).toBe('όλα εντάξει, 1 έγινε');
  });

  it('lists the ΦΡΟΥΡΑ of tomorrow as done only when its paper went out, and a USB copy only when it is not due', () => {
    expect(doneIn(undefined)).toEqual([]);
    const out = doneIn({ at: '08:10' }, { lastUsb: '2026-03-09' });
    expect(out.map((d) => d.key)).toEqual(['frouraDone', 'usbDone']);
    expect(out[0].sub).toBe('Το χαρτί βγήκε στις 08:10');
    expect(out[1].sub).toBe('Έγινε χθες');
    expect(doneIn(undefined, { lastUsb: '2026-03-10' })[0].sub).toBe('Έγινε σήμερα');
    expect(doneIn(undefined, { lastUsb: '2026-02-01', usbIsDue: true })).toEqual([]);
    expect(doneIn(undefined, { lastUsb: '2026-03-05' })[0].sub).toBe('Έγινε πριν 5 μέρες');
  });
});

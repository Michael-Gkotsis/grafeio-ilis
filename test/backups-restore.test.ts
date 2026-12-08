// P-222, P-224, P-225, P-232: the list of backups with the hour, what a restore loses, the daily copy rule, the name of a
// copy brought in, the kept copy of a form and the folders that are not on this PC.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  backupTime,
  dailyDue,
  importName,
  listBackups,
  lossAfter,
  type BackupInfo,
} from '../src/main/shared/db/backups';
import { heldAtStart, restoreMark, usbDayAfter } from '../src/main/features/backups/restoreMark';
import { dirUsable, keptForMissing, keptWarning, outDirFor } from '../src/main/features/exports/keptTpl';
import { keepCopy } from '../src/main/shared/forms/cellMapKeep';
import {
  backupWhen,
  plainLabel,
  restoreQuestion,
  restoredNote,
  restoreSubtitle,
} from '../src/renderer/features/restore-backup';
import { sourceAlertLines } from '../src/renderer/widgets/sources-alert/model/view';
import { fakeState } from './fixtures';

const tmps: string[] = [];
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-bk-'));
  tmps.push(d);
  return d;
};
afterEach(() => {
  for (const d of tmps.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
const info = (name: string, size = 1000): BackupInfo => ({
  name,
  day: name.slice(4, 14),
  label: name.replace(/^ilh_\d{4}-\d{2}-\d{2}_\d+_?/, '').replace(/\.db$/, ''),
  size,
});

describe('the list of backups (P-222)', () => {
  it('takes the hour from the name; an old name without it still lists', () => {
    const d = tmp();
    fs.writeFileSync(path.join(d, 'ilh_2027-01-21_075112_ημερήσιο.db'), 'x');
    fs.writeFileSync(path.join(d, 'ilh_2026-03-04_old.db'), 'x');
    const list = listBackups(d);
    expect(list.map((b) => [b.day, b.time, b.name.length > 0])).toEqual([
      ['2027-01-21', '07:51', true],
      ['2026-03-04', undefined, true],
    ]);
    expect(backupTime('ilh_2027-01-21_075112_usb.db')).toBe('07:51');
    expect(backupTime('ilh_2027-01-21_usb.db')).toBeUndefined();
  });
  it('says the day with the hour, and the labels in plain words', () => {
    expect(backupWhen({ day: '2027-01-21', time: '07:51' })).toBe('Πέμ 21/01 07:51');
    expect(backupWhen({ day: '2027-01-21' })).toBe('Πέμ 21/01');
    expect(plainLabel('ημερήσιο')).toBe('αυτόματο της μέρας');
    expect(plainLabel('πριν-επαναφορά')).toBe('κρατήθηκε πριν την επαναφορά');
    expect(plainLabel('από-αρχείο')).toBe('φέρθηκε από USB');
    expect(plainLabel('από-αρχείο-2')).toBe('φέρθηκε από USB');
    expect(plainLabel('usb')).toBe('αντίγραφο σε USB');
    expect(plainLabel('χειροκίνητο')).toBe('με το χέρι');
    expect(plainLabel('πριν-εισαγωγή')).toBe('πριν-εισαγωγή');
    expect(restoreSubtitle({ day: '2027-01-21', time: '07:51', label: 'usb' })).toBe(
      'Πέμ 21/01 07:51 · αντίγραφο σε USB',
    );
  });
});

describe('what a restore loses (P-222)', () => {
  const audit = [
    { day: '2027-01-21', at: '07:30', source: 'app' },
    { day: '2027-01-21', at: '09:00', source: 'app' },
    { day: '2027-01-21', at: '09:05', source: 'auto' },
    { day: '2027-01-22', at: '08:00', source: 'excel' },
    { day: '2027-01-23', at: '08:00', source: 'app' },
  ];
  it('counts the actions after the day and the hour of the copy, and the days they were done on', () => {
    expect(lossAfter(audit, '2027-01-21', '07:51')).toEqual({ days: 3, actions: 3 });
    expect(lossAfter(audit, '2027-01-23', '08:00')).toEqual({ days: 0, actions: 0 });
  });
  it('the question names the copy, the loss and the way back', () => {
    const b = { day: '2027-01-21', time: '07:51' };
    expect(restoreQuestion(b, { days: 3, actions: 12 })).toBe(
      'Επαναφορά στο αντίγραφο της Πέμ 21/01 07:51; Θα χαθούν 3 μέρες και 12 ενέργειες. Η τωρινή κατάσταση κρατιέται πρώτα, για να γυρίσεις πίσω.',
    );
    expect(restoreQuestion(b, { days: 1, actions: 1 })).toContain('Θα χαθούν 1 μέρα και 1 ενέργεια.');
    expect(restoreQuestion(b, { days: 0, actions: 0 })).toContain('Δεν χάνεται καμία ενέργεια.');
    expect(restoreQuestion(b, null)).toContain('Ό,τι έγινε μετά χάνεται.');
  });
});

describe('after a restore (P-222, P-225)', () => {
  it('the first start holds the papers of today; the mark is used once', () => {
    const mark = restoreMark({ ...info('ilh_2027-01-21_075112_usb.db'), time: '07:51' }, '2027-01-22_103000');
    expect(mark).toEqual({
      name: 'ilh_2027-01-21_075112_usb.db',
      day: '2027-01-21',
      time: '07:51',
      at: '2027-01-22_103000',
    });
    expect(heldAtStart({ restoredFrom: mark })).toBe(true);
    expect(heldAtStart({ restoredFrom: { ...mark, held: true } })).toBe(false);
    expect(heldAtStart({})).toBe(false);
  });
  it('the note says the day and hour of the copy', () => {
    expect(restoredNote({ day: '2027-01-21', time: '07:51' })).toBe(
      'Τα δεδομένα είναι από το αντίγραφο της Πέμ 21/01 07:51. Τα χαρτιά της σήμερα δεν ξαναγράφτηκαν μόνα τους.',
    );
  });
  it('a copy from a USB or a file gives the USB task its day, never an earlier one', () => {
    const usb = { ...info('ilh_2027-01-21_075112_usb.db'), time: '07:51' };
    expect(usbDayAfter(usb, undefined)).toBe('2027-01-21');
    expect(usbDayAfter(usb, '2027-01-10')).toBe('2027-01-21');
    expect(usbDayAfter(usb, '2027-01-25')).toBeUndefined();
    expect(usbDayAfter(info('ilh_2027-01-21_075112_από-αρχείο-2.db'), undefined)).toBe('2027-01-21');
    expect(usbDayAfter(info('ilh_2027-01-21_075112_ημερήσιο.db'), undefined)).toBeUndefined();
  });
});

describe('the daily copy (P-232)', () => {
  const T = '2027-01-22';
  const list = (...names: string[]) => names.map((n) => info(n, 1000));
  it('is due with no daily copy of the day, whatever other files of the day exist', () => {
    expect(dailyDue([], T, { size: 1000 })).toBe(true);
    expect(
      dailyDue(list('ilh_2027-01-22_103000_από-αρχείο.db', 'ilh_2027-01-22_103001_usb.db'), T, { size: 1000 }),
    ).toBe(true);
    expect(dailyDue(list('ilh_2027-01-21_103000_ημερήσιο.db'), T, { size: 1000 })).toBe(true);
  });
  it('is not due with a daily copy of the day', () => {
    expect(dailyDue(list('ilh_2027-01-22_080000_ημερήσιο.db'), T, { size: 1000 })).toBe(false);
  });
  it('is due when the newest daily copy is older than the last restore', () => {
    const l = list('ilh_2027-01-22_080000_ημερήσιο.db');
    expect(dailyDue(l, T, { size: 1000, restoredAt: '2027-01-22_090000' })).toBe(true);
    expect(dailyDue(l, T, { size: 1000, restoredAt: '2027-01-22_070000' })).toBe(false);
    expect(
      dailyDue([...l, ...list('ilh_2027-01-22_091000_ημερήσιο.db')], T, {
        size: 1000,
        restoredAt: '2027-01-22_090000',
      }),
    ).toBe(false);
  });
  it('is due when the newest daily copy is under half the size of the live data (the empty database)', () => {
    const small = [info('ilh_2027-01-22_103000_ημερήσιο.db', 68_000)];
    expect(dailyDue(small, T, { size: 4_800_000 })).toBe(true);
    expect(dailyDue(small, T, { size: 100_000 })).toBe(false);
    expect(dailyDue(small, T, { size: 0 })).toBe(false);
  });
});

describe('a copy brought in (P-225)', () => {
  it('keeps the day and the hour of its own name; a taken name gets a number', () => {
    const taken = new Set<string>();
    const a = importName('ilh_2027-01-21_075112_usb.db', new Date(2027, 0, 22, 10, 0, 0), (n) => taken.has(n));
    expect(a).toBe('ilh_2027-01-21_075112_από-αρχείο.db');
    taken.add(a);
    expect(importName('ilh_2027-01-21_075112_usb.db', new Date(), (n) => taken.has(n))).toBe(
      'ilh_2027-01-21_075112_από-αρχείο-2.db',
    );
  });
  it('takes the time of the file for any other name', () => {
    expect(importName('ilh.db', new Date(2027, 0, 5, 7, 8, 9), () => false)).toBe(
      'ilh_2027-01-05_070809_από-αρχείο.db',
    );
  });
});

describe('the unit form that is not on this PC (P-224)', () => {
  it('the kept copy of the form fills in its place, with a warning', async () => {
    const dir = tmp();
    const buf = Buffer.from('unit form bytes');
    const { tplHash } = await import('../src/main/shared/forms/cellFill');
    const hash = tplHash(buf);
    await keepCopy(dir, hash, buf);
    const s = fakeState();
    const map = { id: 'm1', kind: 'hkai', name: 'ΗΚΑΛ ΜΟΝΑΔΑΣ', sheet: 'S', hash, done: true, slots: [] };
    const withMap = { ...s, settings: { ...s.settings, cellMaps: [map] } } as never;
    const got = await keptForMissing(dir, withMap, 'hkai', '/gone/ΗΚΑΛ ΜΟΝΑΔΑΣ.xlsx');
    expect(got?.equals(buf)).toBe(true);
    expect(await keptForMissing(dir, withMap, 'outs', '/gone/ΗΚΑΛ ΜΟΝΑΔΑΣ.xlsx')).toBeNull();
    expect(await keptForMissing(dir, withMap, 'hkai', '/gone/ΑΛΛΟ.xlsx')).toBeNull();
    expect(await keptForMissing(dir, withMap, 'hkai', '/gone/ΗΚΑΛ ΜΟΝΑΔΑΣ.xls')).toBeNull();
    expect(await keptForMissing(dir, fakeState(), 'hkai', '/gone/ΗΚΑΛ ΜΟΝΑΔΑΣ.xlsx')).toBeNull();
    expect(keptWarning('/gone/ΗΚΑΛ ΜΟΝΑΔΑΣ.xlsx')).toBe(
      'Βγήκε με το αντίγραφο του εντύπου που κράτησε η εφαρμογή (δεν βρέθηκε το ΗΚΑΛ ΜΟΝΑΔΑΣ.xlsx).',
    );
  });
  it('a folder that cannot be made gives the default folder with a warning', () => {
    const d = tmp();
    const blocker = path.join(d, 'file');
    fs.writeFileSync(blocker, 'x');
    const fallback = path.join(d, 'default');
    const r = outDirFor(path.join(blocker, 'sub'), fallback, 'E:\\Excel');
    expect(r.dir).toBe(fallback);
    expect(r.warn).toBe('Ο φάκελος E:\\Excel δεν υπάρχει σε αυτόν τον υπολογιστή. Γράφτηκε στο ' + fallback + '.');
    const ok = outDirFor(path.join(d, 'new', 'month'), fallback);
    expect(ok).toEqual({ dir: path.join(d, 'new', 'month') });
    expect(fs.existsSync(ok.dir)).toBe(true);
  });
  it('dirUsable: a folder, or a folder that can be made, but not a path through a file', () => {
    const d = tmp();
    fs.writeFileSync(path.join(d, 'file'), 'x');
    expect(dirUsable(d)).toBe(true);
    expect(dirUsable(path.join(d, 'not', 'yet'))).toBe(true);
    expect(dirUsable(path.join(d, 'file', 'sub'))).toBe(false);
  });
  it('«Σήμερα» lists the missing form files and folders', () => {
    const st = {
      sources: [],
      forms: [],
      lost: [
        { what: 'form' as const, path: 'D:\\Έντυπα\\ΥΠΗΡΕΣΙΕΣ.xlsx' },
        { what: 'dir' as const, path: 'E:\\Excel' },
      ],
    };
    const lines = sourceAlertLines(st, '2027-01-22');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('ΥΠΗΡΕΣΙΕΣ.xlsx');
    expect(lines[1]).toContain('E:\\Excel');
    expect(sourceAlertLines({ sources: [], forms: [] }, '2027-01-22')).toEqual([]);
  });
});

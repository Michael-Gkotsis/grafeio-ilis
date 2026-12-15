// PR 2.27: the folder in every file message, the «Ιστορικό» row, the USB words, the keep rule, the temp sweep (P-172 a, P-010, P-093, P-223, P-176 a).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { dirTail, folderTail } from '../src/core/lib/folderTail';
import { fileWhere } from '../src/renderer/shared/lib/folderTail';
import { handlePrinted } from '../src/core/commands/handlers/settings';
import { usbToDelete } from '../src/main/features/diag/usbKeep';
import { usbDoneText } from '../src/renderer/shared/model/usbText';
import { isOwnTmp, sweepTmp } from '../src/main/shared/tmpSweep';
import { fakeState } from './fixtures';

describe('the folder of a file in words', () => {
  it('names the last folders, Documents as Έγγραφα, the drive of a stick', () => {
    expect(folderTail('C:\\Users\\x\\Documents\\Γραφείο Ίλης\\2027-01\\ΗΚΑΙ 08-01-2027.xlsx')).toBe(
      'Έγγραφα › Γραφείο Ίλης › 2027-01',
    );
    expect(folderTail('E:\\ΦΡΟΥΡΑ\\ΦΡΟΥΡΑ 09-01-2027.xlsx')).toBe('E: › ΦΡΟΥΡΑ');
    expect(dirTail('/media/usb/Χαρτιά')).toBe('media › usb › Χαρτιά');
    expect(folderTail('ΗΚΑΙ.xlsx')).toBe('');
  });
  it('fileWhere = the name and where it went', () => {
    expect(fileWhere('E:\\ΦΡΟΥΡΑ\\ΦΡΟΥΡΑ 09-01-2027.xlsx')).toBe('ΦΡΟΥΡΑ 09-01-2027.xlsx στο E: › ΦΡΟΥΡΑ');
    expect(fileWhere('ΗΚΑΙ.xlsx')).toBe('ΗΚΑΙ.xlsx');
  });
  it('the «Ιστορικό» row of a made paper names the folder; an older caller gives the old text', () => {
    const s = fakeState();
    const r = handlePrinted(s, {
      t: 'printed',
      date: '2027-01-09',
      at: '07:35',
      files: ['ΦΡΟΥΡΑ.xlsx'],
      dir: 'E:\\ΦΡΟΥΡΑ\\2027-01',
    });
    expect(r.text).toBe('Βγήκε ΦΡΟΥΡΑ.xlsx · Φάκελος: E: › ΦΡΟΥΡΑ › 2027-01');
    const old = handlePrinted(s, { t: 'printed', date: '2027-01-09', at: '07:35', files: ['ΦΡΟΥΡΑ.xlsx'] });
    expect(old.text).toBe('Βγήκε ΦΡΟΥΡΑ.xlsx');
  });
});

describe('USB copy', () => {
  it('the message says where, what it holds and how many stay', () => {
    const t = usbDoneText({
      file: 'E:\\Γραφείο Ίλης αντίγραφα\\ilh_2027-01-21_075124_usb.db',
      dir: 'E:\\Γραφείο Ίλης αντίγραφα',
      kept: 10,
    });
    expect(t).toContain('E:\\Γραφείο Ίλης αντίγραφα');
    expect(t).toContain('τα δεδομένα, τις εικόνες, τα έντυπα της μονάδας και τους χάρτες');
    expect(t).toContain('Κρατιούνται τα τελευταία 10 αντίγραφα');
  });
  it('only the app copies beyond the newest 10 go; other files never', () => {
    const copies = Array.from({ length: 12 }, (_, i) => `ilh_2027-01-${String(i + 1).padStart(2, '0')}_075124_usb.db`);
    const others = [
      'ilh_2027-01-05_070000_από-αρχείο.db',
      'ilh_2027-01-05_070000_ημερήσιο.db',
      'ΦΡΟΥΡΑ.xlsx',
      'notes.txt',
      'ilh_2027-01-03_075124_usb.db.1-2.3.tmp',
    ];
    const gone = usbToDelete([...others, ...copies], 10);
    expect(gone).toEqual(['ilh_2027-01-02_075124_usb.db', 'ilh_2027-01-01_075124_usb.db']);
    expect(usbToDelete(copies.slice(0, 10), 10)).toEqual([]);
  });
});

describe('temp files of a power cut', () => {
  it('only the pattern of the safe write matches', () => {
    expect(isOwnTmp('ilh.db.4120.7.tmp')).toBe(true);
    expect(isOwnTmp('ΗΚΑΙ 08-01-2027.xlsx.4120-2.13.tmp')).toBe(true);
    expect(isOwnTmp('ilh_2027-01-21_075124_usb.db.4120.1.tmp')).toBe(true);
    expect(isOwnTmp('notes.tmp')).toBe(false);
    expect(isOwnTmp('ilh.db.restore.tmp')).toBe(false);
    expect(isOwnTmp('~$ΗΚΑΙ.xlsx')).toBe(false);
    expect(isOwnTmp('plan.txt.1.2.tmp')).toBe(false);
  });
  it('removes old leftovers in the folder and its month folder; keeps young files and every other file', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-'));
    const month = path.join(root, '2027-01');
    const other = path.join(root, 'ΑΛΛΟΣ');
    fs.mkdirSync(month);
    fs.mkdirSync(other);
    const put = (f: string, ageMin: number) => {
      fs.writeFileSync(f, 'x');
      const t = new Date(Date.now() - ageMin * 60000);
      fs.utimesSync(f, t, t);
    };
    put(path.join(root, 'ilh.db.1.1.tmp'), 60);
    put(path.join(month, 'ΗΚΑΙ.xlsx.1-2.5.tmp'), 60);
    put(path.join(root, 'ilh.db.1.2.tmp'), 1); // a write that may still run
    put(path.join(root, 'user.tmp'), 600);
    put(path.join(root, 'ΦΡΟΥΡΑ.xlsx'), 600);
    put(path.join(other, 'ilh.db.1.3.tmp'), 600); // not a month folder
    const gone = sweepTmp([root, path.join(root, 'missing')]);
    expect(gone.map((f) => path.relative(root, f)).sort()).toEqual(
      ['2027-01/ΗΚΑΙ.xlsx.1-2.5.tmp'.replace('/', path.sep), 'ilh.db.1.1.tmp'].sort(),
    );
    expect(fs.existsSync(path.join(root, 'ilh.db.1.2.tmp'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'user.tmp'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'ΦΡΟΥΡΑ.xlsx'))).toBe(true);
    expect(fs.existsSync(path.join(other, 'ilh.db.1.3.tmp'))).toBe(true);
  });
});

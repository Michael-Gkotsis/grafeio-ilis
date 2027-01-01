// The checks of `armoryPreview` / `armoryExport`, the history line and the file names, without Electron.
import { describe, expect, it } from 'vitest';
import { armoryFileName } from '../src/core/forms/fileNames';
import { ARMORY_PRINT, auditText } from '../src/main/features/armoryPrint/words';
import { guardError, isWeaponPaper } from '../src/main/ipc/guards';
import { fakeState } from './fixtures';

const job = { what: 'room' as const, keys: ['w1'], day: '2027-01-01' };

describe('what main accepts', () => {
  it('takes a whole job and refuses a broken one', () => {
    expect(isWeaponPaper(job)).toBe(true);
    expect(isWeaponPaper({ ...job, what: 'rack', keys: ['w1|a'], pics: [{ plan: 'w1', png: 'x' }] })).toBe(true);
    for (const bad of [
      null,
      { ...job, what: 'plan' },
      { ...job, keys: 'w1' },
      { ...job, keys: Array(201).fill('a') },
      { ...job, day: '1/1/2027' },
      { ...job, pics: [{ plan: 1, png: 'x' }] },
      { ...job, pics: Array.from({ length: 61 }, () => ({ plan: 'a', png: 'x' })) },
    ])
      expect(isWeaponPaper(bad)).toBe(false);
  });
  it('answers both methods with a Greek reason', () => {
    expect(guardError('armoryPreview', [job])).toBeUndefined();
    expect(guardError('armoryExport', [job, 'pdf'])).toBeUndefined();
    expect(guardError('armoryExport', [job, 'doc'])).toContain('οπλαποθήκης');
    expect(guardError('armoryPreview', [{ what: 'room' }])).toContain('οπλαποθήκης');
  });
});

describe('the words', () => {
  it('says what went out and how', () => {
    expect(auditText(job, 'pdf')).toBe('Οπλαποθήκη: σχέδιο (PDF)');
    expect(auditText({ ...job, what: 'rack' }, 'print')).toBe('Οπλαποθήκη: οπλοβαστός (εκτύπωση)');
    expect(ARMORY_PRINT).toEqual({ room: 'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ', rack: 'ΟΠΛΟΒΑΣΤΟΙ' });
  });
  it('gives each paper its own file name, also with the user’s own name', () => {
    const st = fakeState(1).settings;
    const name = (r: string[]) => armoryFileName(st, r, '2027-01-01');
    expect([name([]), name(['ΟΠΛΟΒΑΣΤΟΣ Α']), name(['Α', 'Β'])]).toEqual([
      'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ 01-01-2027.xlsx',
      'ΟΠΛΟΒΑΣΤΟΣ Α 01-01-2027.xlsx',
      'ΟΠΛΟΒΑΣΤΟΙ 01-01-2027.xlsx',
    ]);
    const own = { ...st, fileNames: { per: { weaponPlans: { name: 'ΤΑ ΟΠΛΑ' } } } };
    expect(armoryFileName(own, ['ΟΠΛΟΒΑΣΤΟΣ Α'], '2027-01-01')).toContain('ΤΑ ΟΠΛΑ ΟΠΛΟΒΑΣΤΟΣ Α');
  });
});

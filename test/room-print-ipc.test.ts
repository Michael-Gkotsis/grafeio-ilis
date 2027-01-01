// The checks of `roomPreview` / `roomExport`, the history line and the file names, without Electron.
import { describe, expect, it } from 'vitest';
import { roomFileName } from '../src/core/forms/fileNames';
import { ROOMS_PRINT, auditText } from '../src/main/features/roomPrint/words';
import { guardError, isRoomPaper } from '../src/main/ipc/guards';
import { isPngPicture } from '../src/main/shared/images/png';
import { paperWorld } from './support/room-paper-world';

const job = { what: 'plan' as const, rooms: ['a'], day: '2027-01-01' };

/** The first bytes of a PNG of `w` × `h`. */
function png(w: number, h: number): string {
  const b = Buffer.alloc(33);
  b.writeUInt32BE(0x89504e47, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12);
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b.toString('base64');
}

describe('what main accepts', () => {
  it('takes a whole job and refuses a broken one', () => {
    expect(isRoomPaper(job)).toBe(true);
    expect(isRoomPaper({ ...job, pics: [{ plan: 'a', png: 'x' }] })).toBe(true);
    for (const bad of [
      null,
      { ...job, what: 'x' },
      { ...job, rooms: 'a' },
      { ...job, day: '1/1/2027' },
      { ...job, pics: [{ plan: 1, png: 'x' }] },
      { ...job, pics: Array.from({ length: 61 }, () => ({ plan: 'a', png: 'x' })) },
    ])
      expect(isRoomPaper(bad)).toBe(false);
  });
  it('answers both methods with a Greek reason', () => {
    expect(guardError('roomPreview', [job])).toBeUndefined();
    expect(guardError('roomExport', [job, 'pdf'])).toBeUndefined();
    expect(guardError('roomExport', [job, 'doc'])).toContain('θαλάμων');
    expect(guardError('roomPreview', [{ what: 'plan' }])).toContain('θαλάμων');
  });
  it('takes only a real PNG of a sensible size', () => {
    expect(isPngPicture(png(2000, 1000))).toBe(true);
    expect(isPngPicture(png(9000, 10))).toBe(false);
    expect(isPngPicture(Buffer.from('<svg/>'.padEnd(40)).toString('base64'))).toBe(false);
    expect(isPngPicture(png(10, 10) + '"')).toBe(false);
    expect(isPngPicture(undefined)).toBe(false);
  });
});

describe('the words', () => {
  it('says what went out and how', () => {
    expect(auditText(job, 'pdf')).toBe('Θάλαμοι: κάτοψη (PDF)');
    expect(auditText({ ...job, what: 'labels' }, 'print')).toBe('Θάλαμοι: καρτελάκια (εκτύπωση)');
    expect(ROOMS_PRINT).toBe('ΚΑΤΟΨΗ ΘΑΛΑΜΩΝ');
  });
  it('gives each paper its own file name, also with the user’s own name', () => {
    const st = paperWorld().settings;
    const names = (['plan', 'cover', 'labels'] as const).map((w) => roomFileName(st, w, '2027-01-01'));
    expect(names[0]).toContain('ΚΑΤΟΨΗ ΘΑΛΑΜΩΝ');
    expect(names[0]).toContain('01-01-2027');
    expect(new Set(names).size).toBe(3);
    const own = { ...st, fileNames: { per: { roomPlans: { name: 'ΘΑΛΑΜΟΙ ΜΑΣ' } } } };
    expect(roomFileName(own, 'cover', '2027-01-01')).toContain('ΘΑΛΑΜΟΙ ΜΑΣ ΚΑΛΥΨΗ');
  });
});

// «Τι άλλαξε» of the update: trailer lines, the manifest `log`, and the window rules.
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script without types
import { buildLog, manifestNotes, parseNotes } from '../scripts/updNotes.mjs';
import { parseManifest } from '../src/main/update';
import { NO_LINES, cmpVer, linesSince } from '../src/renderer/features/update/model/changes';

const base = {
  version: '1.0.412',
  date: '2026-12-17',
  electron: '22.3.27',
  app: { file: 'GrafeioIlis-app-1.0.412.zip', size: 1700000, sha256: 'a'.repeat(64) },
};

describe('parseNotes / buildLog', () => {
  it('keeps trimmed non-empty lines, cut to 200', () => {
    expect(parseNotes(' α \n\n β\n' + 'x'.repeat(300))).toEqual(['α', 'β', 'x'.repeat(200)]);
  });
  it('drops versions with no line and caps lines', () => {
    const log = buildLog([
      { v: '1.0.3', notes: ['a'] },
      { v: '1.0.2', notes: [] },
      { v: '1.0.1', notes: Array.from({ length: 400 }, (_, i) => 'n' + i) },
    ]);
    expect(log.map((e: { v: string }) => e.v)).toEqual(['1.0.3', '1.0.1']);
    expect(log.reduce((n: number, e: { notes: string[] }) => n + e.notes.length, 0)).toBe(300);
  });
});

describe('manifestNotes with a fake git', () => {
  const fake = (...a: string[]) => {
    if (a[0] === 'tag') return 'v1.0.411\nv1.0.410\nv1.0.409\n';
    const r = a[a.length - 1];
    if (r === 'v1.0.411..HEAD') return 'Νέα γραμμή Α\n\nΝέα γραμμή Β\n';
    if (r === 'v1.0.410..v1.0.411') return 'Γραμμή 411\n';
    if (r === 'v1.0.409..v1.0.410') return '\n';
    throw new Error('unexpected ' + a.join(' '));
  };
  it('notes since the last tag, log newest first without empty versions', () => {
    const r = manifestNotes(fake, '1.0.412');
    expect(r.notes).toEqual(['Νέα γραμμή Α', 'Νέα γραμμή Β']);
    expect(r.log).toEqual([
      { v: '1.0.412', notes: ['Νέα γραμμή Α', 'Νέα γραμμή Β'] },
      { v: '1.0.411', notes: ['Γραμμή 411'] },
    ]);
  });
  it('no tags: empty', () => {
    expect(manifestNotes(() => '', '1.0.1')).toEqual({ notes: [], log: [] });
    expect(
      manifestNotes(() => {
        throw new Error('no git');
      }, '1.0.1'),
    ).toEqual({ notes: [], log: [] });
  });
});

describe('parseManifest log', () => {
  it('an old manifest without log still works', () => {
    const m = parseManifest({ ...base, notes: ['α'] });
    expect(m.notes).toEqual(['α']);
    expect(m.log).toEqual([]);
  });
  it('drops junk entries and never throws', () => {
    const m = parseManifest({
      ...base,
      notes: [],
      log: [
        null,
        5,
        { v: 'x', notes: ['a'] },
        { v: '1.0.411', notes: 'no' },
        { v: '1.0.411', notes: ['ok', '', 3] },
        { v: '1.0.410', notes: [] },
      ],
    });
    expect(m.log).toEqual([{ v: '1.0.411', notes: ['ok'] }]);
    expect(parseManifest({ ...base, notes: [], log: 'junk' }).log).toEqual([]);
  });
  it('caps versions and lines', () => {
    const log = Array.from({ length: 100 }, (_, i) => ({ v: '1.0.' + (500 - i), notes: ['a', 'b', 'c', 'd', 'e'] }));
    const m = parseManifest({ ...base, notes: [], log });
    expect(m.log?.length).toBe(60);
    expect(m.log?.reduce((n, e) => n + e.notes.length, 0)).toBeLessThanOrEqual(300);
  });
});

describe('linesSince', () => {
  const avail = {
    version: '1.0.412',
    notes: ['τελευταία'],
    log: [
      { v: '1.0.412', notes: ['τελευταία'] },
      { v: '1.0.411', notes: ['μέση'] },
      { v: '1.0.9', notes: ['παλιά'] },
      { v: '1.0.100', notes: ['εκατό'] },
    ],
  };
  it('numeric compare', () => {
    expect(cmpVer('1.0.100', '1.0.9')).toBeGreaterThan(0);
  });
  it('lists every newer version, newest first', () => {
    expect(linesSince(avail, '1.0.9').map((g) => g.v)).toEqual(['1.0.412', '1.0.411', '1.0.100']);
    expect(linesSince(avail, '1.0.411').map((g) => g.v)).toEqual(['1.0.412']);
  });
  it('without log uses notes of the offered version', () => {
    expect(linesSince({ version: '1.0.412', notes: ['α'] }, '1.0.1')).toEqual([{ v: '1.0.412', notes: ['α'] }]);
  });
  it('no line: empty (the window says the fallback)', () => {
    expect(linesSince({ version: '1.0.412', notes: [] }, '1.0.1')).toEqual([]);
    expect(NO_LINES).toBe('Διορθώσεις και βελτιώσεις.');
  });
});

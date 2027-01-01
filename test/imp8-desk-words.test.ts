// Step 8 g: a sentence that names a desk says «το 2ο Γραφείο» but «το γραφείο «Γραμματεία»».
import { describe, expect, it } from 'vitest';
import { deskRefusal, droppedText, type OrgFile } from '../src/core/org';
import { deskNoun } from '../src/core/org/officeWord';
import { ownFieldRefusal } from '../src/core/people/ownFields';
import { deskNote } from '../src/renderer/shared/model/deskNote';
import { answerLine, fromLine, waitLine } from '../src/renderer/widgets/proposals/model/view';
import { proposeIntro, sendLabel } from '../src/renderer/features/propose/model/words';
import { desksReadOnly, levelReadOnly } from '../src/renderer/pages/settings/model/deskView';

const org = (desk: string): OrgFile =>
  ({
    self: { id: 'u', level: 'unit', name: 'Μονάδα Δοκιμής' },
    children: [],
    remindDays: 1,
    desks: [
      { id: 'main', name: 'Κύριο γραφείο' },
      { id: 'd2', name: desk, areas: ['duty'] },
    ],
  }) as OrgFile;

const prop = (name: string) =>
  ({
    id: 'p1',
    at: '2026-12-15T10:00',
    from: 'd2',
    fromName: name,
    to: 'd2',
    toName: name,
    text: 'x',
    why: 'y',
    cmd: {},
  }) as never;

describe('deskNoun', () => {
  it('keeps «…ο Γραφείο» and quotes any other name', () => {
    expect(deskNoun('2ο Γραφείο')).toBe('2ο Γραφείο');
    expect(deskNoun('Κύριο γραφείο')).toBe('Κύριο γραφείο');
    expect(deskNoun('Γραμματεία')).toBe('γραφείο «Γραμματεία»');
  });
});

describe('the sentences that name a desk', () => {
  it('the note, the refusal and the cut command', () => {
    expect(deskNote(org('Γραμματεία'), 'guard')).toBe('Τις υπηρεσίες τις αλλάζει το γραφείο «Γραμματεία».');
    expect(deskNote(org('2ο Γραφείο'), 'guard')).toBe('Τις υπηρεσίες τις αλλάζει το 2ο Γραφείο.');
    expect(deskRefusal(org('Γραμματεία'), ['duty'])).toBe('Αυτό το αλλάζει το γραφείο «Γραμματεία».');
    expect(droppedText(org('Γραμματεία'), ['duty'])).toContain('(τα αλλάζει το γραφείο «Γραμματεία»)');
    expect(desksReadOnly(org('x'))).toBe('Τα γραφεία τα αλλάζει το Κύριο γραφείο.');
    expect(levelReadOnly(org('x'))).toBe('Το επίπεδο και το όνομα τα αλλάζει το Κύριο γραφείο.');
  });
  it('own fields', () => {
    const f = { id: 'f1', desk: 'd2', name: 'Α', kind: 'text', who: 'p', vals: {} } as never;
    const g = { id: 'f1', desk: 'd2', name: 'Β', kind: 'text', who: 'p', vals: {} } as never;
    expect(ownFieldRefusal([f], [g], 'main', { d2: 'Γραμματεία' }, true)).toBe(
      'Αυτό το πεδίο το αλλάζει το γραφείο «Γραμματεία».',
    );
  });
  it('proposals', () => {
    const ask = { error: 'Όχι.', to: { id: 'd2', name: 'Γραμματεία' }, cmd: {} } as never;
    expect(proposeIntro(ask)).toContain('στο γραφείο «Γραμματεία»');
    expect(sendLabel(ask)).toBe('Στείλε στο γραφείο «Γραμματεία»');
    expect(waitLine(prop('Γραμματεία'))).toBe('Περιμένει απάντηση από το γραφείο «Γραμματεία»');
    expect(waitLine(prop('2ο Γραφείο'))).toBe('Περιμένει απάντηση από 2ο Γραφείο');
    expect(fromLine(prop('2ο Γραφείο'))).toBe('Από 2ο Γραφείο · 15/12 10:00');
    expect(fromLine(prop('Γραμματεία'))).toContain('Από το γραφείο «Γραμματεία»');
    expect(answerLine({ ...(prop('Γραμματεία') as object), answer: { yes: true, text: 'ok' } } as never)).toBe(
      'Το γραφείο «Γραμματεία» είπε ναι: ok',
    );
  });
});

// PR 1.2: the words of the import window, the «Γρήγορη εισαγωγή» without headings, and the hold after «Επαναφορά ΕΣΣΟ».
import { describe, expect, it } from 'vitest';
import type { ImportPreview } from '../src/shared/api';
import { missingText, needsCheck, nothingChanges, seatsText } from '../src/renderer/pages/settings/model/rosterView';
import { sourceAlertLines } from '../src/renderer/widgets/sources-alert/model/view';
import { checkRows, emptyRow, parsePaste } from '../src/shared/quickAdd';

const pv = (o: Partial<ImportPreview> = {}): ImportPreview => ({
  ok: true,
  token: 't',
  file: 'f.xlsx',
  total: 3,
  active: 3,
  added: 0,
  updated: 3,
  missing: 0,
  warnings: [],
  essos: '',
  skipped: [],
  declared: null,
  found: 3,
  suspicious: [],
  changes: [],
  same: 3,
  newNames: [],
  backNames: [],
  missingNames: [],
  outNames: [],
  unmatched: [],
  seatsOut: 0,
  seatsMissing: 0,
  notRoster: '',
  ...o,
});

describe('το παράθυρο εισαγωγής', () => {
  it('το κείμενο ακολουθεί το κουτί και δεν λέει ποτέ ότι σβήνει', () => {
    const p = pv({ missing: 2, missingNames: ['Α Α', 'Β Β'] });
    expect(missingText(p, false)).toMatch(/Μένουν σε δύναμη/);
    expect(missingText(p, true)).toMatch(/Θα βγουν εκτός δύναμης/);
    expect(missingText(p, true) + missingText(p, false)).not.toMatch(/σβήνονται/);
    expect(missingText(pv(), false)).toBe('Όλοι της εφαρμογής βρέθηκαν στο αρχείο.');
  });
  it('θέσεις: μετράνε του κουτιού μόνο όταν είναι τσεκαρισμένο', () => {
    const p = pv({ seatsOut: 1, seatsMissing: 2 });
    expect(seatsText(p, false)).toBe('1 θέση υπηρεσίας από σήμερα θα αδειάσουν.');
    expect(seatsText(p, true)).toMatch(/^3 θέσεις/);
  });
  it('τίποτα δεν αλλάζει: το κουμπί κλείνει', () => {
    expect(nothingChanges(pv(), false)).toBe(true);
    expect(nothingChanges(pv({ added: 1 }), false)).toBe(false);
    expect(nothingChanges(pv({ missing: 1 }), false)).toBe(true);
    expect(nothingChanges(pv({ missing: 1 }), true)).toBe(false);
  });
  it('«Δεν μοιάζει με Δυναμολόγιο» θέλει δεύτερο πάτημα', () => {
    expect(needsCheck(pv({ notRoster: 'Δεν μοιάζει με Δυναμολόγιο: …' }))).toBe(true);
    expect(needsCheck(pv())).toBe(false);
  });
});

describe('Γρήγορη εισαγωγή χωρίς επικεφαλίδες (P-252)', () => {
  const t = '1\t170608948\tΠΑΠΑΣ\tΝΙΚΟΣ\tΓΙΩΡΓΟΣ\t6912345678\t3\n2\t170608949\tΓΕΩΡΓΙΟΥ\tΠΕΤΡΟΣ\tΚΩΣΤΑΣ\t6987654321\t4';
  it('Α/Α, ΑΣΜ και κινητό βρίσκονται από τα ψηφία', () => {
    expect(parsePaste(t, 2)![0]).toEqual({
      asm: '170608948',
      last: 'ΠΑΠΑΣ',
      first: 'ΝΙΚΟΣ',
      father: 'ΓΙΩΡΓΟΣ',
      phone: '6912345678',
      room: '3',
    });
  });
  it('επώνυμο με ψηφία είναι κόκκινη γραμμή', () => {
    const r = { ...emptyRow(), last: '170608948', first: 'ΠΑΠΑΣ' };
    expect(checkRows([], [r])[0]).toMatch(/ψηφία/);
  });
});

describe('μετά την «Επαναφορά ΕΣΣΟ» (P-254)', () => {
  it('το Excel που περιμένει λέει γιατί και δείχνει πρώτα «Ενημέρωση Excel»', () => {
    const hold = 'Η σειρά άλλαξε στις 08/12/2026 (Επαναφορά ΕΣΣΟ) και …';
    const st = { sources: [{ kind: 'people', file: 'C:\\x\\d.xlsx', exists: true, hold }], forms: [] } as never;
    const line = sourceAlertLines(st, '2026-12-08')[0];
    expect(line).toMatch(/η σειρά άλλαξε στις 08\/12\/2026 · πάτα πρώτα «Ενημέρωση Excel»/);
  });
});

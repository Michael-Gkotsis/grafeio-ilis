// PR 2.10: the words of the day line, the print button name, «ΝΟΕΜΒΡΙΟΣ» vs this month (P-127 P-230a).
import { describe, expect, it } from 'vitest';
import { openDayText } from '../src/renderer/shared/ui';
import { bindingForPick } from '../src/renderer/pages/settings/model/sourcesView';

describe('PR 2.10 words', () => {
  it('says why the day is tomorrow', () => {
    expect(openDayText('13:00')).toBe('Δείχνει αύριο (μετά τις 13:00)');
  });
  it('a duty file opens on the sheet of this month when it reads', () => {
    const grid = (name: string) => ({
      name,
      rows: [
        [name === 'ΝΟΕΜΒΡΙΟΣ' ? 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΝΟΕΜΒΡΙΟΥ 2026' : 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΔΕΚΕΜΒΡΙΟΥ 2026'],
        ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', ...Array.from({ length: 28 }, (_, i) => i + 1)],
        ...Array.from({ length: 5 }, (_, i) => [i + 1, 'ΣΤΡ', 'ΑΛΦΑ ' + i, ...Array.from({ length: 28 }, () => '')]),
      ],
    });
    const b = bindingForPick(
      'duties',
      { file: 'x.xlsx', sheets: [grid('ΝΟΕΜΒΡΙΟΣ'), grid('ΔΕΚΕΜΒΡΙΟΣ')] } as never,
      '2026-12-09',
    );
    expect(
      bindingForPick('duties', { file: 'x.xlsx', sheets: [grid('ΝΟΕΜΒΡΙΟΣ'), grid('ΔΕΚΕΜΒΡΙΟΣ')] } as never).sheet,
    ).toBe('ΝΟΕΜΒΡΙΟΣ');
    expect(b.sheet).toBe('ΔΕΚΕΜΒΡΙΟΣ');
  });
});

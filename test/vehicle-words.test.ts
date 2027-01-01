// The words of the rows and of the card of «Οχήματα». Fake data, pure.
import { describe, expect, it } from 'vitest';
import type { Asset, AssetCat, AssetEvent } from '../src/core/model/assets';
import { eventLine, nextCell, putLabel, shortDay, stateWord } from '../src/renderer/pages/vehicles/model/words';

const D = '2026-11-24';
const cat = { id: 'tr', name: 'Τροχοφόρα', kind: 'vehicle' } as AssetCat;
const a = (over: Partial<Asset> = {}): Asset =>
  ({ id: 'v', cat: 'tr', type: 'T', no: 'ΕΣ 1', state: 'ok', ...over }) as Asset;

describe('words of «Οχήματα»', () => {
  it('a day of this year is short, of another year whole', () => {
    expect(shortDay('2026-12-04', D)).toBe('04/12');
    expect(shortDay('2027-04-14', D)).toBe('14/04/2027');
    expect(putLabel({ next: '2027-04-14' }, cat, D)).toBe('Βάλε 14/04/2027');
    expect(putLabel({ nextKm: 75000 }, cat, D)).toBe('Βάλε στα 75.000 χλμ');
  });
  it('state: out of use is red, a reading today means «Σε κίνηση»', () => {
    expect(stateWord(a({ state: 'repair' }), [], D)).toEqual({ text: 'Προς επισκευή', bad: true });
    expect(stateWord(a(), [], D)).toEqual({ text: 'Διαθέσιμο', bad: false });
    expect(stateWord(a(), [{ id: 'e', aid: 'v', date: D, what: 'km', km: 1 }] as AssetEvent[], D).text).toBe(
      'Σε κίνηση',
    );
  });
  it('the next maintenance of a row: the text, the colour and both ways in the tip', () => {
    expect(nextCell(a(), cat, D, 30)).toBeNull();
    const c = nextCell(a({ maint: { next: '2026-12-04', nextKm: 9000 } }), cat, D, 30)!;
    expect(c).toMatchObject({ text: '04/12', tone: 'warn', frac: null });
    expect(c.tip).toBe('Επόμενη συντήρηση: 04/12/2026 ή στα 9.000 χλμ, όποιο έρθει πρώτο');
    expect(nextCell(a({ maint: { next: '2026-11-01' } }), cat, D, 30)!.tone).toBe('bad');
  });
  it('the lines of «Τελευταία»', () => {
    const e = (over: Partial<AssetEvent>) => ({ id: 'e', aid: 'v', date: D, ...over }) as AssetEvent;
    expect(eventLine(e({ what: 'fuel', litres: 120, km: 70512 }), cat)).toBe('Γέμισμα 120 λίτρα, 70.512 χλμ');
    expect(eventLine(e({ what: 'maint', km: 66020, text: 'λάδια' }), cat)).toMatch(/, 66\.020 χλμ: λάδια$/);
  });
});

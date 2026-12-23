// «Εξαγωγή ατομικής καρτέλας»: what main checks and writes to the history, without Electron.
//
// Purpose: the argument checks of `cardPreview` / `cardExport` and the audit line (names of the sensitive rows, never a value).
// Does NOT: make a file, a PDF or a print (no Electron here).
// Covering for: src/main/ipc/guards.ts, src/main/features/card/words.ts.
import { describe, expect, it } from 'vitest';
import { CARD_PRINT, auditText } from '../src/main/features/card/words';
import { isCardPick, isCardWho } from '../src/main/ipc/guards';
import { SECRETS, TODAY, allPick, richState, startPick } from './support/card-world';

const s = richState();
const soldier = { k: 'p', id: 1 } as const;

describe('the arguments of a card', () => {
  it('takes a soldier or a cadre member and nothing else', () => {
    expect([soldier, { k: 'c', id: 'c1' }].every(isCardWho)).toBe(true);
    expect(
      [null, {}, { k: 'p', id: '1' }, { k: 'c', id: 1 }, { k: 'c', id: 'x'.repeat(81) }].filter(isCardWho),
    ).toEqual([]);
  });
  it('takes a whole range only, and short lists of ids', () => {
    const base = { range: { k: 'all' }, items: [], private: [] };
    expect(isCardPick(base)).toBe(true);
    expect(isCardPick({ ...base, range: { k: 'span', from: '2026-01-01', to: '2026-01-01' } })).toBe(true);
    for (const range of [
      { k: 'span', from: '2026-02-01', to: '2026-01-01' },
      { k: 'span', from: '1/1/2026', to: '2026-01-02' },
      { k: 'week' },
    ])
      expect(isCardPick({ ...base, range })).toBe(false);
    expect(isCardPick({ ...base, items: [1] })).toBe(false);
    expect(isCardPick({ ...base, items: Array.from({ length: 501 }, () => 'a') })).toBe(false);
    expect(isCardPick({ ...base, closed: 'duty' })).toBe(false);
  });
});

describe('the history line', () => {
  it('names the man and the way out', () => {
    const t = auditText(s, soldier, startPick(s, soldier), TODAY, 'xlsx');
    expect(t).toMatch(/^Εξαγωγή ατομικής καρτέλας .+ \(Excel\)$/);
    expect(auditText(s, soldier, startPick(s, soldier), TODAY, 'print')).toContain('(εκτύπωση)');
  });
  it('names the sensitive rows that went in, never their values', () => {
    const t = auditText(s, soldier, allPick(s, soldier), TODAY, 'pdf');
    expect(t).toContain('(PDF), μπήκαν και: ');
    expect(t).toContain('ΑΜΚΑ');
    for (const v of Object.values(SECRETS)) expect(t).not.toContain(v);
  });
  it('keeps the print settings of the card under one key', () => {
    expect(CARD_PRINT).toBe('ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ');
  });
});

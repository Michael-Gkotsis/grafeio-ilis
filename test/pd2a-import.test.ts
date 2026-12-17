// biome-ignore-all format: dense test code, one line per check
// PD.2a «Φέρε κι άλλους…»: the rows go in through ONE `importPeople` command; organic men never change or leave.
import { describe, it, expect } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { guestRows } from '../src/core/esso/guests';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';
import type { ImportRow } from '../src/core/model/importRow';

const G = { s: 'Δ' as const, y: 2026, from: '2026-12-17' };
const D = '2026-12-20';
const ctx: Ctx = { today: D, newId: () => 'x' };
const row = (o: Partial<ImportRow>): ImportRow => ({ rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΝΕΟΣ', first: 'ΑΛΦΑΣ', father: 'ΠΑΤΕΡΑΣ', asm: '800001', phone: '', room: 1, si: 'Ι1', role: null, essos: '', ...o }) as ImportRow;

describe('PD.2a: the guest import', () => {
  const s0 = fakeState(10);
  const s: AppState = { ...s0, settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G], sources: { people: { file: 'C:/fake/ΔΥΝΑΜΟΛΟΓΙΟ.xlsx', sheet: 'Φύλλο1', header: 0, cols: {}, write: true } } } as never };
  const file = [row({ asm: '800001' }), row({ asm: '800002', last: 'ΑΛΛΟΣ' }), row({ asm: s.people[0].asm, last: s.people[0].last, first: s.people[0].first, essos: '2026 Δ΄', active: false })];
  const made = guestRows(s, file, G, D);
  const r = apply(s, { t: 'importPeople', rows: made.rows, source: 'ΔΥΝΑΜΟΛΟΓΙΟ ΕΣΣΟ.xlsx', deactivateMissing: false }, ctx);
  it('new men come in as guests; every organic man is byte-equal and in strength', () => {
    expect(r.state.people).toHaveLength(12);
    expect(r.state.people.slice(0, 10)).toEqual(s.people);
    const added = r.state.people.slice(10);
    expect(added.every((p) => p.active && p.essos === '2026 Δ΄' && p.inOn === '2026-12-17')).toBe(true);
  });
  it('the unit binding (settings.sources) is not touched', () => { expect(r.state.settings.sources).toEqual(s.settings.sources); });
  it('it is ONE importPeople command (one history line, so one undo)', () => { expect(r.text).toMatch(/^Εισαγωγή από ΔΥΝΑΜΟΛΟΓΙΟ ΕΣΣΟ.xlsx: 2 νέα/); expect(r.source).toBe('import'); });
});

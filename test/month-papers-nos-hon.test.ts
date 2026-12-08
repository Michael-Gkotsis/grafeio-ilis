// Hospital (NOS) and honorary leave (HON) get a code on the two month papers (sim findings P-116, P-148):
// «Έλεγχος υπηρεσιών» (screen model, dayCell) and «Ημερολόγιο μήνα» (grid and Excel legend).
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/shared/domain';
import { dayCell } from '../src/core/duty/dayCell';
import { calBook, calModel } from '../src/core/cadre/monthCal';
import { dutyStats, monthStats } from '../src/shared/rules';
import { live } from '../src/shared/ranks';
import { checkSheet } from '../src/renderer/shared/lib/sheets/check';
import { fakeState } from './fixtures';

const YM = '2026-11';
const st = (id: string, pid: number, type: string, from: string, to: string, kind?: string) =>
  ({ id, pid, type, from, to, ...(kind ? { kind } : {}) }) as AppState['statuses'][number];
const mk = (extra: Partial<AppState['settings']> = {}): AppState => {
  const s = fakeState(6);
  return {
    ...s,
    people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })),
    settings: { ...s.settings, ...extra },
    statuses: [st('a', 1, 'NOS', '2026-11-10', '2026-11-12'), st('b', 2, 'HON', '2026-11-10', '2026-11-11')],
  };
};
const cell = (s: AppState, pid: number, d: string) =>
  dayCell(
    s,
    live(s),
    pid,
    d,
    '',
    s.people.find((p) => p.id === pid),
  );

describe('ΝΟΣ και Τ.Α στα χαρτιά του μήνα', () => {
  it('Έλεγχος: νοσοκομείο = ΝΟΣ, τιμητική = Τ.Α, απουσία', () => {
    const s = mk();
    expect(cell(s, 1, '2026-11-11')).toMatchObject({ text: 'ΝΟΣ', abs: true, plain: true });
    expect(cell(s, 2, '2026-11-10')).toMatchObject({ text: 'Τ.Α', abs: true });
    expect(cell(s, 1, '2026-11-13').text).toBe(''); // after the status: free
  });
  it('ο δικός κωδικός του ΝΟΣ από τα «Κωδικοί…»', () => {
    const s = mk({ imer: { codes: { ΝΟΣ: { code: 'ΝΣ' } } } });
    expect(cell(s, 1, '2026-11-11').text).toBe('ΝΣ');
    const g = checkSheet(s, YM);
    const gr = g.rows.find((r) => r?.[1]?.v && String(r[1].v).includes(s.people[0].last))!;
    expect(gr.map((c) => c?.v)).toContain('ΝΣ');
  });
  it('δικό του είδος ιατρικού (Ε.Υ-like) κρατά τον δικό του κωδικό', () => {
    const s = mk();
    const s2: AppState = {
      ...s,
      settings: {
        ...s.settings,
        lists: { ...s.settings.lists, medKinds: { add: [{ name: 'Χειρουργείο', like: 'EY', code: 'ΧΕΙΡ' }] } } as never,
      },
      statuses: [st('a', 1, 'EY', '2026-11-10', '2026-11-12', 'Χειρουργείο')],
    };
    expect(cell(s2, 1, '2026-11-11').text).toBe('ΧΕΙΡ');
  });
  it('Ημερολόγιο μήνα: τα ίδια κελιά και υπόμνημα με μία γραμμή ανά κωδικό', () => {
    const s = mk();
    const m = calModel(s, YM, 'all');
    const r1 = m.rows.find((r) => r.p.id === 1)!;
    expect(r1.cells[10]).toMatchObject({ text: 'ΝΟΣ', kind: 'abs' });
    const lg = calBook(s, YM).legend;
    expect(lg).toContainEqual({ code: 'ΝΟΣ', name: 'ΝΟΣΟΚΟΜΕΙΟ' });
    expect(lg).toContainEqual({ code: 'Τ.Α', name: 'ΤΙΜΗΤΙΚΗ ΑΔΕΙΑ' });
    expect(lg.filter((l) => l.code === 'ΝΟΣ').length).toBe(1);
  });
  it('χωρίς νοσοκομείο/τιμητική δεν υπάρχει γραμμή στο υπόμνημα', () => {
    const s = { ...mk(), statuses: [] };
    expect(calBook(s, YM).legend.some((l) => l.code === 'ΝΟΣ' || l.code === 'Τ.Α')).toBe(false);
  });
  it('οι μετρήσεις υπηρεσιών δεν αλλάζουν', () => {
    const s = mk();
    const bare = { ...s, statuses: [] };
    expect([...monthStats(dutyStats(s), YM)]).toEqual([...monthStats(dutyStats(bare), YM)]);
  });
});

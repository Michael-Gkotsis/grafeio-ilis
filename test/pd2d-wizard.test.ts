// biome-ignore-all format: dense test code, one line per check
// PD.2d (mockup A28): the pure model of the wizard «Τέλος ΕΣΣΟ…»: counts, words of the check, the gate and the command.
import { describe, expect, it } from 'vitest';
import { endAckText, endButton, endCmd, endDay, endDraft, endedLine, endImpact, endLeavers, endLines, endMiss, END_STEPS, END_WHY, organicNow, seriesMen } from '../src/renderer/pages/settings/model/essoEnd';
import { postsOn } from '../src/core/duty/posts';
import { FIELD_TIPS } from '../src/renderer/shared/lib/fieldTips';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2027-02-01';
const G = { s: 'Δ' as const, y: 2026, from: '2026-10-01', to: '2027-02-05' };
function mk(): AppState {
  const s0 = fakeState(15);
  const keys = postsOn(s0.settings, '2027-02-05').slice(0, 2).map((x) => x.k);
  return {
    ...s0,
    people: s0.people.map((p) => ({ ...p, active: true, rank: 'ΣΤΡ', essos: p.id > 10 ? '2026 Δ΄' : '2026 Γ΄' })),
    guards: { '2027-02-05': { [keys[0]]: 11, [keys[1]]: 12 }, '2027-02-06': { [keys[0]]: 14 } },
    statuses: [{ id: 'o1', pid: 11, type: 'OUT', from: '2027-02-06', to: '2027-02-06' }],
    settings: { ...s0.settings, mode: 'unit', centreToo: true, guests: [G] } as never,
  };
}
const lines = (s: AppState, stay: number[], at = '14:00') => {
  const men = seriesMen(s.people, G); const d = { ...endDraft(s, G, TODAY), at, stay: new Set(stay) };
  return { men, d, impact: endImpact(s, men, d, TODAY), rows: endLines({ g: G, d, men, impact: endImpact(s, men, d, TODAY), organic: organicNow(s), dutyStart: '14:00', today: TODAY }) };
};

describe('PD.2d: the model', () => {
  it('three steps; the day is the end of the series when not past, else tomorrow; the hour is the duty change; nobody ticked', () => {
    expect(END_STEPS.map((x) => x.id)).toEqual(['stay', 'when', 'check']);
    expect(endDay({ to: '2027-02-05' }, TODAY)).toBe('2027-02-05'); expect(endDay({ to: '2027-01-30' }, TODAY)).toBe('2027-02-02'); expect(endDay({}, TODAY)).toBe('2027-02-02');
    const d = endDraft(mk(), G, TODAY); expect(d).toMatchObject({ step: 1, on: '2027-02-05', at: '14:00', ack: false, unassign: true }); expect(d.stay.size).toBe(0);
  });
  it('the men of the series and the leavers = not ticked', () => {
    const s = mk(); const men = seriesMen(s.people, G);
    expect(men.map((p) => p.id)).toEqual([11, 12, 13, 14, 15]); expect(endLeavers(men, new Set([12, 13]))).toEqual([11, 14, 15]);
    expect(seriesMen(s.people.map((p) => ({ ...p, active: p.id !== 15 })), G)).toHaveLength(4);
  });
  it('the lines of the check: when, leave, stay, seats, exits, organic, after', () => {
    const { rows } = lines(mk(), [12, 13]);
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(rows.map((r) => r.key)).toEqual(['when', 'leave', 'stay', 'seats', 'exits', 'organic', 'after']);
    expect(by.when.value).toBe('Παρ 05/02/2027 στις 14:00 (ώρα αλλαγής)'); expect(by.when.step).toBe(2);
    expect(by.leave.value).toBe('3 στρατιώτες της ΕΣΣΟ 2026 Δ΄ · βγαίνουν εκτός δύναμης με λόγο «Τέλος ΕΣΣΟ»'); expect(by.leave.step).toBe(0);
    expect(by.stay.value).toContain('ΣΤΡ'); expect(by.stay.value).toContain('κρατούν θάλαμο, όπλο και υπηρεσίες'); expect(by.stay.step).toBe(1);
    expect(by.seats.value).toBe('Αδειάζουν 2 θέσεις από 05/02. «Συμπλήρωσε τον μήνα…» μετά.');
    expect(by.exits.value).toBe('Σβήνουν 1 έξοδοι μετά τις 05/02');
    expect(by.organic.value).toBe('10 → 12 · δεν αλλάζει τίποτα άλλο');
    expect(by.after.value).toContain('Η ΗΚΑΙ της 06/02 γράφει τους 3 στις «2. ΔΙΑΓΡΑΦΕΣ».');
  });
  it('before the ΗΚΑΙ hour the ΗΚΑΙ of the same day; nobody stays says «κανείς»; the seats of the stayers do not empty', () => {
    const r = lines(mk(), [], '07:30'); const by = Object.fromEntries(r.rows.map((x) => [x.key, x]));
    expect(by.after.value).toContain('Η ΗΚΑΙ της 05/02 γράφει τους 5'); expect(by.stay.value).toBe('κανείς'); expect(by.organic.value).toBe('10 → 10 · δεν αλλάζει τίποτα άλλο');
    expect(lines(mk(), [11, 12]).impact.seats).toHaveLength(1);
  });
  it('the red button stays closed until the tick box; also with a bad hour or nobody leaving', () => {
    const d = { on: '2027-02-05', at: '14:00', ack: false };
    expect(endMiss(d, 3)).toBe('Τσέκαρε πρώτα το κουτάκι'); expect(endMiss({ ...d, ack: true }, 3)).toBe('');
    expect(endMiss({ ...d, ack: true, at: '99' }, 3)).toContain('Ώρα'); expect(endMiss({ ...d, ack: true }, 0)).toContain('Δεν φεύγει κανείς');
    expect(endButton('2027-02-05')).toBe('Τέλος ΕΣΣΟ στις 05/02'); expect(endAckText(62, '2027-02-05')).toBe('Κατάλαβα: φεύγουν 62 στρατιώτες στις 05/02 και η ΕΣΣΟ κλείνει.');
  });
  it('«Άλλαξε» goes to the step that holds the value', () => {
    const { rows } = lines(mk(), [12]);
    expect(rows.filter((r) => r.step === 1).map((r) => r.key)).toEqual(['stay']); expect(rows.filter((r) => r.step === 2).map((r) => r.key)).toEqual(['when', 'seats']);
  });
  it('the command: leaveStrength with the series; weapons only when the day has come', () => {
    const s = mk(); const g = { s: 'Δ' as const, y: 2026 }; const d = { ...endDraft(s, G, TODAY), stay: new Set([12]) };
    expect(endCmd(g, d, [11, 13], TODAY)).toEqual({ t: 'leaveStrength', pids: [11, 13], on: '2027-02-05', at: '14:00', why: END_WHY, unassign: false, esso: { s: 'Δ', y: 2026, stay: [12] } });
    expect(endCmd(g, { ...d, on: TODAY }, [11], TODAY)).toMatchObject({ unassign: true });
  });
  it('the box says it ended; new tips exist', () => {
    expect(endedLine({ to: '2027-02-05', stay: [1, 2] })).toBe('Τέλος 05/02 · μένουν 2'); expect(endedLine({ to: '2027-02-05' })).toBe(''); expect(endedLine({ stay: [] })).toBe('');
    for (const k of ['centre.endStay', 'centre.endDay', 'centre.endAt']) expect((FIELD_TIPS as Record<string, string>)[k], k).toBeTruthy();
  });
});

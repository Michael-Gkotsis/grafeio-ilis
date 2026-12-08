// P-203: the question before an old undo (undoAsk.ts).
import { describe, expect, it } from 'vitest';
import { undoQuestion } from '../src/renderer/app/undoAsk';

const e = (at: string, day = '2026-12-07') => ({ text: 'Εξοδούχοι 07/12: 156 αλλαγές', at, day });
const TODAY = '2026-12-07';
const min = (h: number, m: number) => h * 60 + m;

describe('undoQuestion (P-203)', () => {
  it('asks nothing for an action of today, 10 minutes old or less', () => {
    expect(undoQuestion(e('10:00'), TODAY, min(10, 0))).toBeNull();
    expect(undoQuestion(e('10:00'), TODAY, min(10, 10))).toBeNull();
  });
  it('asks when older than 10 minutes, in minutes', () => {
    const q = undoQuestion(e('10:00'), TODAY, min(10, 11));
    expect(q?.title).toBe('Να αναιρεθεί;');
    expect(q?.text).toBe('Εξοδούχοι 07/12: 156 αλλαγές, 10:00 (πριν 11 λεπτά). Ξανά δεν γίνεται.');
  });
  it('says hours after 60 minutes', () => {
    expect(undoQuestion(e('08:00'), TODAY, min(10, 0))?.text).toContain('(πριν 2 ώρες)');
    expect(undoQuestion(e('08:30'), TODAY, min(9, 40))?.text).toContain('(πριν 1 ώρα)');
  });
  it('asks for another day and says dd/mm', () => {
    expect(undoQuestion(e('23:59', '2026-12-06'), TODAY, min(0, 1))?.text).toContain('23:59 (06/12)');
  });
});

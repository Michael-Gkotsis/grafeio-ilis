// biome-ignore-all format: dense test lines, like the other tests of the duty screens
// Θέσεις που σπάνε κανόνα: τα κείμενα (πανό, λωρίδα ημερών, κλειστή γραμμή, χαρτί, Σήμερα) και οι μέρες της λίστας. Μόνο ψεύτικα ονόματα.
import { describe, expect, it } from 'vitest';
import { emptyNote } from '../src/renderer/shared/ui';
import { BREAK_NAMED, breakClosed, breakLines, breakPaper, breakRange, breakStrip, breakTitle, breakWord, monthDays } from '../src/renderer/pages/guard/model/breaksView';
import { stripDays } from '../src/renderer/pages/guard/model/useRuleBreaks';
import { brokenTask, brokenToday } from '../src/renderer/pages/today/model/brokenTask';
import type { Nav } from '../src/renderer/shared/model';
import type { RuleBreak } from '../src/core/duty/ruleBreaks';
import { postsOf } from '../src/shared/rules';
import { fakeState } from './fixtures';

const s = fakeState(10);
const pm = new Map(s.people.map((p) => [p.id, p]));
const posts = postsOf(s.settings);
const row = (i: number, why = 'Δεν κάνει Λ/Υ – Δ/Υ (Σ.Ι. Ι4)'): RuleBreak => ({ date: '2027-01-05', key: posts[i].k, pid: i + 2, why });

describe('κείμενα «σπάνε κανόνα»', () => {
  it('ενικός και πληθυντικός', () => {
    expect(breakWord(1)).toBe('1 σπάει κανόνα'); expect(breakWord(2)).toBe('2 σπάνε κανόνα');
    expect(breakTitle(21, 2)).toBe('Όλες οι 21 θέσεις έχουν άτομο, αλλά 2 σπάνε κανόνα');
    expect(breakTitle(21, 1)).toBe('Όλες οι 21 θέσεις έχουν άτομο, αλλά 1 σπάει κανόνα');
    expect(breakStrip(1)).toBe('⚠ 1 σπάει κανόνα'); expect(breakStrip(3)).toBe('⚠ 3 σπάνε κανόνα');
    expect(breakClosed(2)).toBe('πλήρης · ⚠ 2');
    expect(breakPaper(1)).toBe('⚠ 1 θέση σπάει κανόνα'); expect(breakPaper(4)).toBe('⚠ 4 θέσεις σπάνε κανόνα');
    expect(brokenToday(1)).toBe('⚠ 1 θέση σήμερα σπάει κανόνα'); expect(brokenToday(2)).toBe('⚠ 2 θέσεις σήμερα σπάνε κανόνα');
  });
  it('το πανό λέει ως 3 θέσεις «θέση: όνομα · λόγος» και μετά «…»', () => {
    const three = breakLines([row(0), row(1), row(2)], posts, pm);
    expect(three).toHaveLength(3); expect(three[0]).toMatch(/^.+: .+ · Δεν κάνει Λ\/Υ – Δ\/Υ \(Σ\.Ι\. Ι4\)$/);
    expect(three.includes('…')).toBe(false);
    const five = breakLines([0, 1, 2, 3, 4].map((i) => row(i)), posts, pm);
    expect(five).toHaveLength(BREAK_NAMED + 1); expect(five[BREAK_NAMED]).toBe('…');
    expect(breakLines([], posts, pm)).toEqual([]);
  });
  it('η λωρίδα: οι κενές κερδίζουν, αλλιώς ⚠ με τόνο warn, αλλιώς «όλες γεμάτες ✓»', () => {
    expect(emptyNote(2, 3)).toEqual({ text: '2 κενές', tone: 'bad' });
    expect(emptyNote(0, 2)).toEqual({ text: '⚠ 2 σπάνε κανόνα', tone: 'warn' });
    expect(emptyNote(0, 1).text).toBe('⚠ 1 σπάει κανόνα');
    expect(emptyNote(0)).toEqual({ text: 'όλες γεμάτες ✓', tone: 'ok' });
  });
  it('οι μέρες της λίστας: από σήμερα ή τη μέρα που φαίνεται αν είναι μετά, ως την τελευταία με θέσεις· ποτέ παρελθόν', () => {
    const g = ['2026-11-01', '2026-12-03', '2026-12-05'];
    expect(monthDays('2026-12-02', '2026-12-02', g)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(monthDays('2026-12-02', '2026-12-04', g)).toEqual(['2026-12-04', '2026-12-05']);
    expect(monthDays('2026-12-02', '2026-11-20', g)[0]).toBe('2026-12-02'); // μέρα που πέρασε: από σήμερα
    expect(monthDays('2026-12-10', '2026-12-10', g)).toEqual([]); // τίποτα γεμάτο από εδώ και πέρα
    expect(breakRange('5/1', '31/1', 25)).toBe('Θέσεις που σπάνε κανόνα · 5/1 έως 31/1 · 25');
  });
  it('η λωρίδα εβδομάδας δεν έχει διπλές μέρες ούτε μέρες πριν από σήμερα', () => {
    const d = stripDays('2026-12-02', '2026-12-04'); // Παρασκευή: το ΠΣΚ είναι μέσα στην εβδομάδα
    expect(new Set(d).size).toBe(d.length); expect(d.every((x) => x >= '2026-12-02')).toBe(true);
    expect(stripDays('2026-12-02', '2026-11-01')).toHaveLength(7);
  });
  it('«Σήμερα»: μία γραμμή με τον αριθμό μόνο όταν υπάρχουν θέσεις που σπάνε, με σύνδεσμο στις Θέσεις (σήμερα)', () => {
    const went: unknown[][] = [];
    const nav = { go: (...a: unknown[]) => went.push(a) } as unknown as Nav;
    expect(brokenTask(0, '2026-12-02', nav)).toEqual([]);
    const [t] = brokenTask(2, '2026-12-02', nav);
    expect(t.key).toBe('broken'); expect(t.title).toBe('⚠ 2 θέσεις σήμερα σπάνε κανόνα');
    t.fn(); expect(went).toEqual([['guard', { guardDate: '2026-12-02' }]]);
  });
});

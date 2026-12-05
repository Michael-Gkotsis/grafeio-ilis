// biome-ignore-all format: dense test code, one line per check
// UX v2 step 4 (plan mockups 37–39, rule R13): «Νέα υπηρεσία» in 4 steps with a review.
import { describe, expect, it } from 'vitest';
import { blocksOf } from '../src/shared/domain';
import { glanceOf } from '../src/renderer/features/duty-blocks/model/glance';
import { NEW_STEPS, copyFrom, reviewText, stepWhy } from '../src/renderer/features/duty-blocks/model/steps';
import { initialForm } from '../src/renderer/features/duty-blocks/model/view';
import { fakeState } from './fixtures';

describe('νέα υπηρεσία σε 4 βήματα', () => {
  it('τα βήματα είναι 4, με τη σειρά: όνομα και θέσεις, ώρες, όπλο, έλεγχος', () => {
    expect(NEW_STEPS.map(([k]) => k)).toEqual(['name', 'hours', 'arms', 'review']);
  });
  it('το «Επόμενο ›» κλείνει στο πρώτο βήμα όσο λείπει όνομα ή ομάδα στελεχών, και δεν κλείνει στα άλλα', () => {
    const f = initialForm(undefined);
    expect(stepWhy('name', f)).toBe('Λείπει: Όνομα');
    expect(stepWhy('name', { ...f, name: 'Πύλη' })).toBe('');
    expect(stepWhy('name', { ...f, name: 'Πύλη', who: 'cadre' })).toBe('Λείπει: Ομάδα στελεχών');
    expect(stepWhy('hours', f)).toBe('');
  });
  it('«Όπως μια υπηρεσία που έχω ήδη» παίρνει ώρες και όπλο, και κρατά όνομα, θέσεις και ποιοι την κάνουν', () => {
    const s = fakeState(5);
    const from = { ...blocksOf(s.settings)[1], armed: true, armWeapon: 'post' as const };
    const f = { ...initialForm(undefined), name: 'Πύλη', nums: 3, per: 2 };
    const c = copyFrom(f, from, s.settings.lists);
    expect(c.armed).toBe(true); expect(c.weapon).toBe('post');
    expect(c.name).toBe('Πύλη'); expect(c.nums).toBe(3); expect(c.per).toBe(2); expect(c.who).toBe('soldiers');
    expect(c.mode).toBe(initialForm(from).mode);
  });
  it('ο έλεγχος λέει σε μία πρόταση τι είναι η υπηρεσία και πού θα τη δει', () => {
    const f = { ...initialForm(undefined), name: 'Πύλη', nums: 3 };
    const t = reviewText(f, glanceOf(f, undefined, [], []), 'ΣΒΕΝ');
    expect(t).toContain('«Πύλη»: 3 θέσεις (3) · άοπλη · Όλη μέρα');
    expect(t).toContain('Θέσεις (ενεργή)');
    expect(t).toContain('ΦΡΟΥΡΑΣ ΣΒΕΝ');
    expect(reviewText({ ...f, active: false }, glanceOf(f, undefined, [], []), 'ΣΒΕΝ')).toContain('κλειστή: ανοίγει από τις Ρυθμίσεις');
  });
});

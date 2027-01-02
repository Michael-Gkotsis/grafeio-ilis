// The five-section service form and the one-line service rows (main #531, Michael 3/12): the texts of «Με μια ματιά»,
// the closed sections, the red dot of a section with an error, the row badges and line, and «Πιο πάνω / κάτω».
import { describe, expect, it } from 'vitest';
import { badSections, glanceOf } from '../src/renderer/features/duty-blocks/model/glance';
import { initialForm, type BlockF } from '../src/renderer/features/duty-blocks/model/view';
import { moveOf, rowBadges, rowLine } from '../src/renderer/pages/guard/model/setup/blocksView';
import type { BlockDef } from '../src/shared/domain';

const lists = {} as Parameters<typeof initialForm>[1];
const form = (patch: Partial<BlockF> = {}): BlockF => ({ ...initialForm(undefined, lists, '2026-12-03'), ...patch });
const gate: BlockDef = {
  id: 'g',
  kind: 'other',
  name: 'Πύλη',
  armed: false,
  custom: true,
  posts: [
    { k: 'g_1', label: 'Πύλη 1ος α', short: 'α', hrs: '08:00-20:00', code: 'Π1' },
    { k: 'g_2', label: 'Πύλη 1ος β', short: 'β', hrs: '08:00-20:00' },
  ],
};

describe('«Με μια ματιά» and the closed sections', () => {
  it('a new service: seats, weapon, hours, ΗΚΑΙ; no «Πότε ισχύει», no codes', () => {
    const g = glanceOf(form({ name: 'Πύλη', nums: 2, per: 2 }), undefined, [], []);
    expect(g.seats).toBe('4 θέσεις (2 × 2)');
    expect(g.arms).toBe('Άοπλη');
    expect(g.hours).toBe('Όλη μέρα');
    expect(g.col).toBe('ΗΚΑΙ: εντός στρατοπέδου');
    expect(g.away).toBe(false);
    expect(g.when).toBe('');
    expect(g.stay).toBe('');
    expect(g.basic).toBe('Πύλη · 4 θέσεις (2 × 2) · στρατιώτες · ενεργή');
    expect(g.codes).toBe('ΗΚΑΙ: εντός στρατοπέδου');
  });
  it('an edit: armed with the weapon of the post and unarmed seats, dates, «ίδια άτομα», codes', () => {
    const f = form({
      name: '',
      armed: true,
      weapon: 'post',
      unarmed: ['g_2'],
      mode: 'fixed',
      hrs: ['08:00-20:00', '20:00-08:00'],
      nums: 2,
      when: 'dates',
      from: '2026-12-01',
      to: '',
      stay: true,
      stayDays: 4,
      stayAt: '10:00',
      codes: { g_2: 'Π2' },
    });
    const g = glanceOf(f, gate, gate.posts, []);
    expect(g.arms).toBe('1 ένοπλη αυστηρά, 1 άοπλη χαλαρά, όπλο της θέσης');
    expect(g.hours).toBe('08:00-20:00 · 20:00-08:00');
    expect(g.when).toBe('Από 01/12/2026 έως … · ίδια άτομα 4 μέρες · αλλαγή 10:00');
    expect(g.stay).toBe('ίδια άτομα 4 μέρες · αλλαγή 10:00');
    expect(g.basic.startsWith('χωρίς όνομα · ')).toBe(true);
    expect(g.codes).toBe('ΗΚΑΙ: εντός στρατοπέδου · κωδικοί Π1, Π2');
  });
  it('«Αυστηρά άοπλη», shifts, an absent own column', () => {
    const f = form({ only: true, mode: 'shift', hkCol: 'own1' });
    f.sh = { ...f.sh, every: 180 };
    const g = glanceOf(f, undefined, [], [{ key: 'own1', name: 'Φρουρά πόλης', grp: 'abs' }]);
    expect(g.arms).toBe('Αυστηρά άοπλη');
    expect(g.hours).toBe('Βάρδιες κάθε 3 ώρες');
    expect(g.col).toBe('ΗΚΑΙ: Φρουρά πόλης (εκτός στρατοπέδου)');
    expect(g.away).toBe(true);
  });
  it('the red dot: name, cadre group, dates, «ίδια άτομα», codes', () => {
    expect(badSections(form({ name: 'x' }), [])).toEqual({
      basic: false,
      hours: false,
      arms: false,
      when: false,
      codes: false,
    });
    expect(badSections(form(), []).basic).toBe(true);
    expect(badSections(form({ name: 'x', who: 'cadre', cadreGroup: '' }), []).basic).toBe(true);
    expect(badSections(form({ name: 'x', when: 'dates', from: '', to: '' }), []).when).toBe(true);
    expect(badSections(form({ name: 'x', when: 'dates', from: '2026-12-09', to: '2026-12-01' }), []).when).toBe(true);
    expect(badSections(form({ name: 'x', stay: true, stayAt: '25:99' }), []).when).toBe(true);
    expect(badSections(form({ name: 'x' }), ['Ίδιος κωδικός']).codes).toBe(true);
  });
});

describe('one line per service', () => {
  it('badges in order and the grey line', () => {
    const b: BlockDef = { ...gate, hidden: true, stay: { days: 7, from: '2026-12-01', at: '10:00' } };
    expect(rowBadges(b).map((x) => x.text)).toEqual([
      'ανενεργή',
      'Άοπλη',
      'ίδια άτομα 7 μέρες · αλλαγή 10:00',
      'δική σου',
    ]);
    expect(rowBadges({ ...gate, only: 'unarmed' })[0]).toEqual({ text: 'Αυστηρά άοπλη', tone: 'ok' });
    const armed: BlockDef = {
      ...gate,
      armed: true,
      armWeapon: 'post',
      posts: [gate.posts[0], { ...gate.posts[1], unarmed: true }],
    };
    expect(rowBadges(armed).map((x) => x.text)).toEqual(['Ένοπλη', 'όπλο της θέσης', '1 άοπλη θέση', 'δική σου']);
    expect(rowLine(gate)).toBe('2 θέσεις · ώρες 08:00-20:00 · κωδικοί Π1, ?');
    expect(rowLine({ ...gate, shift: { every: 120 } })).toBe('2 θέσεις · βάρδιες · κωδικοί Π1, ?');
  });
  it('«Πιο πάνω / κάτω» skips the deleted ones, passes Λ/Υ and Δ/Υ like any other service and stops at the ends', () => {
    const mk = (id: string, x: Partial<BlockDef> = {}): BlockDef => ({ ...gate, id, ...x });
    const all = [mk('ly1', { kind: 'ly' }), mk('a'), mk('b', { gone: '2026-12-01' }), mk('c')];
    expect(moveOf(all, 'a', -1)).toBe(-1);
    expect(moveOf(all, 'ly1', 1)).toBe(1);
    expect(moveOf(all, 'ly1', -1)).toBe(0);
    expect(moveOf(all, 'a', 1)).toBe(2);
    expect(moveOf(all, 'c', -1)).toBe(-2);
    expect(moveOf(all, 'c', 1)).toBe(0);
  });
});

// PR 2.18 (P-025, P-169, P-069): «Ποιος κάνει τι» columns and notes, and the strict unarmed warning of the seat picker.
// Fake names only.
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Person } from '../src/shared/domain';
import { strictOnly } from '../src/shared/rules';
import { lyFirst, noneTrick } from '../src/renderer/pages/guard/model/whoView';
import { STRICT_ASK_TXT, STRICT_ROW_TXT, strictHit } from '../src/renderer/pages/guard/model/seatPick';
import { CanRow, StrictAsk } from '../src/renderer/pages/guard/ui/SeatPickRows';
import { fakeState } from './fixtures';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReact(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));

const col = (key: string, kind: string) => ({ key, kind, label: key, short: key, armed: false, phases: [] }) as never;
const cell = (on: boolean, src: 'auto' | 'man' | 'force') => ({ on, src, why: '' });

describe('«Ποιος κάνει τι»: the order of the columns', () => {
  it('the column of Λ/Υ – Δ/Υ comes first, the others keep their order', () => {
    const cols = [col('a', 'guard'), col('b', 'patrol'), col('ly', 'ly'), col('c', 'guard')];
    expect(lyFirst(cols).map((c) => (c as { key: string }).key)).toEqual(['ly', 'a', 'b', 'c']);
    expect(lyFirst([col('a', 'guard')]).length).toBe(1);
  });
});

describe('«Καμία υπηρεσία» with the old trick (P-169 b)', () => {
  it('says the ✕ are not needed when every column is crossed by hand', () => {
    const n = noneTrick(true, [cell(false, 'man'), cell(false, 'man')], undefined);
    expect(n?.txt).toBe('Τα ✕ δεν χρειάζονται πια');
    expect(n?.bad).toBe(false);
  });
  it('says it also when all 7 days are off', () => {
    expect(noneTrick(true, [cell(true, 'auto')], [0, 1, 2, 3, 4, 5, 6])).not.toBeNull();
  });
  it('says nothing without the switch, with one open column, or with some days only', () => {
    expect(noneTrick(false, [cell(false, 'man')], [0, 1, 2, 3, 4, 5, 6])).toBeNull();
    expect(noneTrick(true, [cell(false, 'man'), cell(true, 'auto')], undefined)).toBeNull();
    expect(noneTrick(true, [cell(true, 'auto')], [1, 2])).toBeNull();
    expect(noneTrick(true, [], undefined)).toBeNull();
  });
});

describe('the seat picker and a strict unarmed seat (P-069)', () => {
  const s = fakeState(20);
  const date = '2026-10-14';
  const people = s.people.filter((p) => p.active) as Person[];
  it('strictHit follows the same rule as the warning after the choice', () => {
    const post = { only: 'unarmed' as const };
    for (const p of people) expect(strictHit(s, date, p, post)).toBe(strictOnly(s, date, p.id, post) != null);
    expect(people.some((p) => strictHit(s, date, p, post))).toBe(true);
    for (const p of people) expect(strictHit(s, date, p, undefined)).toBe(false);
    for (const p of people) expect(strictHit(s, date, p, {})).toBe(false);
  });
  it('the row shows the warning before the choice, and a row with none shows nothing', () => {
    const p = people[0];
    const warn = renderToStaticMarkup(
      createElement(CanRow, { n: 1, p, note: '1 υπηρεσία', warn: STRICT_ROW_TXT, turn: false, onPut: () => {} }),
    );
    expect(warn).toContain('⚠ Αυστηρά άοπλη: έχει όπλο');
    const none = renderToStaticMarkup(
      createElement(CanRow, { n: 1, p, note: '1 υπηρεσία', turn: false, onPut: () => {} }),
    );
    expect(none).not.toContain('Αυστηρά άοπλη');
  });
  it('the question says the words of the brief', () => {
    expect(STRICT_ASK_TXT).toBe('Η υπηρεσία είναι αυστηρά άοπλη. Να μπει παρ’ όλα αυτά;');
    expect(typeof StrictAsk).toBe('function');
  });
});

// PG.3: the row badges and the column head say «χαλαρά» / «αυστηρά» (PD.1 left-over).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { headWord, LOOSE_TIP, STRICT_TIP, weaponBadge } from '../src/core/duty/mixWords';
import type { BlockDef } from '../src/core/model/duty';
import { rowBadges } from '../src/renderer/pages/guard/model/setup/blocksView';
import { colHead } from '../src/renderer/pages/guard/ui/setup/colHead';

const post = (k: string, unarmed?: true) => ({
  k,
  label: k,
  short: k,
  hrs: '08:00-20:00',
  ...(unarmed ? { unarmed } : {}),
});
const base: BlockDef = {
  id: 'g',
  kind: 'other',
  name: 'Πύλη',
  armed: true,
  custom: false,
  posts: [post('g_1'), post('g_2', true)],
};
const texts = (b: BlockDef) => rowBadges(b).map((x) => x.text);

describe('weapon badge words', () => {
  it('no PD.1 field = the badges of before', () => {
    expect(texts(base)).toEqual(['Ένοπλη', '1 άοπλη θέση']);
    expect(rowBadges(base).every((x) => x.tip === undefined)).toBe(true);
    expect(weaponBadge({ armed: false })).toEqual({ text: 'Άοπλη', tone: 'outline' });
    expect(weaponBadge({ armed: false, only: 'unarmed' })).toEqual({ text: 'Αυστηρά άοπλη', tone: 'ok' });
  });
  it('armLoose says «χαλαρά» with its tip', () => {
    const b = { ...base, armLoose: true as const };
    expect(rowBadges(b)[0]).toEqual({ text: 'Ένοπλη · χαλαρά', tone: 'info', tip: LOOSE_TIP });
  });
  it('unarmedStrict says «αυστηρά» on the unarmed seats', () => {
    const b = { ...base, unarmedStrict: true as const };
    expect(rowBadges(b)[1]).toEqual({ text: '1 άοπλη θέση · αυστηρά', tone: 'outline', tip: STRICT_TIP });
    const two = { ...b, posts: [post('a'), post('b', true), post('c', true)] };
    expect(texts(two)[1]).toBe('2 άοπλες θέσεις · αυστηρά');
  });
  it('a stale `only` on an armed duty never says «αυστηρά»', () => {
    expect(texts({ ...base, only: 'unarmed' })).toEqual(['Ένοπλη', '1 άοπλη θέση']);
  });
  it('the flags mean nothing for a cadre duty or a unarmed duty', () => {
    expect(weaponBadge({ armed: true, who: 'cadre', armLoose: true }).text).toBe('Ένοπλη');
    expect(weaponBadge({ armed: false, armLoose: true }).text).toBe('Άοπλη');
  });
  it('column head words', () => {
    expect(headWord({ armed: true })).toBe('ένοπλη');
    expect(headWord({ armed: true, armLoose: true })).toBe('ένοπλη · χαλαρά');
    expect(headWord({ armed: false, only: 'unarmed' })).toBe('αυστηρά άοπλη');
    expect(headWord({ armed: false })).toBe('');
  });
  it('the head of a column renders the word', () => {
    const html = renderToStaticMarkup(
      createElement('table', null, createElement('thead', null, colHead({ ...base, armLoose: true }))),
    );
    expect(html).toContain('ένοπλη · χαλαρά');
    const plain = renderToStaticMarkup(createElement('table', null, createElement('thead', null, colHead(base))));
    expect(plain).toContain('>ένοπλη<');
  });
});

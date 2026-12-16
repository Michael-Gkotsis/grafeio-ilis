// biome-ignore-all format: dense test code, one line per check
// PD.1 screen: the part «Ποιοι μπαίνουν στις θέσεις» draws the rows, the seat boxes and the ready buttons (A19).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MixField } from '../src/renderer/features/duty-blocks/ui/MixField';
import { initialForm, type BlockF } from '../src/renderer/features/duty-blocks/model/view';
import type { BlockFormState } from '../src/renderer/features/duty-blocks/model/useBlockForm';
import { FIELD_TIPS } from '../src/renderer/shared/lib/fieldTips';

const posts = ['a', 'b', 'c'].map((k) => ({ k, label: k, short: k }));
const html = (over: Partial<BlockF>) => {
  const f: BlockF = { ...initialForm(undefined), name: 'Σκοπιά', nums: 3, armed: true, ...over };
  const form = { f, set: () => {}, shown: posts } as unknown as BlockFormState;
  return renderToStaticMarkup(createElement(MixField, { form, id: 'nb', open: false }));
};

describe('PD.1: MixField', () => {
  it('2 armed strict + 1 unarmed loose: two rows, three boxes, the ready buttons, the weapon select', () => {
    const h = html({ unarmed: ['c'] });
    expect(h).toContain('Ποιοι μπαίνουν στις θέσεις');
    expect(h).toContain('ένοπλοι'); expect(h).toContain('άοπλοι');
    expect(h).toContain('>Αυστηρά<'); expect(h).toContain('>Χαλαρά<');
    expect(h).toContain('>1ο<small>Ε·αυστ.</small>'); expect(h).toContain('>3ο<small>Α·χαλ.</small>');
    for (const t of ['Όλες ένοπλες', 'Όλες άοπλες', 'Αυστηρά άοπλη']) expect(h).toContain(t);
    expect(h).toContain('Δικό του');
    expect(h).toContain('Ρυθμίσεις › Σ.Ι.');
  });
  it('an unarmed duty has no weapon select; «Μόνο στελέχη» has no Αυστηρά / Χαλαρά and no «Αυστηρά άοπλη» button', () => {
    expect(html({ armed: false })).not.toContain('Δικό του');
    const c = html({ who: 'cadre', cadreGroup: 'g' });
    expect(c).not.toContain('ui-seg'); expect(c).not.toContain('>Αυστηρά άοπλη<');
    expect(c).toContain('Όλες άοπλες');
  });
  it('the field has a tip', () => { expect(FIELD_TIPS['block.mix']).toBeTruthy(); });
});

// «Ημερολόγιο κωλυομένων»: the hidden rows that keep the columns as wide as with every soldier (pages/people/ui/ImerSize.tsx).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { fitTexts } from '../src/renderer/pages/people/model/view';
import { ImerSize } from '../src/renderer/pages/people/ui/ImerSize';

describe('the column widths of «Ημερολόγιο κωλυομένων»', () => {
  it('takes the longest different texts, without the empty ones', () => {
    expect(fitTexts(['ΣΤΡ', '', 'ΔΝΕΑΣ', 'ΣΤΡ', 'ΥΔΝΕΑΣ'])).toEqual(['ΥΔΝΕΑΣ', 'ΔΝΕΑΣ', 'ΣΤΡ']);
    expect(fitTexts(Array.from({ length: 30 }, (_, i) => 'Α'.repeat(i + 1)))).toHaveLength(20);
  });
  it('has one hidden cell for each column, with the texts of every block', () => {
    const man = (last: string) => ({ rank: 'ΣΤΡ', spec: '', last, first: 'ΑΝΝΑ' });
    const block = (last: string, code: string) => ({ g: { rows: [man(last)] }, cells: [[{ code }, { code: '' }]] });
    const groups = [block('ΝΙΚΑΣ', 'Υ'), block('ΠΑΠΑΔΟΠΟΥΛΟΣ', 'ΝΟΣ')] as unknown as Parameters<
      typeof ImerSize
    >[0]['groups'];
    const html = renderToStaticMarkup(createElement('table', null, createElement(ImerSize, { groups, tot: null })));
    expect(html).toContain('<tbody class="imer__size" aria-hidden="true">');
    expect(html.match(/<t[dh][ >]/g)).toHaveLength(7);
    // like a real row: the surname is bold only as a row heading
    expect(html).toContain('<th scope="row" class="imer__l"><div>ΠΑΠΑΔΟΠΟΥΛΟΣ</div><div>ΝΙΚΑΣ</div></th>');
    expect(html).toContain('<div>ΝΟΣ</div><div>Υ</div>');
  });
});

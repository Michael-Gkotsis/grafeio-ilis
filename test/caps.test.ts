// `Caps` (shared/ui): the ending of an ordinal stays lower case inside text that CSS shows in capitals (Michael 3/12).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Caps } from '../src/renderer/shared/ui';

const html = (text: string) => renderToStaticMarkup(createElement('b', null, createElement(Caps, { text })));

describe('Caps', () => {
  it('wraps only the ending of an ordinal', () => {
    expect(html('Γραφείο 2ης Ίλης')).toBe('<b>Γραφείο 2<span class="ord">ης</span> Ίλης</b>');
    expect(html('1ος Πύργος και 3η Πύλη')).toBe(
      '<b>1<span class="ord">ος</span> Πύργος και 3<span class="ord">η</span> Πύλη</b>',
    );
  });
  it('writes the ending in lower case even when it was typed in capitals', () => {
    expect(html('4ΗΣ ΙΛΗΣ')).toBe('<b>4<span class="ord">ης</span> ΙΛΗΣ</b>');
  });
  it('leaves text without an ordinal as a plain string, so the DOM does not change', () => {
    expect(html('Γραφείο Λοχία')).toBe('<b>Γραφείο Λοχία</b>');
    expect(html('Θ1α')).toBe('<b>Θ1α</b>');
    expect(html('1ΟΜΑΔΑ')).toBe('<b>1ΟΜΑΔΑ</b>');
  });
});

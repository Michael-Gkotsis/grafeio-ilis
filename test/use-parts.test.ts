// A list drawn in parts (shared/ui/useParts.tsx): how many rows, and the room of the rows that are not drawn.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { partsTo, RestRows, useParts } from '../src/renderer/shared/ui/useParts';

/** The first picture of a list, as text. */
const first = (...args: Parameters<typeof useParts>) => {
  const Probe = () => {
    const { count, rest, onScroll } = useParts(...args);
    return createElement('i', null, `${count} ${rest} ${!!onScroll}`);
  };
  return renderToStaticMarkup(createElement(Probe));
};

describe('a list drawn in parts', () => {
  it('draws one window more than what shows, in whole parts', () => {
    expect(partsTo(0, 800, 28, 10)).toBe(30);
    expect(partsTo(2000, 800, 28, 10)).toBe(100);
    expect(partsTo(2000, 800, 38, 10)).toBe(80);
  });
  it('the rows that are not drawn keep their room', () => {
    expect(first(180, 10, 0, 28)).toBe(`<i>30 ${150 * 28} true</i>`);
    expect(first(12, 10, 0, 28)).toBe('<i>30 0 true</i>');
  });
  it('a row that is asked for is in the first picture', () => {
    expect(first(180, 10, 95, 28)).toBe(`<i>105 ${75 * 28} true</i>`);
  });
  it('without a row height it starts with one part, without a part it draws all', () => {
    expect(first(180, 50)).toBe('<i>50 0 true</i>');
    expect(first(180)).toBe('<i>180 0 false</i>');
  });
  it('the empty room is one row over all columns, and nothing when all rows are drawn', () => {
    expect(renderToStaticMarkup(createElement(RestRows, { px: 280, cols: 33 }))).toBe(
      '<tbody aria-hidden="true"><tr><td colSpan="33" style="height:280px"></td></tr></tbody>',
    );
    expect(renderToStaticMarkup(createElement(RestRows, { px: 0, cols: 33 }))).toBe('');
  });
});

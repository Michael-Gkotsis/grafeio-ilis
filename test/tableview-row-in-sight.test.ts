// @vitest-environment jsdom
// The closing lines stick to the bottom of the table box: a row under them is not in sight. A new own row and a row that
// gets the keyboard focus are scrolled above them.
import { describe, expect, it } from 'vitest';
import { aboveFoot } from '../src/renderer/pages/tableview/model/tableFocus';

const TOP = 665; // where the closing lines begin on the screen

function box(rowBottom: number) {
  document.body.innerHTML = `<div class="tv__box"><table>
    <tbody><tr><th><button>row</button></th></tr></tbody>
    <tfoot><tr><th><button>Σύνολο</button></th></tr></tfoot></table></div>`;
  const q = <T extends Element>(s: string) => document.querySelector(s) as T;
  q('tbody tr').getBoundingClientRect = () => ({ bottom: rowBottom }) as DOMRect;
  q('tfoot th').getBoundingClientRect = () => ({ top: TOP }) as DOMRect;
  const scroller = q<HTMLElement>('.tv__box');
  scroller.scrollTop = 100;
  return { scroller, row: q<HTMLElement>('tbody button'), end: q<HTMLElement>('tfoot button') };
}

describe('a row under the closing lines', () => {
  it('is scrolled above them', () => {
    const b = box(TOP + 18);
    aboveFoot(b.row);
    expect(b.scroller.scrollTop).toBe(118);
  });
  it('stays when it is in sight, and a closing line itself moves nothing', () => {
    const b = box(TOP - 4);
    aboveFoot(b.row);
    aboveFoot(b.end);
    expect(b.scroller.scrollTop).toBe(100);
  });
});

// The empty cells of the column «+ Στήλη» draw no line between rows: a line of a sticky cell came out in pieces.
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/renderer/pages/tableview/ui/headmenu.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** What all the rules of exactly this class (alone or in a list) declare. */
const rulesOf = (cls: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[1].split(',').some((s) => s.trim().endsWith(cls)))
    .map((m) => m[2])
    .join('');

describe('the column «+ Στήλη»', () => {
  it('has a line at its left and none under its empty cells', () => {
    expect(rulesOf('.tv__pad')).toContain('border-left');
    expect(rulesOf('.tv__pad')).not.toMatch(/border(-bottom|-top)?:|border-(bottom|top)-/);
  });
  it('keeps the line under its heading', () => {
    expect(rulesOf('.tv__plus')).toContain('border-bottom: 1px solid');
  });
});

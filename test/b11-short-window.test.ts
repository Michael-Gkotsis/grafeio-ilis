// B11 (Michael, card M4 layout B): on a window under 800 px tall the «Το χαρτί» dock is one row and the guard tabs
// share a line with the day strip. Covers: every short-window rule sits inside `@media (max-height: 799px)`, so a window
// of 800 px or more is unchanged; the print button draws its paper name from `data-pname` only from 800 px up, so its text stays «Εκτύπωση».
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL('../src/renderer/' + p, import.meta.url), 'utf8');
const FILES = ['shared/ui/PaperDock.css', 'pages/guard/ui/guardLayout.css', 'pages/hkai/ui/hkai.css'];
const MEDIA = '@media (max-height: 799px) {';

/** The CSS outside the short-window block(s): the block ends at the first line that is exactly `}`. */
const outside = (css: string): string => {
  const at = css.indexOf(MEDIA);
  const end = css.indexOf('\n}\n', at);
  return css.slice(0, at) + css.slice(end + 3);
};

describe('B11 short window', () => {
  it.each(FILES)('%s: the new rules live only in the short-window media block', (f) => {
    const css = read(f);
    expect(css).toContain(MEDIA);
    expect(outside(css)).not.toMatch(/guard__page|\.hkai > /);
  });
  it('the print button names the paper only from 800 px up', () => {
    expect(read('widgets/export/ui/PrintButton.tsx')).toContain('data-pname');
    expect(read('shared/ui/PaperDock.css')).toMatch(
      /@media \(min-height: 800px\) \{\s*\.paper-dock \[data-pname\]::after/,
    );
  });
});

// Pure helpers of the real preview: the pink marks of the empty seats and the count of pages.
//
// Purpose: `markCss` (CSS for the cells of the empty seats, screen only) and `pagesIn` (how many pages an HTML string has).
// Does NOT: call main or touch the DOM.
// Owner layer: renderer/widgets/real-preview (pure: no React).
// Why: ported from main (#377, src/renderer/realPreview.ts); split from the component so a test can reach them.
// Covering test: test/real-preview.test.ts.

/**
 * Pink over the cells of the empty seats. Screen only: the file and the print stay as they are.
 * @param marks cells as they came out (`FormPv.marks`), e.g. `B7`
 */
export const markCss = (marks: string[]): string =>
  marks.length
    ? marks.map((a) => 'td[data-a="' + a + '"]').join(',') +
      '{background-image:linear-gradient(rgba(255,64,110,.34),rgba(255,64,110,.34))}'
    : '';

/** How many pages (`<div class="pg">`) an HTML string of the print engine has. */
export const pagesIn = (h: string): number => (h.match(/<div class="pg[ "]/g) || []).length;

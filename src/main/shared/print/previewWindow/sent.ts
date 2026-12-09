// The words and the pause after «Εκτύπωση» in the print window.
//
// Purpose: `sentText` (the message «Στάλθηκε στον εκτυπωτή: 3 σελίδες») and `REST_MS` (how long the print buttons rest).
// Does NOT: print, touch the page or read the state of the window (printing.ts does).
// Owner layer: main (architecture), `shared/print/previewWindow` (browser side of the print window). No DOM here, so a
//   test can import it.
// Why: P-241: after «Εκτύπωση» nothing said the sheet went out, so the sergeant pressed it 3 times and got 3 sheets.
//   @decision Michael 8/12 (PR 2.11): the message says how many pages went; the button rests 3 s; «Κλείσιμο» always works.
// Covering test: test/pr211-print-sent.test.ts.

/** How long «Εκτύπωση», «Διάλογος των Windows» and «PDF» stay grey after a good print (ms). */
export const REST_MS = 3000;

/**
 * The message after a print job went out.
 * @param pages how many pages the window printed (one copy)
 * @param copies how many copies (1 = not said)
 * @returns e.g. «Στάλθηκε στον εκτυπωτή: 3 σελίδες» or «Στάλθηκε στον εκτυπωτή: 1 σελίδα · 2 αντίτυπα»
 */
export function sentText(pages: number, copies: number): string {
  const what = pages === 1 ? '1 σελίδα' : pages + ' σελίδες';
  return 'Στάλθηκε στον εκτυπωτή: ' + what + (copies > 1 ? ' · ' + copies + ' αντίτυπα' : '');
}

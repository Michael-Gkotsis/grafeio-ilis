// PR 2.11 (P-241 P-128 P-189): the words after «Εκτύπωση», the warnings before it, the signature next to the table.
import { describe, expect, it } from 'vitest';
import { REST_MS, sentText } from '../src/main/shared/print/previewWindow/sent';
import { glueSignature } from '../src/main/shared/print/signatureGlue';
import { PRINT_DEFAULT, previewHtml } from '../src/main/print';
import { warnHtml } from '../src/main/shared/print/window';

describe('PR 2.11: after «Εκτύπωση»', () => {
  it('says how many pages went to the printer', () => {
    expect(sentText(3, 1)).toBe('Στάλθηκε στον εκτυπωτή: 3 σελίδες');
    expect(sentText(1, 1)).toBe('Στάλθηκε στον εκτυπωτή: 1 σελίδα');
    expect(sentText(2, 3)).toBe('Στάλθηκε στον εκτυπωτή: 2 σελίδες · 3 αντίτυπα');
  });
  it('the buttons rest for 3 seconds', () => {
    expect(REST_MS).toBe(3000);
  });
});

describe('PR 2.11: warnings before «Εκτύπωση»', () => {
  it('the box lists every warning, with the names, and is escaped', () => {
    const html = warnHtml([
      'Η λίστα «Νοσοκομείο» έχει 2 άτομα και 1 κελιά στο πρότυπο: 1 δεν γράφτηκε: ΠΑΝΟΥ Θ.',
      'a <b> & c',
    ]);
    expect(html).toContain('Πρόσεξε πριν τυπώσεις (2)');
    expect(html).toContain('ΠΑΝΟΥ Θ.');
    expect(html).toContain('a &lt;b&gt; &amp; c');
  });
  it('no warning, no box', () => {
    expect(warnHtml(undefined)).toBe('');
    expect(warnHtml([])).toBe('');
  });
  it('the window page carries the box before the settings', () => {
    const doc = { sheets: [], all: [], css: '', total: 0 };
    const html = previewHtml(doc, 'x.xlsx', { opts: PRINT_DEFAULT, warnings: ['ΠΑΝΟΥ Θ. δεν γράφτηκε'] });
    expect(html.indexOf('id="warn"')).toBeGreaterThan(0);
    expect(html.indexOf('id="warn"')).toBeLessThan(html.indexOf('id="legible"'));
    expect(previewHtml(doc, 'x.xlsx', { opts: PRINT_DEFAULT })).not.toContain('id="warn"');
  });
});

describe('PR 2.11: the signature never goes alone to a page (P-189)', () => {
  const framed = new Set([1, 2, 3, 4, 5, 6]);
  const blank = new Set([7, 8]);
  it('a signature in the same block as the table goes with the last 2 rows of the table', () => {
    const blocks = [[[1], [2], [3], [4], [5], [6], [7], [8], [9], [10]]];
    expect(glueSignature(blocks, framed, blank)).toEqual([[[1], [2], [3], [4]], [[5, 6, 7, 8, 9, 10]]]);
  });
  it('a signature in two blocks (title, names) goes with the table too', () => {
    const blocks = [[[1], [2], [3], [4], [5], [6]], [[7], [8], [9]], [[10]]];
    const out = glueSignature(blocks, framed, blank);
    expect(out[out.length - 1]).toEqual([[5, 6, 7, 8, 9, 10]]);
  });
  it('no table, no signature or a long tail: nothing changes', () => {
    const one = [[[1], [2]]];
    expect(glueSignature(one, new Set(), new Set())).toBe(one);
    expect(glueSignature(one, new Set([1, 2]), new Set())).toBe(one);
    const long = [[[1], [2], ...Array.from({ length: 13 }, (_, i) => [i + 3])]];
    expect(glueSignature(long, new Set([1, 2]), new Set())).toBe(long);
  });
  it('a sheet with no border at all: the last block still goes with the 2 rows before it (the old rule)', () => {
    const blocks = [
      [[1], [2], [3]],
      [[4], [5]],
    ];
    expect(glueSignature(blocks, new Set(), new Set())).toEqual([[[1]], [[2, 3, 4, 5]]]);
  });
});

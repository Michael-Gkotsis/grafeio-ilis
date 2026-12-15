// A new version of the user's Excel: carry the columns of a form to it by the text of the headings (P-188, PR 2.25).
//
// Purpose: `carryCols` (old columns + the headings of the new file → new columns, and what moved, changed or was lost),
//   `carrySay` (the note for the user), `sameTplName` (the saved file with the name of a file just brought).
// Does NOT: read a file (main, `repInspect`), carry the cells and the tables 2, 3… (they are listed as «ξαναβάλ' τα»), or save.
// Owner layer: core/reports (pure). Same idea as the maps of the unit's forms (`cellMapMove.ts`: a column is carried only
//   when its place is certain), but the key is the heading text; `alignSheets` is not used because a form of Έντυπα keeps no
//   copy of the old file's rows.
// Why: the Επιλαρχία sent a file with one more line above the table, one new column and one heading with new words; the
//   sergeant made the whole form again (about 60 actions).
// Covering test: test/pr225-carry.test.ts.
import { normGreek } from '../lib/text';
import type { RepCol, RepTpl } from '../model/reportTypes';

/** A heading of the new file as `repInspect` gives it: column from 1, its text, and the item the app guessed. */
export interface NewHead {
  c: number;
  text: string;
  f: string | null;
}

/** What the carry did. */
export interface Carried {
  cols: RepCol[];
  /** Headings whose column moved (the same words, another column). */
  moved: string[];
  /** Headings with new words that were matched by their item (only one heading of the file fits). */
  renamed: string[];
  /** Columns of the form that the new file has no heading for: they stay out until the user picks a column. */
  lost: string[];
  /** Headings of the new file the app knows and the form did not have: put in at the end. */
  added: string[];
}

const same = (a: string, b: string): boolean =>
  !!a && normGreek(a).replace(/\s+/g, ' ').trim() === normGreek(b).replace(/\s+/g, ' ').trim();

/**
 * Puts the columns `old` of a form on the headings `heads` of the new file. A column goes where the same words are; else where
 * the only heading with the same item is; else it is lost. A column with no heading text (typed text, or a form from before the
 * heading was kept) stays where it was. New headings the app understands are added.
 */
export function carryCols(old: RepCol[], heads: NewHead[]): Carried {
  const taken = new Set<number>();
  const out: Carried = { cols: [], moved: [], renamed: [], lost: [], added: [] };
  const take = (x: RepCol, to: NewHead, how: 'same' | 'item') => {
    taken.add(to.c);
    out.cols.push({ ...x, c: to.c, h: to.text });
    if (how === 'item') out.renamed.push(to.text);
    else if (to.c !== x.c) out.moved.push(to.text);
  };
  const rest: RepCol[] = [];
  for (const x of old) {
    const to = x.h ? heads.find((h) => !taken.has(h.c) && same(x.h!, h.text)) : undefined;
    if (to) take(x, to, 'same');
    else rest.push(x);
  }
  for (const x of rest) {
    if (!x.h) {
      out.cols.push(x);
      taken.add(x.c);
      continue;
    }
    const fits = heads.filter((h) => !taken.has(h.c) && h.f && h.f === x.f);
    if (fits.length === 1) take(x, fits[0], 'item');
    else out.lost.push(x.h);
  }
  const used = new Set(old.map((x) => x.f));
  for (const h of heads)
    if (h.f && !taken.has(h.c) && !used.has(h.f)) {
      out.cols.push({ c: h.c, f: h.f, h: h.text });
      out.added.push(h.text);
    }
  out.cols.sort((a, b) => a.c - b.c);
  return out;
}

const list = (a: string[]): string =>
  a
    .slice(0, 4)
    .map((x) => '«' + x + '»')
    .join(', ') + (a.length > 4 ? ' και ' + (a.length - 4) + ' ακόμα' : '');

/** The note after a carry: what went to the new file, and what the user must look at. */
export function carrySay(c: Carried, cells: number, tables = 0): string {
  const left = [
    c.lost.length ? 'Δεν βρέθηκαν στο νέο αρχείο οι στήλες: ' + list(c.lost) + '.' : '',
    tables
      ? 'Οι ' +
        tables +
        ' άλλοι πίνακες του εντύπου μένουν όπως ήταν: δες τη γραμμή των επικεφαλίδων τους στο «Πού γράφει».'
      : '',
    cells ? 'Τα ' + cells + ' κελιά του εντύπου (π.χ. ημερομηνία, τίτλος) θέλουν να τα ξαναβάλεις.' : '',
  ].filter(Boolean);
  return [
    'Το αρχείο άλλαξε. Οι στήλες πέρασαν στο νέο αρχείο: ' + (c.cols.length - c.added.length) + '.',
    c.moved.length ? 'Μετακινήθηκαν: ' + list(c.moved) + '.' : '',
    c.renamed.length ? 'Άλλαξαν λέξεις: ' + list(c.renamed) + '.' : '',
    c.added.length ? 'Νέες στήλες: ' + list(c.added) + '.' : '',
    ...left,
  ]
    .filter(Boolean)
    .join(' ');
}

/** The saved file of the user (not one the app made) that has the name of the file just brought; the first. */
export const sameTplName = (tpls: RepTpl[], name: string, prefer?: string): RepTpl | undefined =>
  tpls.find((t) => t.id === prefer && !t.built && same(t.name, name)) ??
  tpls.find((t) => !t.built && same(t.name, name));

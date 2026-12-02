// Labels with values: a word followed by its value («Λ/Υ:», «Αυλώνας, 25/09/26», «1. ΕΓΓΡΑΦΕΣ:») (`findLabels`).
//
// Does NOT: look inside regions that were already found (the caller gives `covered`).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import { valueText, type Grid } from './sheetModel';
import type { Lexicon } from './lexicon';
import { usable } from './shapeCols';
import type { LabelCell } from './shapeTypes';

const PLACE_DATE = /^([^\d,:]{2,40}),\s*(\d{1,2})\s*[/.\-\s]\s*(\d{1,2}|\p{L}{3,9})\s*[/.\-\s]\s*(\d{2,4})\s*$/u;
const DATE_AT_END = /\d{1,2}\s*[/.]\s*\d{1,2}(\s*[/.]\s*\d{2,4})?\s*$/;

/** Is the cell (or the merge it is the top-left of) empty and without a formula? */
function freeAt(g: Grid, r: number, c: number): boolean {
  if (r < 0 || c < 0) return false;
  const m = g.mergeOf(r, c);
  const ar = m ? m.r1 : r;
  const ac = m ? m.c1 : c;
  return g.text(ar, ac) === '' && !g.isFormula(ar, ac);
}

/** A known label word followed by a date inside the same cell («ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ … ΤΗΣ 24/09/26»). */
function dateLabel(lex: Lexicon, r: number, c: number, t: string): LabelCell | null {
  if (!DATE_AT_END.test(t) || !/\p{L}{3}/u.test(t)) return null;
  const lab = t
    .replace(DATE_AT_END, '')
    .replace(/\s+ΤΗΣ\s*$/i, '')
    .replace(/\s+\S*\d\S*(\s+|$)/g, ' ')
    .trim();
  const m = lex.match(lab, { kinds: ['label'] });
  return usable(m) ? { r, c, text: t, match: m, value: { r, c }, side: 'inside' } : null;
}

/** Where the value of a label goes: right of the label (after its merge), else below it, else nowhere. */
function valuePlace(g: Grid, r: number, c: number): Pick<LabelCell, 'value' | 'side'> & { occupied?: boolean } {
  const mg = g.mergeAt(r, c);
  const r2 = mg ? mg.r2 : r;
  const c2 = mg ? mg.c2 : c;
  if (freeAt(g, r, c2 + 1) && c2 + 1 < Math.max(g.nCols, c2 + 2)) {
    const mm = g.mergeOf(r, c2 + 1);
    return { value: { r: mm ? mm.r1 : r, c: mm ? mm.c1 : c2 + 1 }, side: 'right' };
  }
  if (r2 + 1 < Math.max(g.nRows, r2 + 2)) {
    const mm = g.mergeOf(r2 + 1, c);
    return {
      value: { r: mm ? mm.r1 : r2 + 1, c: mm ? mm.c1 : c },
      side: 'below',
      ...(!freeAt(g, r2 + 1, c) ? { occupied: true } : {}),
    };
  }
  return { value: null, side: 'none' };
}

/** The label in one cell, or null when the text is not a label. At most one label per cell. */
function labelOf(lex: Lexicon, g: Grid, r: number, c: number, t: string): LabelCell | null {
  const place = PLACE_DATE.exec(t);
  if (place)
    return {
      r,
      c,
      text: t,
      match: { text: t, concept: 'label:placeDate', confidence: 'sure', why: 'τόπος και ημερομηνία' },
      value: { r, c },
      side: 'inside',
      place: place[1].trim(),
    };
  const colon = /:\s*$/.test(t);
  const embedded = /^([^:()\d]{2,30}):\s*(\S.*)$/.exec(t);
  const shortLabel = !/\(/.test(t.split(':')[0]) && t.split(':')[0].trim().split(/\s+/).length <= 4;
  if ((!colon && !embedded) || !shortLabel) return dateLabel(lex, r, c, t);
  const base = t
    .replace(/^\s*\d{1,2}\s*[.)]\s*/, '')
    .replace(/:\s*$/, '')
    .replace(/:.*$/, '')
    .trim();
  const m = lex.match(base, { kinds: ['label'] });
  if (embedded && !colon) return { r, c, text: t, match: m, value: { r, c }, side: 'inside' };
  return { r, c, text: t, match: m, ...valuePlace(g, r, c) };
}

/** The labels of the sheet in the first `scan` rows, outside what `covered` says is already a region. */
export function findLabels(
  lex: Lexicon,
  g: Grid,
  scan: number,
  covered: (r: number, c: number) => boolean,
): LabelCell[] {
  const out: LabelCell[] = [];
  for (let r = 0; r < Math.min(g.nRows, scan); r++) {
    const row = g.sheet.rows[r];
    if (!row) continue;
    for (let c = 0; c < row.length; c++) {
      const t = valueText(row[c]);
      if (!t || t.length > 90 || covered(r, c)) continue;
      const l = labelOf(lex, g, r, c, t);
      if (l) out.push(l);
    }
  }
  return out;
}

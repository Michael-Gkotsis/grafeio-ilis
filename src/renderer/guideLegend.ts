// The mark of a row of the «Υπόμνημα κωδικών» topic (guideShown.ts).
//
// Purpose: `legendMark(code)` = the `@…` mark of the function the code belongs to, '' when the code stays.
// Does NOT: write the row (guideText.ts) or decide what is open. A file apart because guideText.ts may only shrink.
// Owner layer: renderer, next to guideShown.ts.
// Covering test: test/closed-guide.test.ts.
import { TYPES, type TypeKey } from '../core/model/status';

const LEGEND_MARK: Partial<Record<TypeKey, string>> = {
  PUN: 'records.pun',
  LEAVE: 'records.leave',
  HON: 'records.leave',
  SICK: 'records.leave',
  OUT: 'outs',
  DN: 'outs',
  KOL: 'guard',
};

/** @returns the mark in front of the row, with its space */
export function legendMark(k: TypeKey): string {
  const fn = LEGEND_MARK[k] || (TYPES[k].cat === 'med' ? 'records.med' : '');
  return fn ? '@' + fn + ' ' : '';
}

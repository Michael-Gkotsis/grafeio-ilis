// The draft of an own measure («Δικό μου μέγεθος…», L25.7): what the window edits, and the lists the sentence offers.
//
// Purpose: pure functions. `draftOf` / `measureOf` (the window's draft <-> the measure of the question), `withPartKind`
//   (a part gets another operation), `partKinds` (the operations a part offers), `formulaFits` (does the source still
//   have every field of the measure), `formulaProblem` (why «Εντάξει» is closed), `minePicks` (the formulas of the
//   user's kept analyses of ONE source, by their words), `FORMULA_OPS_WORDS`.
// Does NOT: draw (ui/FormulaDialog.tsx), run the question or check it (core/analytics/formula.ts does).
// Owner layer: renderer/pages/analyses. Why: the user builds the formula from choices only; every rule of the window
//   (a number operation needs a number field, a filter needs a field the source has) is testable without a render.
// Covering test: test/analyses-formula.test.ts.
import { WHO_FIELD } from '../../../../core/analytics/measures';
import type {
  BaseMeasure,
  Filter,
  FormulaMeasure,
  FormulaOp,
  FormulaPart,
  Measure,
  SavedAnalysis,
  SourceId,
} from '../../../../core/analytics/types';
import { fieldOf, formulaWords, numberFields, opsFor, type OpDef } from './words';

/** The kinds a part measures: the base operations only (no share, no difference). */
type PartKind = BaseMeasure['kind'];
const PART_KINDS: PartKind[] = ['count', 'distinct', 'sum', 'mean', 'min', 'max', 'median'];
/** One side of the window: the operation, its number field (when it needs one) and the «Μόνο κάποιοι…» chips. */
export interface PartDraft {
  kind: PartKind;
  field: string;
  only: Filter[];
}
/** What the window edits. */
export interface FormulaDraft {
  a: PartDraft;
  op: FormulaOp;
  b: PartDraft;
  /** The optional name; '' = the words of the formula. */
  label: string;
}
/** The four choices of «Πράξη» of the window. */
export const FORMULA_OPS_WORDS: { id: FormulaOp; label: string }[] = [
  { id: 'pct', label: '÷ σε ποσοστό %' },
  { id: 'div', label: '÷' },
  { id: 'minus', label: '−' },
  { id: 'plus', label: '+' },
];
/** The option values of the list «Πράξη» that are not an operation. */
export const FORMULA_NOW = 'formula';
export const FORMULA_NEW = 'formula:new';
/** The value of the option for the kept formula number `i`. */
export const mineValue = (i: number): string => 'mine:' + i;

/** The operations a part offers for `src`: the base ones (a number operation only when the source has a number field). */
export const partKinds = (src: SourceId): OpDef[] => opsFor(src).filter((o) => PART_KINDS.includes(o.id as PartKind));
const isNumKind = (k: PartKind): boolean => k !== 'count' && k !== 'distinct';
const fieldKey = (m: BaseMeasure): string => ('field' in m ? m.field : '');

/** The part with another operation: a number operation keeps its field when it has one, else the first number field. */
export function withPartKind(p: PartDraft, kind: PartKind, src: SourceId): PartDraft {
  if (kind === 'count') return { ...p, kind, field: '' };
  if (kind === 'distinct') return { ...p, kind, field: WHO_FIELD };
  const keep = isNumKind(p.kind) && fieldOf(src, p.field) ? p.field : '';
  return { ...p, kind, field: keep || (numberFields(src)[0]?.key ?? '') };
}
/** The part with number field `field`. */
export const withPartField = (p: PartDraft, field: string): PartDraft => (isNumKind(p.kind) ? { ...p, field } : p);
const partOf = (p: FormulaPart | undefined): PartDraft => ({
  kind: p?.m.kind ?? 'count',
  field: p ? fieldKey(p.m) : '',
  only: p?.only ?? [],
});
const partMeasure = (p: PartDraft): FormulaPart => ({
  m: (p.kind === 'count' ? { kind: 'count' } : { kind: p.kind, field: p.field }) as BaseMeasure,
  ...(p.only.length ? { only: p.only } : {}),
});
/** The draft of measure `m`: an own measure as it is; anything else starts «Πλήθος ÷ Πλήθος (%)». */
export const draftOf = (m: Measure): FormulaDraft =>
  m.kind === 'formula'
    ? { a: partOf(m.a), op: m.op, b: partOf(m.b), label: m.label ?? '' }
    : { a: partOf(undefined), op: 'pct', b: partOf(undefined), label: '' };
/** The measure of a draft (the name after trim, none when empty; a part with no filter has no `only`). */
export const measureOf = (d: FormulaDraft): FormulaMeasure => ({
  kind: 'formula',
  a: partMeasure(d.a),
  op: d.op,
  b: partMeasure(d.b),
  ...(d.label.trim() ? { label: d.label.trim() } : {}),
});
/** The words of a draft: the placeholder of «Όνομα». */
export const draftWords = (d: FormulaDraft, src: SourceId): string => formulaWords(src, measureOf({ ...d, label: '' }));

/** Why «Εντάξει» is closed (a Greek sentence), or null. */
export function formulaProblem(d: FormulaDraft, src: SourceId): string | null {
  for (const [name, p] of [
    ['Πρώτο', d.a],
    ['Δεύτερο', d.b],
  ] as const)
    if (isNumKind(p.kind) && !fieldOf(src, p.field)) return 'Διάλεξε αριθμητικό πεδίο στο «' + name + '».';
  return null;
}

const partFits = (p: FormulaPart, src: SourceId): boolean =>
  (p.m.kind === 'count' || fieldKey(p.m) === WHO_FIELD || !!fieldOf(src, fieldKey(p.m))) &&
  (p.only ?? []).every((f) => !!fieldOf(src, f.field));
/** True when `src` has every field the measure reads (a change of source drops a formula that it does not fit). */
export const formulaFits = (m: FormulaMeasure, src: SourceId): boolean => partFits(m.a, src) && partFits(m.b, src);

/** One formula the user kept: its words and the measure. */
export interface MinePick {
  value: string;
  text: string;
  measure: FormulaMeasure;
}
/**
 * The own measures of the kept analyses of source `src`, one for each different `{a, op, b}`, by their words («Τα μεγέθη
 * μου»). Nothing is stored for this: the list is read from the kept analyses.
 */
export function minePicks(kept: SavedAnalysis[], src: SourceId): MinePick[] {
  const seen = new Set<string>();
  const out: MinePick[] = [];
  for (const a of kept) {
    const m = a.query.measure;
    if (a.query.source !== src || m.kind !== 'formula') continue;
    const key = JSON.stringify({ a: m.a, op: m.op, b: m.b });
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ value: mineValue(out.length), text: formulaWords(src, m), measure: m });
  }
  return out;
}

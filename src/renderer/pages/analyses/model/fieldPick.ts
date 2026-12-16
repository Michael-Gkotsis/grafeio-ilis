// Own fields in the step «Τι μετράς»: the rows under «ΔΙΚΑ ΜΟΥ», and what a press does to the question.
//
// Purpose: pure functions. `ownRows` (a row for each own field: «ƒ name», «ανά άτομο» or «σύνολο» at the right, the picked one
//   marked), `isOwnPick` (the question measures an own field now), `applyOwnPick` (the question after a press).
// Does NOT: ask the worker or save anything (the screen does), and does not change the ready sources.
// Owner layer: renderer/pages/analyses. Why: a field «ανά άτομο» is added to the people (`Query.own`) and averaged by room, the
//   way the engine expects; a field «σύνολο» is the formula measure itself, cut by the day. Either way the engine does the
//   arithmetic and the question stays an ordinary `Query` that can be saved.
// Covering test: test/analyses-own-field.test.ts.
import { formulaOf, ownFieldOf, ownKeyOf, type AnaDef, type OwnFieldDef } from '../../../../core/analytics/defs';
import { leavesOf } from '../../../../core/analytics/formulaShape';
import type { Query, SourceId } from '../../../../core/analytics/types';
const CADRE_SOURCES: readonly SourceId[] = ['cadre', 'cadreAbs', 'cadreDuties'];
/** Row shape shared with steps.ts (declared here so the two files do not import each other). */
export interface OwnRow {
  key: string;
  label: string;
  note?: string;
  on: boolean;
  off?: string;
}

/** The own fields among the definitions, in the order they are kept. */
export const fieldsOf = (defs: readonly AnaDef[]): OwnFieldDef[] =>
  defs.filter((d): d is OwnFieldDef => d.kind === 'field');
/** The key of the row of an own field in the list. */
export const OWN_ROW = 'own:';
/** Does the question measure an own field (a formula, or a number from `Query.own`)? */
export const isOwnPick = (q: Query): boolean => q.measure.kind === 'formula' || (q.own ?? []).length > 0;
const picked = (q: Query, d: OwnFieldDef): boolean =>
  d.per === 'total'
    ? q.measure.kind === 'formula' && q.measure.label === d.name
    : (q.own ?? []).some((o) => o.key === ownKeyOf(d.id));
/** The own field the question measures, or undefined. */
export const pickedField = (fields: readonly OwnFieldDef[], q: Query): OwnFieldDef | undefined =>
  fields.find((d) => picked(q, d));
/** The rows under «ΔΙΚΑ ΜΟΥ». */
export const ownRows = (fields: readonly OwnFieldDef[], q: Query): OwnRow[] =>
  fields.map((d) => ({
    key: OWN_ROW + d.id,
    label: 'ƒ ' + d.name,
    note: d.per === 'person' ? 'ανά άτομο' : 'σύνολο',
    on: picked(q, d),
  }));
/**
 * The question after the user picks field `d`. «Σύνολο»: the formula as the measure, cut by the day, over the source of its
 * first leaf. «Ανά άτομο»: the soldiers with the field added, the mean of it for each room (the cadre by rank, when every
 * source of the formula is a cadre source). Days stay; filters and groups of
 * the old question go (they belong to another source).
 */
export function applyOwnPick(q: Query, d: OwnFieldDef): Query {
  const f = formulaOf(d);
  if (f) {
    const source = leavesOf(d.expr)[0]?.source ?? q.source;
    return { source, range: q.range, by: [{ field: 'day', by: 'day' }], measure: f };
  }
  const own = ownFieldOf(d);
  if (!own) return q;
  // the people are the rows of the source: a formula of cadre sources only is a number of the cadre, by rank
  const leaves = leavesOf(d.expr);
  const cadre = leaves.length > 0 && leaves.every((l) => CADRE_SOURCES.includes(l.source));
  return {
    source: cadre ? 'cadre' : 'people',
    range: q.range,
    by: [{ field: cadre ? 'rank' : 'room' }],
    measure: { kind: 'mean', field: own.key },
    own: [own],
  };
}

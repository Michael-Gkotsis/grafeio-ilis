// The sources «Στρατιώτες» and «Στελέχη»: one row per person.
//
// Purpose: `PEOPLE`, `CADRE`.
// Does NOT: join anything (the person fields are the fields of the row).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: «how many soldiers by room and Σ.Ι.» is the simplest question and must read the same fields as Έντυπα.
//   A soldier is in the strength in the range when he is active (or left on or after its first day) and has not
//   joined after its last day.
// Covering tests: test/analytics-query.test.ts, test/analytics-property.test.ts.
import { CADRE_FIELDS, cadreFacts, PERSON_FIELDS } from './personFields';
import { type Ctx, type Source, whoKey } from './srcCommon';
import type { Built } from './srcCommon';

const inStrength = (c: Ctx, p: { active: boolean; inOn?: string; outOn?: string }): boolean =>
  (p.active || (!!p.outOn && p.outOn >= c.range.from)) && (!p.inOn || p.inOn <= c.range.to);

function buildPeople(c: Ctx): Built {
  return {
    rows: c.s.people
      .filter((p) => inStrength(c, p))
      .map((p) => ({ id: 'p:' + p.id, office: p.sub || '', who: whoKey(p), v: c.facts(p) })),
  };
}
function buildCadre(c: Ctx): Built {
  return {
    rows: (c.s.cadreList || [])
      .filter((m) => inStrength(c, { active: m.active, outOn: m.outOn }))
      .map((m) => ({ id: 'c:' + m.id, office: m.sub || '', who: 'c:' + m.id, v: cadreFacts(c.s, m) })),
  };
}
/** Soldiers: one row per soldier in the strength sometime in the range. */
export const PEOPLE: Source = { id: 'people', label: 'Στρατιώτες', fields: PERSON_FIELDS, build: buildPeople };
/** Cadre: one row per member in the strength sometime in the range. */
export const CADRE: Source = { id: 'cadre', label: 'Στελέχη', fields: CADRE_FIELDS, build: buildCadre };

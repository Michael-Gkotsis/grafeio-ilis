// The words of a question as a person asks it: «Πόσες υπηρεσίες», «Διαθέσιμοι (άθροισμα)», «ανά «Θάλαμος»», «από 01/12 ως 16/12».
//
// Purpose: pure `whatAsk` (the first part of the question: what is counted or summed), `byAsk` (the splits) and `rangeAsk`
//   (the days, without the year when both days are in the same year).
// Does NOT: write the parts that open a step (steps.ts `sentenceParts`) or the words of the old lists (words.ts).
// Owner layer: renderer/pages/analyses. Why: Michael 15/12: the old sentence read like the engine («Μέτρα ΗΚΑΙ ανά μέρα
//   (Άθροισμα)»); the question must read like the mockup b2 («Πόσες υπηρεσίες έκανε κάθε θάλαμος, από 01/12 ως 15/12»).
// Covering test: test/analyses-steps.test.ts.
import type { BaseMeasure, DayRange, Query, SourceId } from '../../../../core/analytics/types';
import { dmy } from '../../../../core/lib/dates';
import { dimText, fieldOf, opLabel } from './words';

/** «How many» of each source, as a person asks it. */
const COUNT_ASK: Record<SourceId, string> = {
  people: 'Πόσοι στρατιώτες',
  cadre: 'Πόσα στελέχη',
  status: 'Πόσες καταστάσεις',
  cadreAbs: 'Πόσες απουσίες στελεχών',
  requests: 'Πόσες αιτήσεις',
  duties: 'Πόσες υπηρεσίες',
  cadreDuties: 'Πόσες υπηρεσίες στελεχών',
  caps: 'Πόσες εξαιρέσεις',
  exits: 'Πόσες έξοδοι',
  hkai: 'Πόσες μέρες ΗΚΑΙ',
  assets: 'Πόσα είδη του μητρώου',
  assetEvents: 'Πόσες κινήσεις μητρώου',
  weaponMoves: 'Πόσες κινήσεις όπλων',
  notes: 'Πόσες σημειώσεις',
  papers: 'Πόσα χαρτιά',
  metrics: 'Πόσες μέρες',
};

/** The words of a base measure: «Πόσες υπηρεσίες», «Πόσα διαφορετικά άτομα (…)», «Διαθέσιμοι (άθροισμα)». */
function baseAsk(src: SourceId, m: BaseMeasure, own?: Query['own']): string {
  if (m.kind === 'count') return COUNT_ASK[src];
  const mine = 'field' in m ? own?.find((o) => o.key === m.field) : undefined;
  if (mine) return mine.label + ' (' + opLabel(m.kind).toLowerCase() + ')';
  if (m.kind === 'distinct') return 'Πόσα διαφορετικά άτομα (' + COUNT_ASK[src].toLowerCase() + ')';
  return (fieldOf(src, m.field)?.label ?? m.field) + ' (' + opLabel(m.kind).toLowerCase() + ')';
}

/** What the question counts; a share or a difference names its base: «Πόσες υπηρεσίες (% του συνόλου)»; a formula its name. */
export function whatAsk(q: Query): string {
  const m = q.measure;
  if (m.kind === 'formula') return m.label ?? 'Δικός μου υπολογισμός';
  if (m.kind === 'shareRow' || m.kind === 'shareCol' || m.kind === 'shareTotal' || m.kind === 'diffMean')
    return baseAsk(q.source, m.of ?? { kind: 'count' }) + ' (' + opLabel(m.kind).toLowerCase() + ')';
  return baseAsk(q.source, m as BaseMeasure, q.own);
}

/** The splits: «ανά μέρα», «ανά «Θάλαμος» και ανά μήνα»; '' with none. */
export const byAsk = (q: Query): string =>
  (q.by ?? [])
    .map((d, i) => {
      const date = fieldOf(q.source, d.field)?.type === 'date';
      const word = dimText(q.source, d);
      return (i ? 'και ανά ' : 'ανά ') + (date ? word.toLowerCase() : '«' + word + '»');
    })
    .join(' ');

/** «από 01/12 ως 16/12» (no year when both days are in one year), else with the year. */
export function rangeAsk(r: DayRange): string {
  const one = r.from.slice(0, 4) === r.to.slice(0, 4);
  const d = (x: string) => (one ? dmy(x).slice(0, 5) : dmy(x));
  return 'από ' + d(r.from) + ' ως ' + d(r.to);
}

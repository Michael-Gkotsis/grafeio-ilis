// The words of an own measure: «Ένοπλοι ÷ Σε δύναμη (%)», «Πλήθος (μόνο Σ.Ι.: Ι1) − Πλήθος (μόνο Σ.Ι.: όχι Ι1)».
//
// Purpose: `formulaText` (the whole measure: its name, else the words of its two parts), `partText` (one part),
//   `FORMULA_WORDS` (the Greek word of each base measure).
// Does NOT: check a measure (formula.ts) or know the fields of a source: the caller gives the label of a field and,
//   for a day number of the catalogue, the label of a metric id.
// Owner layer: core/analytics (pure: no fs, no Electron, no React). Pure on purpose, so the screen, the title of a
//   chart, the name a kept analysis gets and Έντυπα (L25.8) all read the same words.
// Why: a part that is `sum` of `value` with a filter on one metric of «Μεγέθη της μέρας» reads as the metric itself
//   («Ένοπλοι (Σ.Ι. όχι άοπλος)»): «Άθροισμα Τιμή» would say nothing to the user.
// Covering test: test/analytics-formula.test.ts.
import { dmy } from '../lib/dates';
import type { Filter, FormulaMeasure, FormulaPart, Val } from './types';

/** The word of each base measure, as in the list «Πράξη» of the sentence. */
export const FORMULA_WORDS: Record<string, string> = {
  count: 'Πλήθος',
  distinct: 'Διαφορετικά άτομα',
  sum: 'Άθροισμα',
  mean: 'Μέσος όρος',
  min: 'Ελάχιστο',
  max: 'Μέγιστο',
  median: 'Διάμεσος',
};
const SIGNS: Record<FormulaMeasure['op'], string> = { pct: ' ÷ ', div: ' ÷ ', minus: ' − ', plus: ' + ' };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const METRIC_KEYS = ['metric', 'metricId'];

const val = (v: Val | number | string): string =>
  typeof v === 'boolean' ? (v ? 'Ναι' : 'Όχι') : typeof v === 'string' && ISO.test(v) ? dmy(v) : String(v ?? '');
/** The short text of a filter: «Σ.Ι.: Ι1», «Σ.Ι.: όχι Ι1», «Μήνες θητείας: τουλάχιστον 3». */
function filterShort(f: Filter, label: string): string {
  const head = label + ': ';
  switch (f.op) {
    case 'is':
      return head + val(f.value);
    case 'isNot':
      return head + 'όχι ' + val(f.value);
    case 'oneOf':
      return head + f.values.map(val).join(', ');
    case 'noneOf':
      return head + 'όχι ' + f.values.map(val).join(', ');
    case 'atLeast':
      return head + 'τουλάχιστον ' + val(f.value);
    case 'atMost':
      return head + 'το πολύ ' + val(f.value);
    case 'between':
      return head + 'από ' + val(f.lo) + ' ως ' + val(f.hi);
    default:
      return head + f.text;
  }
}
/** The names a filter on a metric asks for (`is` / `oneOf`), or null when it is not such a filter or a name is unknown. */
function metricNames(f: Filter, metricLabel?: (id: string) => string | undefined): string[] | null {
  if (!METRIC_KEYS.includes(f.field)) return null;
  const raw = f.op === 'is' ? [f.value] : f.op === 'oneOf' ? f.values : null;
  if (!raw) return null;
  const ids = raw.map(String);
  if (f.field === 'metric') return ids;
  const names = ids.map((id) => metricLabel?.(id));
  return names.every((n): n is string => !!n) ? names : null;
}
/**
 * One part in words: «Πλήθος», «Άθροισμα Διαθέσιμοι», «Πλήθος (μόνο Σ.Ι.: Ι1)». A sum of `value` with a metric filter reads
 * as the metric («Ένοπλοι (Σ.Ι. όχι άοπλος)»).
 * @param fieldLabel the label of a field key of the source
 * @param metricLabel the label of a metric id of the catalogue (none = an id is read as an ordinary filter)
 */
export function partText(
  p: FormulaPart,
  fieldLabel: (key: string) => string,
  metricLabel?: (id: string) => string | undefined,
): string {
  const only = p.only ?? [];
  const at = only.findIndex((f) => metricNames(f, metricLabel));
  const names = at >= 0 ? metricNames(only[at], metricLabel) : null;
  const m = p.m;
  const asMetric = !!names && m.kind === 'sum' && m.field === 'value';
  const rest = asMetric ? only.filter((_, i) => i !== at) : only;
  const word = FORMULA_WORDS[m.kind] + ('field' in m && m.field !== '$who' ? ' ' + fieldLabel(m.field) : '');
  const head = asMetric && names ? names.join(', ') : word;
  return rest.length ? head + ' (μόνο ' + rest.map((f) => filterShort(f, fieldLabel(f.field))).join(', ') + ')' : head;
}
/**
 * The words of own measure `m`: its name when it has one (after trim), else «<a> ÷ <b> (%)», «<a> ÷ <b>», «<a> − <b>»,
 * «<a> + <b>».
 * @see test/analytics-formula.test.ts
 */
export function formulaText(
  m: FormulaMeasure,
  fieldLabel: (key: string) => string,
  metricLabel?: (id: string) => string | undefined,
): string {
  const name = m.label?.trim();
  if (name) return name;
  const text = partText(m.a, fieldLabel, metricLabel) + SIGNS[m.op] + partText(m.b, fieldLabel, metricLabel);
  return m.op === 'pct' ? text + ' (%)' : text;
}

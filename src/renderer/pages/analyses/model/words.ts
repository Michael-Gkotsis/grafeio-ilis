// The words of the sentence of «Αναλύσεις»: the lists of «τι», «πράξη», «ανά», «μόνο» and the quick days.
//
// Purpose: `OPS` (the operations), `BY_WORDS` (how a date is cut), `QUICK` (quick ranges), the lists the sentence
//   offers for a source (`opsFor`, `groupFields`, `filterFields`, `numberFields`) and the short texts of a filter
//   chip (`filterText`) and of a group (`dimText`).
// Does NOT: change a question (edit.ts), draw anything or call the api.
// Owner layer: renderer/pages/analyses. Why: ONE file holds every Greek word of the sentence, so the same words are
//   used by the sentence, the title of a chart and the name a kept analysis gets; they are the words of Έντυπα.
// Covering test: test/analyses-view.test.ts.
import { dmy, type ISODate } from '../../../../core/lib/dates';
import { formulaText } from '../../../../core/analytics/formulaText';
import { fieldIn, SOURCES } from '../../../../core/analytics/sources';
import type {
  DateBy,
  DayRange,
  Dim,
  FieldDef,
  Filter,
  FormulaMeasure,
  Measure,
  SourceId,
} from '../../../../core/analytics/types';
import { emptyState } from '../../../../core/model/state';
import { metricsOf } from '../../../../core/reports/metrics';
import { SOURCE_IDS } from '../../../../core/analytics/types';

/** The id of an operation of the list «Πράξη». */
export type OpId = Measure['kind'];
/** One operation: its words, and whether it asks for a number field. */
export interface OpDef {
  id: OpId;
  label: string;
  /** The operation works on a number field (sum, mean, min, max, median). */
  field?: true;
}
/** «Πράξη»: count first, then the number operations, then the derived ones. */
export const OPS: OpDef[] = [
  { id: 'count', label: 'Πλήθος' },
  { id: 'distinct', label: 'Διαφορετικά άτομα' },
  { id: 'sum', label: 'Άθροισμα', field: true },
  { id: 'mean', label: 'Μέσος όρος', field: true },
  { id: 'min', label: 'Ελάχιστο', field: true },
  { id: 'max', label: 'Μέγιστο', field: true },
  { id: 'median', label: 'Διάμεσος', field: true },
  { id: 'shareRow', label: '% της γραμμής' },
  { id: 'shareCol', label: '% της στήλης' },
  { id: 'shareTotal', label: '% του συνόλου' },
  { id: 'diffMean', label: 'Διαφορά από τον μέσο όρο' },
];
/** The word of an operation. */
export const opLabel = (id: OpId): string => OPS.find((o) => o.id === id)?.label ?? id;

/** The labels of the metrics of the catalogue with the default lists (a metric the user's lists add reads as its id). */
const METRIC_NAMES = new Map(metricsOf(emptyState()).map((m) => [m.id, m.label]));

/** How a date is cut, in the words after «ανά». */
export const BY_WORDS: Record<DateBy, string> = {
  day: 'μέρα',
  week: 'εβδομάδα',
  month: 'μήνα',
  weekday: 'μέρα της εβδομάδας',
};
/** The cuts in the order of the list. */
export const BY_ORDER: DateBy[] = ['day', 'week', 'month', 'weekday'];

/** The sources in the order of the list «Μέτρα». */
export const sourceChoices = (): { id: SourceId; label: string }[] =>
  SOURCE_IDS.map((id) => ({ id, label: SOURCES[id].label }));

/** The `office` field is for «Όλη η Μονάδα» only: in other scopes every row has the same office. */
const OFFICE_KEY = 'office';
const visible = (f: FieldDef, all: boolean): boolean => all || f.key !== OFFICE_KEY;
/** The number fields of a source (for sum, mean, min, max, median). */
export const numberFields = (src: SourceId): FieldDef[] => SOURCES[src].fields.filter((f) => f.type === 'num');
/** What may follow «ανά»: any field that is not a number. */
/** The fields of the source itself (service, seat, kind…) before the fields of the person (`src` set). */
const ownFirst = (fs: FieldDef[]): FieldDef[] => [...fs.filter((f) => !f.src), ...fs.filter((f) => f.src)];
export const groupFields = (src: SourceId, all: boolean): FieldDef[] =>
  ownFirst(SOURCES[src].fields.filter((f) => f.type !== 'num' && visible(f, all)));
/** What may follow «μόνο»: every field of the source. */
export const filterFields = (src: SourceId, all: boolean): FieldDef[] =>
  ownFirst(SOURCES[src].fields.filter((f) => visible(f, all)));
/** The operations a source offers: the number operations only when it has a number field. */
export const opsFor = (src: SourceId): OpDef[] => {
  const hasNum = numberFields(src).length > 0;
  return OPS.filter((o) => !o.field || hasNum);
};
/** The field `key` of `src` (also the ΗΚΑΙ cells), or undefined. */
export const fieldOf = (src: SourceId, key: string): FieldDef | undefined => fieldIn(SOURCES[src], key);
/** The words of an own measure for source `src`: its name, else «Ένοπλοι (Σ.Ι. όχι άοπλος) ÷ Σε δύναμη (στρατιώτες) (%)». */
export const formulaWords = (src: SourceId, m: FormulaMeasure): string =>
  formulaText(
    m,
    (k) => fieldOf(src, k)?.label ?? k,
    (id) => METRIC_NAMES.get(id),
  );
/** The words of a measure in a sentence or a title: «Άθροισμα», «% της γραμμής», or the words of an own measure. */
export const opWords = (src: SourceId, m: Measure): string =>
  m.kind === 'formula' ? formulaWords(src, m) : opLabel(m.kind);

/** The text of a group: «μήνα» for the day field cut by month, «Θάλαμος» for a list, «Μπήκε (μήνα)» for another date. */
export function dimText(src: SourceId, d: Dim): string {
  const def = fieldOf(src, d.field);
  if (!def) return d.field;
  if (def.type !== 'date') return def.label;
  const cut = BY_WORDS[d.by ?? 'day'];
  return def.key === 'day' ? cut : def.label + ' (' + cut + ')';
}

/** Yes / no for a yes-no field. */
export const yesNo = (v: unknown): string => (v ? 'Ναι' : 'Όχι');
const valText = (def: FieldDef, v: unknown): string =>
  def.type === 'bool' ? yesNo(v) : def.type === 'date' ? dmy(String(v)) : String(v);

/** The text of a filter chip: «Ένοπλη: Ναι», «Μήνες θητείας: τουλάχιστον 3», «Μπήκε: από 01/09/2026 ως 30/09/2026». */
export function filterText(src: SourceId, f: Filter): string {
  const def = fieldOf(src, f.field);
  if (!def) return f.field;
  const head = def.label + ': ';
  switch (f.op) {
    case 'is':
      return head + valText(def, f.value);
    case 'isNot':
      return head + 'όχι ' + valText(def, f.value);
    case 'oneOf':
      return head + f.values.map((v) => valText(def, v)).join(', ');
    case 'noneOf':
      return head + 'όχι ' + f.values.map((v) => valText(def, v)).join(', ');
    case 'atLeast':
      return head + 'τουλάχιστον ' + valText(def, f.value);
    case 'atMost':
      return head + 'το πολύ ' + valText(def, f.value);
    case 'between':
      return head + 'από ' + valText(def, f.lo) + ' ως ' + valText(def, f.hi);
    case 'hasText':
      return head + f.text;
  }
}

/** A quick choice of the days. */
export interface QuickRange {
  id: 'month' | 'months3' | 'year';
  label: string;
}
/** «Αυτός ο μήνας», «Τελευταίοι 3 μήνες», «Φέτος». */
export const QUICK: QuickRange[] = [
  { id: 'month', label: 'Αυτός ο μήνας' },
  { id: 'months3', label: 'Τελευταίοι 3 μήνες' },
  { id: 'year', label: 'Φέτος' },
];
const monthStart = (d: ISODate, back: number): ISODate => {
  const m = +d.slice(5, 7) - 1 - back;
  const y = +d.slice(0, 4) + Math.floor(m / 12);
  return y + '-' + String((((m % 12) + 12) % 12) + 1).padStart(2, '0') + '-01';
};
/** The days of a quick choice, ending today. */
export function quickRange(id: QuickRange['id'], today: ISODate): DayRange {
  if (id === 'year') return { from: today.slice(0, 4) + '-01-01', to: today };
  return { from: monthStart(today, id === 'months3' ? 2 : 0), to: today };
}
/** The quick choice that the range is, or null. */
export const quickOf = (r: DayRange, today: ISODate): QuickRange['id'] | null =>
  QUICK.find((q) => {
    const x = quickRange(q.id, today);
    return x.from === r.from && x.to === r.to;
  })?.id ?? null;
/** Both days written dd/mm/yyyy. */
export const rangeText = (r: DayRange): string => 'από ' + dmy(r.from) + ' ως ' + dmy(r.to);

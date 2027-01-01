// Finding a measure a form can write: the ones of the catalogue of values tables, then the day columns of «Αναλύσεις».
//
// Purpose: `formMetricOf`, `formMetricLabel`, `formMetricByTag`, `formMetricGroups`.
// Does NOT: define measures. `tableview` and `analytics` use metricLookup.ts (the old list only), or there is an import
//   cycle: the day columns are made from those counts.
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: one list for everything that reads a form. An old measure always wins a {ΕΤΙΚΕΤΑ} before a new one.
// Covering test: test/day-metrics.test.ts.
import type { AppState } from '../model/state';
import { dayMetricsOf } from './dayMetrics';
import type { FormMetric } from './metricDefs';
import { metricByTag, metricGroups, metricOf } from './metricLookup';
import { plainMetric } from './ownMark';
import { isDayMetric } from './valueRows';
import { tagId } from './valueTags';

const BY_ID = new WeakMap<FormMetric[], Map<string, FormMetric>>();
const BY_TAG = new WeakMap<FormMetric[], Map<string, FormMetric>>();

export function formMetricOf(s: AppState, id: string): FormMetric | undefined {
  const plain = plainMetric(id);
  if (!isDayMetric(plain)) return metricOf(s, plain);
  const list = dayMetricsOf(s);
  let m = BY_ID.get(list);
  if (!m) {
    m = new Map(list.map((x) => [x.id, x]));
    BY_ID.set(list, m);
  }
  return m.get(plain);
}

/** The name of a measure, or «(δεν υπάρχει πια)» when it was removed. */
export const formMetricLabel = (s: AppState, id: string): string => formMetricOf(s, id)?.label || '(δεν υπάρχει πια)';

/** The measure whose label is `tag`: an old one first, else the first new one. */
export function formMetricByTag(s: AppState, tag: unknown): FormMetric | undefined {
  const old = metricByTag(s, tag);
  if (old) return old;
  const list = dayMetricsOf(s);
  let m = BY_TAG.get(list);
  if (!m) {
    m = new Map();
    for (const x of list) {
      const id = tagId(x.label);
      if (id && !m.has(id)) m.set(id, x);
    }
    BY_TAG.set(list, m);
  }
  return m.get(tagId(tag));
}

/**
 * The groups of both lists: the new measures join the group of the same name, else a new group comes at the end; the
 * group of the own fields stays the last.
 */
export function formMetricGroups(s: AppState): { group: string; items: FormMetric[] }[] {
  const old = metricGroups(s);
  const isOwn = (g: { items: FormMetric[] }): boolean => g.items[0].id.startsWith('own:');
  const out = new Map<string, FormMetric[]>(old.filter((g) => !isOwn(g)).map((g) => [g.group, [...g.items]]));
  for (const m of dayMetricsOf(s)) {
    const l = out.get(m.group);
    if (l) l.push(m);
    else out.set(m.group, [m]);
  }
  return [...[...out].map(([group, items]) => ({ group, items })), ...old.filter(isOwn)];
}

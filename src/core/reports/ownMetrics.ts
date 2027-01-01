// The counts of «Πίνακας με αριθμούς» on own fields («Δικά μου πεδία»).
//
// Purpose: `ownMetricsOf` (the counts of every visible field) and `ownMetricOf` (one by id, also by the old name of a
//   choice).
// Does NOT: add them to `metricsOf` (the catalogue of «Αναλύσεις» must stay as it is; metricLookup.ts asks both).
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: the people are those of the other counts: the soldiers in strength on the day (as «Σε δύναμη») and the active
//   cadre (as «Στελέχη σε δύναμη»).
// Covering test: test/of-s3b-values.test.ts.
import { upperKey } from '../lib/text';
import type { OwnField, OwnWho } from '../model/ownField';
import type { AppState } from '../model/state';
import { choiceKey } from '../people/ownChoice';
import { inOrder, isListType, typeOf } from '../people/ownFields';
import { ownMany, ownNum, ownValue } from '../people/ownValues';
import type { Metric } from './metricDefs';
import { cadreActive, total, union, keys, type VCtx, type VSet } from './valueCtx';

const GROUP = 'Δικά μου πεδία';
const WHOM: Record<OwnWho, string> = {
  p: 'Στρατιώτες σε δύναμη',
  c: 'Ενεργά στελέχη',
  pc: 'Στρατιώτες σε δύναμη και ενεργά στελέχη, καθένας μία φορά',
};

// 'p12' of a set → 'p:12' of the values of a field
const ref = (k: string): string => k[0] + ':' + k.slice(1);

function peopleOf(c: VCtx, who: OwnWho): VSet {
  const cadre = who === 'p' ? new Set<string>() : keys(cadreActive(c).map((x) => ({ id: 0, cid: x.id })));
  return who === 'c' ? cadre : union(total(c), cadre);
}

type Test = (f: OwnField, key: string, c: VCtx) => boolean;

function counting(f: OwnField, id: string, words: string, test: Test): Metric {
  return {
    id: 'own:' + f.id + ':' + id,
    label: f.name + ': ' + words,
    group: GROUP,
    kind: 'set',
    tip: WHOM[f.who],
    ...(f.who === 'pc' ? {} : { side: f.who }),
    fn: (c) => new Set([...peopleOf(c, f.who)].filter((k) => test(f, ref(k), c))),
  };
}

// the sum or the mean of the numbers of the people kept; nobody with a number = no number
function number(f: OwnField, id: 'sum' | 'avg', words: string): Metric {
  return {
    ...counting(f, id, words, () => true),
    kind: 'num',
    of: (_c, kept) => {
      const nums = [...kept].map((k) => ownNum(f, ref(k))).filter((n): n is number => n !== null);
      if (!nums.length) return null;
      const sum = nums.reduce((a, n) => a + n, 0);
      return Math.round((id === 'avg' ? sum / nums.length : sum) * 100) / 100;
    },
  };
}

const held = (f: OwnField, key: string): string[] =>
  (typeOf(f) === 'many' ? ownMany(f, key) : [ownValue(f, key)]).filter(Boolean).map((n) => choiceKey(f, upperKey(n)));

// one count for each choice; a hidden choice that nobody holds is not offered but a saved row still finds it
function choices(f: OwnField): Metric[] {
  const used = new Set(Object.keys(f.vals).flatMap((k) => held(f, k)));
  return (f.items || []).map((name) => {
    const key = upperKey(name);
    const m = counting(f, '=' + key, name, (x, r) => held(x, r).includes(key));
    return f.off?.includes(name) && !used.has(key) ? { ...m, off: true } : m;
  });
}

function ofType(f: OwnField): Metric[] {
  const t = typeOf(f);
  if (t === 'yes')
    return [
      counting(f, 'yes', 'Ναι', (x, k) => ownValue(x, k) === '1'),
      counting(f, 'no', 'Όχι', (x, k) => ownValue(x, k) === '0'),
    ];
  if (isListType(t)) return choices(f);
  if (t === 'num') return [number(f, 'sum', 'άθροισμα'), number(f, 'avg', 'μέσος όρος')];
  if (t !== 'date') return [];
  return [counting(f, 'past', 'πέρασε', (x, k, c) => !!ownValue(x, k) && ownValue(x, k) < c.d)];
}

const CACHE = new WeakMap<readonly OwnField[], { list: Metric[]; byId: Map<string, Metric> }>();

function built(s: Pick<AppState, 'ownFields'>): { list: Metric[]; byId: Map<string, Metric> } | undefined {
  const fields = s.ownFields;
  if (!fields?.length) return undefined;
  let hit = CACHE.get(fields);
  if (!hit) {
    const list = inOrder(fields)
      .filter((f) => !f.hidden)
      .flatMap((f) => [
        counting(f, 'any', 'έχουν τιμή', (x, k) => !!ownValue(x, k)),
        counting(f, 'none', 'χωρίς τιμή', (x, k) => !ownValue(x, k)),
        ...ofType(f),
      ]);
    hit = { list, byId: new Map(list.map((m) => [m.id, m])) };
    CACHE.set(fields, hit);
  }
  return hit;
}

/** The counts of the visible own fields, in the order of the fields; none for an office with no field. */
export const ownMetricsOf = (s: Pick<AppState, 'ownFields'>): Metric[] => built(s)?.list ?? [];

/** The count with this id; a choice that got a new name is found by its old one. */
export function ownMetricOf(s: Pick<AppState, 'ownFields'>, id: string): Metric | undefined {
  const b = built(s);
  const hit = b?.byId.get(id);
  const at = id.indexOf(':=');
  if (hit || !b || at < 0) return hit;
  const f = s.ownFields?.find((x) => 'own:' + x.id === id.slice(0, at));
  return f && b.byId.get(id.slice(0, at + 2) + choiceKey(f, id.slice(at + 2)));
}

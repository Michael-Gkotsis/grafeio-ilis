// The weight of each service («Βαριές υπηρεσίες»): how heavy one duty is when people are put in order.
//
// Purpose: `weightsOf` (the weights in force, null when they change nothing), `loadOf` (the weighted duties of one man,
//   the same walk as the counts) and `withWeights` (the settings with new weights, for the command `setRules`).
// Does NOT: count duties. The NUMBER of duties (`Fair.total` / `hol`, `dutyStats`, limits, papers) never reads a weight.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 01/01/2027: «αν κάποιος έχει 9 υπηρεσίες, έχει 9· το βάρος μπορεί να είναι 14». Two numbers,
//   never mixed; the weight only orders.
// Covering test: test/duty-weight.test.ts.
import { JOINT_LY } from '../model/splitLy';
import type { BlockDef, DutyKind } from '../model/duty';
import type { Settings } from '../model/settings';
import { blocksOf, everyBlock, phaseBlocks, rootOf, withBlocks } from '../model/settingsAccess';
import type { AppState, Baseline } from '../model/state';
import type { DutyStat } from './dutyStats';
import { allPosts } from './posts';

/** The smallest and the largest weight; the step is a half. */
export const WEIGHT_MIN = 0.5;
export const WEIGHT_MAX = 5;
/** A weight the app accepts: 0,5 to 5 in halves. */
export const okWeight = (n: unknown): n is number =>
  typeof n === 'number' && n >= WEIGHT_MIN && n <= WEIGHT_MAX && Number.isInteger(n * 2);

/** The weights in force. `key`: of a seat of a post; `entry`: of a duty of the log (with or without a seat). */
export interface Weights {
  key: (k: string) => number;
  entry: (e: { k?: string; t?: string; kind: DutyKind; dy?: true }) => number;
}

// soldiers' services only; a missing or bad number = 1
const weightOf = (b: BlockDef): number => (b.who !== 'cadre' && okWeight(b.weight) ? b.weight : 1);

function build(settings: Settings): Weights | null {
  const current = blocksOf(settings);
  const all = [...current, ...everyBlock(settings)];
  if (all.every((b) => weightOf(b) === 1)) return null;
  const byBlock = new Map<string, number>();
  for (const b of all) if (!byBlock.has(b.id)) byBlock.set(b.id, weightOf(b));
  // a duty with no known service: the weight of the kind's service when the set in force has exactly one, else 1
  const roots = new Map<DutyKind, Map<string, number>>();
  for (const b of current) {
    if (b.gone || b.who === 'cadre') continue;
    let m = roots.get(b.kind);
    if (!m) roots.set(b.kind, (m = new Map()));
    const id = rootOf(settings, b.id);
    if (!m.has(id)) m.set(id, weightOf(b));
  }
  // Λ/Υ and Δ/Υ share a kind: a duty with no seat is Λ/Υ, or Δ/Υ when it says so
  const byKind = (kind: DutyKind, dy?: true) => {
    if (kind === 'ly') return byBlock.get(dy ? 'dy1' : 'ly1') ?? 1;
    const m = roots.get(kind);
    return m?.size === 1 ? [...m.values()][0] : 1;
  };
  const byKey = new Map(allPosts(settings).map((p) => [p.k, byBlock.get(p.block) ?? 1]));
  return {
    key: (k) => byKey.get(k) ?? 1,
    entry: (e) =>
      (e.k ? byKey.get(e.k) : e.t?.startsWith('b:') ? byBlock.get(e.t.slice(2)) : undefined) ?? byKind(e.kind, e.dy),
  };
}

const idx = new WeakMap<Settings, Weights | null>();

/** The weights, or null when the rule is off or every weight is 1 (then nothing reads them). */
export function weightsOf(s: Pick<AppState, 'rules' | 'settings'>): Weights | null {
  if (!s.rules.weigh) return null;
  let w = idx.get(s.settings);
  if (w === undefined) idx.set(s.settings, (w = build(s.settings)));
  return w;
}

/** Weighted duties and weighted holiday duties. */
export interface Load {
  load: number;
  loadHol: number;
}

/**
 * The weighted total of one man, with the same walk as the counts: the log days of `day`, the previous duties (weight by
 * kind; their holidays have no kind, so each one is 1) and the months written by hand of `hand`. «Μετρά για 1»: the day
 * weighs what its heavier duty weighs; holidays count every duty, as the count does.
 */
export function loadOf(
  w: Weights,
  st: DutyStat | undefined,
  base: Baseline | undefined,
  day: (d: string) => boolean,
  hand: (on: string) => boolean,
): Load {
  let load = 0,
    loadHol = 0,
    cd = '',
    top = 0;
  for (const e of st?.log || []) {
    if (!day(e.d)) continue;
    const n = w.entry(e);
    if (!st!.once || e.d !== cd || !st!.once.includes(e.d)) {
      load += n;
      top = n;
    } else if (n > top) {
      load += n - top;
      top = n;
    }
    cd = e.d;
    if (e.h) loadHol += n;
  }
  if (base) {
    for (const [k, n] of Object.entries(base)) if (k !== 'hol' && n) load += n * w.entry({ kind: k as DutyKind });
    loadHol += base.hol || 0;
  }
  for (const h of Object.values(st?.handM || {})) {
    if (!hand(h.on)) continue;
    for (const [k, n] of Object.entries(h.byKey))
      load += n * w.entry(k.startsWith('b:') ? { t: k, kind: 'other' } : { kind: k as DutyKind });
    loadHol += h.hol;
  }
  return { load, loadHol };
}

const comma = (n: number) => String(n).replace('.', ',');

/**
 * The settings with the weights of `weights` (id of the first version of a service → weight) on every version of the
 * service in every set; 1 removes the field. `words` = «ΠΥΛΗ 1,5» for the history, empty when nothing changes.
 * @throws for a weight that is not 0,5 to 5 in halves
 */
export function withWeights(
  settings: Settings,
  weights: Readonly<Record<string, number>>,
): { settings: Settings; words: string } {
  if (Object.values(weights).some((n) => !okWeight(n))) throw new Error('Το βάρος είναι από 0,5 έως 5, με βήμα 0,5');
  const said = new Map<string, string>();
  let next = settings;
  for (const [phase] of phaseBlocks(settings)) {
    const list = blocksOf(settings, phase);
    let changed = false;
    const out = list.map((b) => {
      // a command of an older version sends one weight for both («ly»)
      const n = weights[rootOf(settings, b.id)] ?? (b.kind === 'ly' ? weights[JOINT_LY] : undefined);
      if (n === undefined || b.who === 'cadre' || n === weightOf(b)) return b;
      changed = true;
      said.set(b.name, b.name + ' ' + comma(n));
      const { weight: _w, ...rest } = b;
      return n === 1 ? rest : { ...rest, weight: n };
    });
    if (changed) next = withBlocks(next, phase, out);
  }
  return { settings: next, words: [...said.values()].join(', ') };
}

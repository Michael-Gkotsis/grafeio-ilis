// The draft of «Βαριές υπηρεσίες»: one row per service of the sets in use, the typed weight and what is wrong.
// Purpose: `weightRows`, `readWeight`, `changedWeights`.
// Does NOT: save anything (model/saveRules.ts sends the command `setRules`) or count duties.
// Owner layer: renderer/pages/guard (pure). Why: @decision Michael 01/01/2027: the weight only orders, so it is typed
//   in the rules and nowhere else.
// Covering test: test/duty-weight-screen.test.ts.
import { blocksOf, phaseList, rootOf, type Settings } from '../../../../shared/domain';
import { okWeight } from '../../../../core/duty/dutyWeight';

/** One service: the id of its first version, its name and the saved weight as text. */
export interface WeightRow {
  id: string;
  name: string;
  saved: string;
}

const comma = (n: number) => String(n).replace('.', ',');

/** The services of soldiers in the sets in use (the set in force first), versions folded into one row. */
export function weightRows(st: Settings): WeightRow[] {
  const sets = [st.phase, ...phaseList(st).map((x) => x.id)];
  const rows = new Map<string, WeightRow>();
  for (const b of sets.flatMap((ph) => blocksOf(st, ph))) {
    const id = rootOf(st, b.id);
    if (b.who === 'cadre' || b.gone || b.hidden || rows.has(id)) continue;
    rows.set(id, { id, name: b.name, saved: comma(okWeight(b.weight) ? b.weight : 1) });
  }
  return [...rows.values()];
}

/** The typed weight as a number (decimal comma or point), null when the app does not accept it. */
export function readWeight(text: string): number | null {
  const t = text.trim().replace(',', '.');
  const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
  return okWeight(n) ? n : null;
}

/** The weights the user changed (good values only); undefined when none. */
export function changedWeights(rows: WeightRow[], typed: Record<string, string>): Record<string, number> | undefined {
  const out = rows.flatMap((r) => {
    const n = readWeight(typed[r.id] ?? r.saved);
    return n === null || n === readWeight(r.saved) ? [] : [[r.id, n] as const];
  });
  return out.length ? Object.fromEntries(out) : undefined;
}

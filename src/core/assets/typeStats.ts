// The numbers of each weapon type: total, held, free, in repair.
//
// Purpose: `typeStats` (one line for each type of the rows), `typeKeyOf`, `NO_TYPE`.
// Does NOT: group by rack or draw (renderer/pages/weapons/model/typeRegister.ts).
// Owner layer: core/assets (pure). Why: «Μητρώο όπλων» and the totals of a higher office (gear.ts) must count the same way.
// Covering tests: test/pr233-type-register.test.ts, test/levels-total-gear.test.ts.
import { normGreek } from '../lib/text';
import type { AssetRow } from './assets';

/** Title of the type of a weapon that has none. */
export const NO_TYPE = 'Χωρίς τύπο';

/** The numbers of one weapon type. `held` = person or cadre (as the chip «Χρεωμένα»), `free` = nobody, `repair` = repair or immobile. */
export interface TypeStat {
  /** `normGreek(type)`, the same key as the «Τύπος» menu. */
  key: string;
  title: string;
  total: number;
  held: number;
  free: number;
  repair: number;
}

/** The type key of a row. */
export const typeKeyOf = (r: AssetRow): string => normGreek(r.a.type || '');

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });

/**
 * One line for each type of the rows, the biggest type first (then by name). One pass over the rows.
 * @see test/pr233-type-register.test.ts
 */
export function typeStats(rows: AssetRow[]): TypeStat[] {
  const byKey = new Map<string, TypeStat>();
  for (const r of rows) {
    const k = typeKeyOf(r);
    let s = byKey.get(k);
    if (!s) {
      s = { key: k, title: r.a.type || NO_TYPE, total: 0, held: 0, free: 0, repair: 0 };
      byKey.set(k, s);
    }
    s.total++;
    const h = r.a.holder?.k;
    if (h === 'person' || h === 'cadre') s.held++;
    else if (!h) s.free++;
    if (r.a.state === 'repair' || r.a.state === 'immobile') s.repair++;
  }
  return [...byKey.values()].sort((a, b) => b.total - a.total || collator.compare(a.title, b.title));
}

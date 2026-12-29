// The numbers of each office of a total for «Δύναμη»: Δύναμη, Παρόντες, Κωλυόμενοι, Απόντες.
//
// Purpose: `officeValues` splits the view the counters show (soldiers, cadre or both) by office.
// Does NOT: count by its own rule (the rows are those of `strengthView` and `cadreDay`) or draw.
// Owner layer: renderer/pages/strength (pure).
// Why: the lines of the table must add up to the counters above it.
// Covering test: test/office-table.test.ts.
import { officeFinder } from '../../../../core/org';
import type { JoinedInfo } from '../../../../core/model/joined';
import type { StrengthView } from '../../../../shared/strengthView';
import type { OfficeValues } from '../../../widgets/office-table';
import { countOf, unnamedOf, type CadreDay } from './cadreStrength';
import type { StrengthWho } from './useCadreStrength';

const CATS = ['present', 'kol', 'away'] as const;

/** The numbers of the whole total, in the order of the columns: what the counters show. */
export function officeTotal(v: StrengthView, day: CadreDay | null, who: StrengthWho): number[] {
  const out = who === 'cadre' ? [0, 0, 0, 0] : [v.total, v.present, v.kol, v.absent];
  if (!day) return out;
  const n = day.named ? countOf(day.members, unnamedOf(day)) : null;
  const cadre = n ? [n.total, n.present, n.kol, n.away] : [day.fixedTotal, day.fixedTotal, 0, 0];
  return out.map((x, i) => x + cadre[i]);
}

/**
 * Office id → the same numbers for that office alone. Every office of the joined state is in it, also with no people.
 * @param day the cadre of the day, or null when the page shows only soldiers
 */
export function officeValues(
  joined: JoinedInfo,
  v: StrengthView,
  day: CadreDay | null,
  who: StrengthWho,
): OfficeValues<number> {
  const out: OfficeValues<number> = new Map(joined.parts.map((p) => [p.id, [0, 0, 0, 0]]));
  const find = officeFinder(joined);
  const add = (id: string, col: number, n = 1) => {
    const row = out.get(id);
    if (!row) return;
    row[0] += n;
    row[col] += n;
  };
  const soldiers: [string, number][] =
    who === 'cadre'
      ? []
      : CATS.flatMap((cat, i) =>
          v.cats[cat].groups.flatMap((g) => g.rows.map((r): [string, number] => [find.ofPid(r.p.id), i + 1])),
        );
  const cadre: [string, number][] = day?.named
    ? day.members.map((m) => [find.ofCid(m.c.id), m.kind === 'away' ? 3 : m.kind === 'kol' ? 2 : 1])
    : [];
  soldiers.concat(cadre).map(([id, col]) => add(id, col));
  // cadre with no name (an office that only typed numbers) are present
  if (day)
    joined.parts.map((p) =>
      add(
        p.id,
        1,
        Object.values(p.cadreFixed).reduce((a, n) => a + n, 0),
      ),
    );
  return out;
}

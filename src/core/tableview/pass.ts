// Who passes the `who` of a table.
//
// Purpose: `passOf` = the soldiers who pass on a day; `inBounds` = a number against a `min` / `max`.
// Does NOT: find the columns of the conditions (filter.ts does, before this is made).
// Owner layer: core/tableview (pure). Apart from filter.ts so that ctx.ts does not import the catalogue.
// Why: facts and period numbers are judged once for each soldier, sets on the day of the number.
// Covering test: test/tableview-filter-who.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { Test, Tests } from './colDef';
import type { Ctx, Passing } from './ctx';
import { placeOf } from './groups';
import type { CellV } from './types';

/** A fact or a period number of one soldier. */
function holds(c: Ctx, t: Test, p: Person): boolean {
  const { col, cond } = t;
  if (cond.op === 'is' || cond.op === 'not') {
    const at = c.once('place:' + col.group, () => placeOf(c.s, col.group!))(p);
    return cond.v.includes(at.id) === (cond.op === 'is');
  }
  const v = col.per!(c, p);
  if (cond.op === 'min' || cond.op === 'max') return inBounds(v, cond.op, cond.v);
  return (col.yes === undefined ? v !== null : v === col.yes) === (cond.op === 'yes');
}

/** No value passes neither `min` nor `max`. ISO days compare as text. */
export const inBounds = (v: CellV, op: 'min' | 'max', limit: number | ISODate): boolean =>
  v !== null && typeof v === typeof limit && (op === 'min' ? v >= limit : v <= limit);

/** A set column on the day `d`; a day with no value passes neither «yes» nor «no». */
function holdsOn(c: Ctx, t: Test, pid: number, d: ISODate): boolean {
  const day = c.day(d);
  const set = day.once('f:' + t.col.id, () => {
    const v = t.col.day!(day);
    return 'set' in v ? v.set : null;
  });
  return !!set && set.has(pid) === (t.cond.op === 'yes');
}

/** The `who` of a table for a question (`Ctx`); null when there is none. */
export const passOf = (who: Tests): ((c: Ctx) => Passing) | null => (who.length ? (c) => new Pass(c, who) : null);

/** Who passes `who`. The facts and period numbers of each soldier are judged once, when this is made. */
class Pass implements Passing {
  /** The soldiers who pass on every day. */
  private readonly always = new Set<number>();
  /** The soldiers who need a set of the day: the set tests of the groups that are still open for them. */
  private readonly open: [number, Test[][]][] = [];
  private readonly days = new Map<ISODate, Set<number>>();

  constructor(
    private readonly c: Ctx,
    who: Tests,
  ) {
    const split = who.map((g) => ({
      fixed: g.filter((t) => t.col.val !== 'set'),
      daily: g.filter((t) => t.col.val === 'set'),
    }));
    for (const p of c.s.people) {
      const live = split.filter((g) => g.fixed.every((t) => holds(c, t, p)));
      if (live.some((g) => !g.daily.length)) this.always.add(p.id);
      else if (live.length) this.open.push([p.id, live.map((g) => g.daily)]);
    }
  }
  /** The soldiers who pass on the day `d`. */
  on(d: ISODate): Set<number> {
    if (!this.open.length) return this.always;
    let out = this.days.get(d);
    if (!out) {
      const more = this.open.filter(([id, groups]) => groups.some((g) => g.every((t) => holdsOn(this.c, t, id, d))));
      out = new Set([...this.always, ...more.map(([id]) => id)]);
      this.days.set(d, out);
    }
    return out;
  }
  ok(pid: number, d: ISODate): boolean {
    return this.on(d).has(pid);
  }
}

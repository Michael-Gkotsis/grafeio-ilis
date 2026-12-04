// The service blocks of the «Θέσεις» tab: a foldable section per block with its seats.
// Purpose: `guardBlocks`, a plain function called as `{guardBlocks(G)}`; each block shows its name, armed or not, the
//   numbers × people, «Μέρα N από X» of «Ίδια άτομα» (main #435), the empty count, and (open) its `PostRow`s.
// Does NOT: place anybody (`G.assign`, `G.next`, `G.blocked`) or hold the fold state (model/useGuardState.ts).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); same markup, keys and props.
// Covering test: test/screens-main.test.ts, test/status-fix.test.ts.
import { blockOn, blockShape, groupKey, type BlockDef, type Person, type Post } from '../../../../shared/domain';
import {
  capBlock,
  emptyStat,
  fairKey,
  guardUnavailable,
  lastResort,
  pickPeople,
  ruleBlock,
  secondDuty,
  statusWarn,
} from '../../../../shared/rules';
import { live } from '../../../../shared/ranks';
import { dmy, type ISODate } from '../../../../shared/dates';
import { stayPos } from '../../../../core/duty/stay';
import { strictOnly } from '../../../../core/duty/strictUnarmed';
import { cx } from '../../../shared/lib/cx';
import { Caps, Icon } from '../../../shared/ui';
import { blockNames } from '../model/guardView';
import type { Guard } from '../model/useGuard';
import { FixedLine } from './FixedLine';
import { PostRow } from './PostRow';
import { StayNextBox } from './StayNextBox';
import { changeTxt, stayHint } from '../model/stayView';

// The picker hint of a seat on the 1st day of a «Ίδια άτομα» period: the ΕΠΟΠ hint and ⚠ «μόνο N από X μέρες».
const STRICT_TIP =
  'Αυστηρά άοπλη: μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση';
const withStayHint = (G: Guard, x: Post, p: Person) =>
  [G.epopHint(p), stayHint(G.state, x, G.date, p.id)].filter(Boolean).join(' · ');

// The seats of one block.
function seats(G: Guard, ps: Post[]) {
  const { state, nav, g, pm, date, st, why, locked, assign, next, blocked, epopHint, sw, today, unlocked } = G;
  return (
    <ul className="posts">
      {ps.map((x: Post) => {
        const pid = g[x.k];
        const d = pid ? st.get(pid) || emptyStat() : null;
        const first = ps.find((y: Post) => groupKey(y) === groupKey(x));
        return (
          <PostRow
            key={x.k}
            onOpen={nav.openPerson}
            x={x}
            same={first && first !== x ? first.short : ''}
            pid={pid}
            pm={pm}
            date={date}
            lists={state.settings.lists}
            statuses={live(state)}
            duty={d ? (d.byKind[fairKey(state, x)] || 0) + ' / ' + d.total : ''}
            ruleWarn={
              pid
                ? capBlock(state, date, pid, x) ||
                  ruleBlock(state, date, pid, undefined, x.k) ||
                  lastResort(state.statuses, date, pid, x, state.settings.lists) ||
                  strictOnly(state, date, pid, x) ||
                  statusWarn(state, date, pid) ||
                  secondDuty(state, date, pid, x.k)
                : null
            }
            why={pid ? why[x.k] || '' : ''}
            locked={locked}
            onAssign={assign}
            onNext={next}
            onSwapDay={(k: string) => sw.open({ pid: g[k], date, k }, undefined, date < today && !!unlocked[date])}
            onBlocked={blocked}
            unavailable={(p: Person) => guardUnavailable(state, date, p.id, x.k)}
            hint={x.stay && stayPos(x.stay, date)?.n === 1 ? (p: Person) => withStayHint(G, x, p) : epopHint}
            pickFrom={pickPeople(state)}
          />
        );
      })}
    </ul>
  );
}

/** «· Μέρα 3 από 7» of a service with «Ίδια άτομα για Χ μέρες» (main #435), on a day inside a period. */
function stayMeta(b: BlockDef, date: ISODate) {
  const ps = b.stay ? stayPos(b.stay, date) : null;
  if (!b.stay || !ps) return null;
  return (
    <span className="gblock__meta" data-tip={'Ίδια άτομα για ' + b.stay.days + ' μέρες, από ' + dmy(b.stay.from)}>
      · Μέρα {ps.n} από {b.stay.days}
      {changeTxt(b, date)}
    </span>
  );
}

function section(G: Guard, b: BlockDef) {
  const { posts, g, fold, flip, pm, setFixedOpen } = G;
  const ps = posts.filter((x) => x.block === b.id);
  const emp = ps.filter((x) => !g[x.k]).length;
  const open = fold[b.id] ?? emp > 0;
  const names = blockNames(ps, g, pm);
  const strict = b.only === 'unarmed' && !b.armed && b.who !== 'cadre';
  return (
    <section key={b.id} className={cx('gblock', !open && 'is-closed')}>
      <h2 className="gblock__hd">
        <button type="button" aria-expanded={open} onClick={() => flip(b.id, open)}>
          {Icon.chev}
          <span>
            <Caps text={b.name} />
          </span>
          <span
            className="gblock__meta"
            data-tip={
              b.armed
                ? 'Ένοπλη: δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ (Κ-01)'
                : strict
                  ? STRICT_TIP
                  : 'Άοπλη: μπαίνουν και όσοι έχουν ΕΑ, ΕΟ'
            }
          >
            · {b.armed ? 'Ένοπλη' : strict ? 'Αυστηρά άοπλη' : 'Άοπλη'}
          </span>
          {blockShape(b).per > 1 && (
            <span className="gblock__meta" data-tip="Κάθε νούμερο έχει περισσότερα από ένα άτομα, με τις ίδιες ώρες">
              · {blockShape(b).nums} {blockShape(b).nums === 1 ? 'νούμερο' : 'νούμερα'} × {blockShape(b).per}
            </span>
          )}
          {stayMeta(b, G.date)}
          <span className={cx('gblock__meta', emp && 'is-bad')}>
            · {emp ? emp + ' ' + (emp === 1 ? 'κενή' : 'κενές') : 'πλήρης'}
          </span>
        </button>
        {!open && names && <span className="gblock__sum">{names}</span>}
      </h2>
      {open && (
        <>
          {seats(G, ps)}
          {b.who !== 'cadre' && <FixedLine posts={ps} ly={b.id === 'ly'} onEdit={() => setFixedOpen(b.id)} />}
          {b.stay && !G.locked && stayPos(b.stay, G.date) && <StayNextBox b={b} date={G.date} />}
        </>
      )}
    </section>
  );
}

/** The sections of the visible blocks that are in force on the day (main #437: a version from/to shows only in its days). */
export function guardBlocks(G: Guard) {
  return G.blocks.filter((b) => !b.hidden && blockOn(b, G.date)).map((b) => section(G, b));
}

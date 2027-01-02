// The service blocks of the «Θέσεις» tab: a foldable section per block with its seats.
// Purpose: `guardBlocks`, a plain function called as `{guardBlocks(G)}`; each block shows its name, armed or not, the
//   numbers × people, «Μέρα N από X» of «Ίδια άτομα» (main #435), the empty count, and (open) its `PostRow`s.
// Does NOT: place anybody (`G.assign`, `G.next`, `G.blocked`) or hold the fold state (model/useGuardState.ts).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); same markup, keys and props.
// Covering test: test/screens-main.test.ts, test/status-fix.test.ts.
import { needWarn, withNeed } from '../../../../core/duty/needRule';
import { blockOn, blockShape, groupKey, type BlockDef, type Post } from '../../../../shared/domain';
import { capBlock, emptyStat, fairKey, lastResort, ruleBlock, secondDuty, statusWarn } from '../../../../shared/rules';
import { live } from '../../../../shared/ranks';
import { dmy, type ISODate } from '../../../../shared/dates';
import { officeLabelOf } from '../../../../core/org';
import { stayPos } from '../../../../core/duty/stay';
import { strictOnly } from '../../../../core/duty/strictUnarmed';
import { looseLets } from '../../../../core/duty/unarmed';
import { noWeaponWarn } from '../../../../core/duty/weaponWarn';
import { cx } from '../../../shared/lib/cx';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Caps, Icon } from '../../../shared/ui';
import { blockNames } from '../model/guardView';
import { seatMeta } from '../model/seatMeta';
import { dutyIndexOf } from '../../../../core/duty/dutyIndex';
import type { Guard } from '../model/useGuard';
import { FixedLine } from './FixedLine';
import { PostRow } from './PostRow';
import { StayNextBox } from './StayNextBox';
import { changeTxt } from '../model/stayView';
import { breakClosed } from '../model/breaksView';

const STRICT_TIP =
  'Αυστηρά άοπλη: μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση';

// The seats of one block.
function seats(G: Guard, ps: Post[]) {
  const { state, nav, g, pm, date, st, why, locked, setPickK } = G;
  const idx = dutyIndexOf(state);
  const { pools } = G;
  const { weapons } = dutyShows(state.settings);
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
            // PD.1: the row reads only the leave / status bar from `statuses`; a «Χαλαρά» armed seat lets the unarmed man in
            statuses={pid && looseLets(state, date, pid, x) ? [] : live(state)}
            duty={d ? (d.byKind[fairKey(state, x)] || 0) + ' / ' + d.total : ''}
            ruleWarn={
              pid
                ? withNeed(
                    needWarn(state, date, pid, x),
                    (looseLets(state, date, pid, x) ? null : capBlock(state, date, pid, x)) ||
                      ruleBlock(state, date, pid, undefined, x.k) ||
                      lastResort(state.statuses, date, pid, x, state.settings.lists) ||
                      strictOnly(state, date, pid, x) ||
                      statusWarn(state, date, pid) ||
                      secondDuty(state, date, pid, x.k) ||
                      (weapons ? noWeaponWarn(state, pid, x) : null),
                  )
                : null
            }
            why={pid ? (why ? why[x.k] || '' : '…') : ''}
            office={pid ? officeLabelOf(pools, pid) : undefined}
            meta={pid && pm.get(pid) ? seatMeta(state, date, pm.get(pid)!, idx) : ''}
            locked={locked}
            onPick={setPickK}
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
  const brk = G.locked ? 0 : G.dayBreaks.filter((r) => ps.some((x) => x.k === r.key)).length; // full, but against a rule
  const open = fold[b.id] ?? emp > 0;
  const names = blockNames(ps, g, pm, G.twins);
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
          <span className={cx('gblock__meta', emp ? 'is-bad' : brk && 'is-warn')}>
            · {emp ? emp + ' ' + (emp === 1 ? 'κενή' : 'κενές') : brk ? breakClosed(brk) : 'πλήρης'}
          </span>
        </button>
        {!open && names && <span className="gblock__sum">{names}</span>}
      </h2>
      {open && (
        <>
          {seats(G, ps)}
          {b.who !== 'cadre' && <FixedLine posts={ps} ly={b.kind === 'ly'} onEdit={() => setFixedOpen(b.id)} />}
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

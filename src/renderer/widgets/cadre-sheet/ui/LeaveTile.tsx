// One tile of the «Άδειες και απαλλαγές» tab: a leave kind with the days left.
// Purpose: `LeaveTile` shows how many days are left (big), «N από M», a bar, and where the days come from.
// Does NOT: compute the balance (core/cadre/balance.ts does) or change it.
// Owner layer: renderer/widgets/cadre-sheet. Why: ported from main (screens/cadreLeave.ts, Michael 17/11).
// Covering test: test/cadre-leave-screens.test.ts.
import { daysTxt, type QuotaBal } from '../../../../shared/cadreBalance';

/** Props of `LeaveTile`. */
export interface LeaveTileProps {
  bal: QuotaBal;
  /** «31/01»: up to when the days of last year hold. */
  carryUntil?: string;
}

/** A tile is red when the balance is below 0 and dashed for a kind that only some members have. */
export function LeaveTile({ bal: b, carryUntil }: LeaveTileProps) {
  const frac = b.entitled > 0 ? Math.max(0, Math.min(1, b.left / b.entitled)) : 0;
  const parts = [
    b.base ? daysTxt(b.base) + ' τη χρονιά' : '',
    b.extra ? '+ ' + daysTxt(b.extra) + ' έξτρα' : '',
    b.carry ? '+ ' + daysTxt(b.carry) + ' από πέρσι' + (carryUntil ? ' ως ' + carryUntil : '') : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      className={'lv-tile' + (b.left < 0 ? ' is-bad' : '') + (!b.quota.all ? ' is-own' : '')}
      data-lv-quota={b.quota.id}
    >
      <div className="lv-tile__name">
        {b.quota.name}
        {!b.quota.all ? ' (έξτρα)' : ''}
      </div>
      <div className="lv-tile__big">
        <b>{daysTxt(b.left)}</b> <span>μένουν</span>
      </div>
      <div className="lv-bar" role="img" aria-label={daysTxt(b.left) + ' από ' + daysTxt(b.entitled)}>
        <i style={{ width: Math.round(frac * 100) + '%' }} />
      </div>
      <div className="lv-tile__sub">
        {daysTxt(b.left)} από {daysTxt(b.entitled)} · πήρε {daysTxt(b.used)}
        {parts && (
          <>
            <br />
            {parts}
          </>
        )}
        {!b.quota.all && (
          <>
            <br />
            μόνο σε όποιον τη δώσεις
          </>
        )}
      </div>
    </div>
  );
}

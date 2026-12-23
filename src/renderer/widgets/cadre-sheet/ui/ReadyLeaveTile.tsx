// One tile of a ready leave with days a year, next to the tiles of the quotas.
// Purpose: `ReadyLeaveTile` shows the days left, a bar, what was taken and the limit of the kind.
// Does NOT: compute the numbers (core/cadre/leaveTiles.ts).
// Owner layer: renderer/widgets/cadre-sheet.
// @decision Michael 23/12 (ΦΕΚ proposal 15).
// Covering test: test/cadre-leave-rules-ui.test.ts.
import type { ReadyLeaveTileData } from '../../../../core/cadre/leaveTiles';
import { daysTxt } from '../../../../shared/cadreBalance';

export function ReadyLeaveTile({ tile: t }: { tile: ReadyLeaveTileData }) {
  const frac = t.total > 0 ? Math.max(0, Math.min(1, t.left / t.total)) : 0;
  return (
    <div className={'lv-tile' + (t.left < 0 ? ' is-bad' : '')} data-lv-ready={t.id}>
      <div className="lv-tile__name">{t.name}</div>
      <div className="lv-tile__big">
        <b>{daysTxt(t.left)}</b> <span>μένουν</span>
      </div>
      <div className="lv-bar" role="img" aria-label={daysTxt(t.left) + ' από ' + daysTxt(t.total)}>
        <i style={{ width: Math.round(frac * 100) + '%' }} />
      </div>
      <div className="lv-tile__sub">
        {daysTxt(t.left)} από {daysTxt(t.total)} · πήρε {daysTxt(t.used)}
        <br />
        {t.perTwo ? 'ως ' + daysTxt(t.perTwo) + ' ανά δίμηνο' : daysTxt(t.total) + ' τη χρονιά'}
      </div>
    </div>
  );
}

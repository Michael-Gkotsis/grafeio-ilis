// One group of the «Δύναμη» list: a heading with the count and one line per person.
// Purpose: `SvRows`, a plain function called by the screen's cards.
// Does NOT: filter or sort (model/view.ts and `strengthView` did that) or open the person (the `onOpen` prop does).
// Owner layer: renderer/pages/strength. Why: moved from screens/other.ts (Phase 6); U12 gave it the `strength__*`
//   classes.
// Covering test: test/screens-main.test.ts.
import { OfficeTag, RkName } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Badge } from '../../../shared/ui';
import { useOfficeRooms } from '../model/useOfficeRooms';
import { MoreNames, useFirstNames } from './MoreNames';
import { roomTxt, type Settings } from '../../../../shared/domain';
import type { SvGroup } from '../../../../shared/strengthView';

/** The rows of one `SvGroup` (a reason, e.g. one kind of leave); `onOpen` gets the person id. */
export function SvRows({ g, onOpen, settings }: { g: SvGroup; onOpen: (id: number) => void; settings?: Settings }) {
  const roomsOf = useOfficeRooms(settings);
  const { rows, more, showMore } = useFirstNames(g.rows);
  return (
    <div className="strength__sub">
      <div className="strength__subhead" data-tip={g.tip}>
        <b>{g.label}</b>
        <span className="num">{g.rows.length}</span>
      </div>
      <ul className="strength__rows">
        {rows.map((r) => (
          <li key={r.p.id} className="strength__row">
            <button type="button" className="linkish strength__name" onClick={() => onOpen(r.p.id)}>
              <RkName p={r.p} />
            </button>
            <span className="strength__room">{roomTxt(r.p, roomsOf(r.p.id))}</span>
            <span className="strength__what">
              {r.what && (
                <Badge tone={r.tone} data-tip={r.what}>
                  {r.what}
                </Badge>
              )}
            </span>
            <span className="strength__range">
              <OfficeTag sub={r.p.sub} />
              {r.range}
            </span>
            <span className={cx('strength__ret', r.retBad && 'is-bad')}>
              {r.tag ? (
                <Badge tone="outline" data-tip="Στήλη της ΗΚΑΙ όπου μετρά">
                  ΗΚΑΙ: {r.tag}
                </Badge>
              ) : (
                r.ret
              )}
            </span>
          </li>
        ))}
      </ul>
      <MoreNames n={more} onMore={showMore} />
    </div>
  );
}

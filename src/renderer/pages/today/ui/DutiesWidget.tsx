// The widget «Υπηρεσίες σήμερα»: one line for each seat and cadre duty of today.
//
// Purpose: `DutiesWidget`, sizes `m` (one column) and `l` (two columns when there is room). The small size is a number
//   (ui/SmallWidget.tsx).
// Does NOT: list or order anything itself (model/dutiesToday.ts). A component, so it is computed only on a page that has it.
// Owner layer: renderer/pages/today. Covering test: test/today-new-widgets.test.ts.
import { useMemo } from 'react';
import type { WidgetSize } from '../../../../core/model/todayPage';
import { RkName } from '../../../entities/person';
import { isShown } from '../../../shared/lib/shown';
import { dutySeatsOpen } from '../../../shared/lib/todayWidgets';
import { usePool, type Nav } from '../../../shared/model';
import { Button, Card } from '../../../shared/ui';
import { dutiesToday, type TodayDutyRow } from '../model/dutiesToday';
import type { useToday } from '../model/useToday';
import { tileActs } from './TodayTiles';

// Why: a card never grows past about two thirds of a screen; «Υπηρεσίες» has the whole list.
const LIMIT: Record<string, number> = { m: 12, l: 24 };

function who(r: TodayDutyRow, nav: Nav) {
  if (r.empty) return <span className="twd__empty">κενή</span>;
  if (r.cadre)
    return (
      <button type="button" className="linkish twd__who" onClick={() => nav.openCadre(r.cadre!.id)}>
        {r.cadre.name}
      </button>
    );
  const p = r.person;
  const name = p ? <RkName p={p} fn={() => r.name!} /> : r.name;
  if (!p || !r.card)
    return (
      <span className="twd__who" data-tip={r.office}>
        {name}
      </span>
    );
  return (
    <button
      type="button"
      className="linkish twd__who"
      onClick={() => (p.cid ? nav.openCadre(p.cid) : nav.openPerson(p.id))}
    >
      {name}
    </button>
  );
}

function more(hidden: TodayDutyRow[], page: string) {
  const empty = hidden.filter((r) => r.empty).length;
  return (
    <p className="note twd__more">
      Και άλλες {hidden.length} στις {page}
      {empty > 0 && ' (' + empty + (empty === 1 ? ' κενή)' : ' κενές)')}.
    </p>
  );
}

export function DutiesWidget({ t, size }: { t: ReturnType<typeof useToday>; size: WidgetSize }) {
  const { state, today, nav, keeps } = t;
  const { pools } = usePool();
  const st = state.settings;
  const { rows } = useMemo(
    () => dutiesToday(state, today, keeps, pools),
    [state, today, keeps.guard, keeps.cadre, pools],
  );
  const soldiers = dutySeatsOpen(st);
  const pageName = soldiers ? 'Υπηρεσίες' : 'Υπηρεσίες στελεχών';
  const limit = LIMIT[size] ?? LIMIT.m;
  return (
    <Card
      flush={true}
      title="Υπηρεσίες σήμερα"
      actions={
        isShown(st, soldiers ? 'guard' : 'cadre') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={soldiers ? () => nav.go('guard', { guardDate: today }) : tileActs(t).cduty}
          >
            {pageName}
          </Button>
        )
      }
    >
      {rows.length ? (
        <div className={'twd twd--' + size}>
          <ul className="twd__rows">
            {rows.slice(0, limit).map((r) => (
              <li key={r.key} className={r.code ? 'twd__row' : 'twd__row twd__row--above'}>
                <b className="twd__code">{r.code}</b>
                {who(r, nav)}
                <span className="twd__note">{r.note}</span>
              </li>
            ))}
          </ul>
          {rows.length > limit && more(rows.slice(limit), pageName)}
        </div>
      ) : (
        <div className="empty">Δεν υπάρχουν υπηρεσίες σήμερα.</div>
      )}
    </Card>
  );
}

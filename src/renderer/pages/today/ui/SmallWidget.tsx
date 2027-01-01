// The small size of a widget of «Σήμερα»: a number and a title.
//
// Purpose: `SmallWidget` (a button when there is a page to open, else a plain box; 0 shows as 0) and `smallOf` (the number
//   and the page of each widget that has this size).
// Does NOT: list anyone; the card of the same widget does.
// Owner layer: renderer/pages/today. Covering test: test/today-layout-screen.test.ts.
import { backsCount } from '../../../widgets/returns-list';
import { strengthAt } from '../../../../shared/rules';
import { statusShown } from '../../../shared/lib/openSide';
import { isShown } from '../../../shared/lib/shown';
import { fnShown } from '../../../shared/lib/functions';
import { dutySeatsOpen } from '../../../shared/lib/todayWidgets';
import { dutiesToday } from '../model/dutiesToday';
import { notesToday } from '../model/notesToday';
import type { useToday } from '../model/useToday';
import { cadreStrength } from './CadreCards';
import { endsIn7 } from './TodayCards';
import { tileActs } from './TodayTiles';

type Today = ReturnType<typeof useToday>;

/** What a small widget says and where a press goes (missing = the page is hidden or the card has no button). */
export interface Small {
  n: number;
  /** Instead of the name of the widget, when the number is about something narrower. */
  title?: string;
  go?: () => void;
}

const when = (open: boolean, go: () => void): (() => void) | undefined => (open ? go : undefined);

function awaySmall({ state, today, nav, away, c, cadre }: Today): Small {
  const open = isShown(state.settings, 'strength');
  if (cadre) return { n: cadre.away.length, go: when(open, cadreStrength(today, nav, 'away')) };
  const go = () => nav.go('strength', { strengthDate: today, svCat: 'away' });
  return { n: away.length + c.awaySvc.length, go: when(open, go) };
}

function kolSmall({ state, today, nav, kol, cadre }: Today): Small {
  const open = isShown(state.settings, 'strength');
  if (cadre) return { n: cadre.kol.length, go: when(open, cadreStrength(today, nav, 'kol')) };
  const go = () => nav.go('strength', { strengthDate: today, svCat: kol.minus.length ? 'kol' : 'present' });
  return { n: kol.man.length, go: when(open, go) };
}

function backsSmall({ state, today, nav, now, cadre }: Today): Small {
  if (cadre) return { n: cadre.backs.reduce((n, b) => n + b.rows.length, 0) };
  const at = strengthAt(state.rules, today, today, now);
  return {
    n: backsCount(state, today, at, (s) => statusShown(state.settings, s)),
    go: when(isShown(state.settings, 'outs'), () => nav.go('outs', { outDate: today })),
  };
}

function endsSmall(t: Today): Small {
  const { state, nav, scan, cadre } = t;
  const n = endsIn7(t);
  if (isShown(state.settings, 'ends')) return { n, go: () => nav.go('ends') };
  const med = () => nav.go('records', { recTab: scan.expired.length ? 'expired' : 'med' });
  return { n, go: when(!cadre && fnShown(state.settings, 'records.med', 'p'), med) };
}

function dutiesSmall(t: Today): Small {
  const { state, today, nav, keeps } = t;
  const st = state.settings;
  const go = dutySeatsOpen(st)
    ? when(isShown(st, 'guard'), () => nav.go('guard', { guardDate: today }))
    : when(isShown(st, 'cadre'), tileActs(t).cduty);
  return { n: dutiesToday(state, today, keeps).empty, title: 'Κενές σήμερα', go };
}

function notesSmall({ state, today, nav }: Today): Small {
  return { n: notesToday(state, today).length, go: when(isShown(state.settings, 'notes'), () => nav.go('notes')) };
}

/** The number and the page of the widgets that have the small size. */
export const smallOf: Record<string, (t: Today) => Small> = {
  away: awaySmall,
  kol: kolSmall,
  backs: backsSmall,
  ends: endsSmall,
  duties: dutiesSmall,
  notes: notesSmall,
};

/** The box. */
export function SmallWidget({ title, small }: { title: string; small: Small }) {
  const body = (
    <>
      <span className="tw__n">{small.n}</span>
      <span className="tw__l">{title}</span>
    </>
  );
  return small.go ? (
    <button type="button" className="tw__small" onClick={small.go}>
      {body}
    </button>
  ) : (
    <div className="tw__small tw__small--static">{body}</div>
  );
}

// The side panel «Λίστα» of the ⚠ bar: all the warnings of the month, grouped by soldier (main #561, Michael 4/12).
// Purpose: `CalWarnList`: a `Sheet` with a title (the month and the count) and, for each soldier, his lines as a
//   `WarnList`; a click on a line scrolls the grid to that cell and flashes it.
// Does NOT: compute the lines (model/calDutyView.ts `warnGroups`) or scroll (model/useCalWarnJump.ts).
// Owner layer: renderer/pages/people. Why: screen only, never in an Excel or Word.
// Covering test: test/monthcal-assign.test.ts.
import { monthLabel } from '../../../../core/cadre/plan';
import { fullName } from '../../../../core/model/person';
import { WarnList } from '../../../entities/fill-warn';
import { RkName } from '../../../entities/person';
import { Badge, Sheet } from '../../../shared/ui';
import type { CalWarnState } from '../model/useCalWarns';

/** The panel; `ym` = the shown month 'YYYY-MM'. Mounted only while open. */
export function CalWarnList({ W, ym }: { W: CalWarnState; ym: string }) {
  return (
    <Sheet
      title={
        <h2 className="cal-wlist__title">
          ⚠ Προειδοποιήσεις {monthLabel(ym)} <Badge tone="warn">{W.list.n}</Badge>
        </h2>
      }
      onClose={() => W.setListOpen(false)}
    >
      {W.groups.map((g) => (
        <section key={g.p.id}>
          <h3 className="cal-wlist__who">
            <RkName p={g.p} fn={fullName} />
          </h3>
          <WarnList className="wl--box" items={g.items} onPick={(_, k) => W.pick(g.p.id, g.items[k].i)} />
        </section>
      ))}
      {!W.groups.length && <p className="note">Δεν υπάρχει προειδοποίηση.</p>}
    </Sheet>
  );
}

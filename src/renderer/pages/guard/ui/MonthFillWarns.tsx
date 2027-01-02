// The warning lists under the result of «Συμπλήρωσε τον μήνα…»: no other choice, wishes, no weapon number, empty seats.
// Purpose: `warnBlock`.
// Does NOT: split the lines (entities/fill-warn) or fill (model/useMonthFill.ts).
// Owner layer: renderer/pages/guard. Why: MonthFillDialog stays under the size limit.
// Covering test: test/pr24-no-duty-ui.test.ts, test/wishes-windows.test.ts.
import { WarnList, labelMap } from '../../../entities/fill-warn';
import { postsOf } from '../../../../shared/rules';
import type { MonthFill } from '../model/useMonthFill';

// «Χωρίς άλλη επιλογή» (forced) and «Γιατί έμειναν κενές» (empty seats): each heading with its count and the lines
// grouped by day (main #561; the split is main's full check of 4/12).
export function warnBlock(F: MonthFill, wl: string[], wi: string[], we: string[], ww: string[]) {
  const labels = labelMap(postsOf(F.state.settings));
  return (
    <>
      {wl.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>⚠ Χωρίς άλλη επιλογή {wl.length}</h3>
            <span>Μπήκαν γιατί κανείς άλλος δεν ήταν ελεύθερος</span>
          </div>
          <WarnList items={wl} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
        </>
      )}
      {wi.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>⚠ Επιθυμίες και «Όχι μαζί» {wi.length}</h3>
          </div>
          <WarnList items={wi} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
        </>
      )}
      {ww.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>⚠ Χωρίς αριθμό όπλου {ww.length}</h3>
            <span>Μπήκαν σε ένοπλη υπηρεσία χωρίς αριθμό όπλου· δεν άλλαξε τίποτα</span>
          </div>
          <WarnList items={ww} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
        </>
      )}
      {we.length > 0 && (
        <>
          <div className="month-fill__wh">
            <h3>Γιατί έμειναν κενές {we.length}</h3>
            <span>Μόνο αυτοί μπορούσαν να μπουν και ήταν ήδη σε άλλη θέση</span>
          </div>
          <WarnList items={we} labelToCode={labels} groupByDay={true} since={F.done[0]?.date} />
        </>
      )}
    </>
  );
}

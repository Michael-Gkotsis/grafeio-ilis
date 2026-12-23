// The «Προσοχή» warning of the declaration, written out.
// Purpose: `declareWarning` turns the overlaps and the days without out that the plan found into the amber message.
// Does NOT: plan anything or decide whether to warn (`declareActions.next` does); a plain function, not a component.
// Owner layer: renderer/features/declare-status. Why: the model keeps the warning as data, so it has no markup.
// Covering test: test/status-fix.test.ts.
import type { ReactNode } from 'react';
import { addDays, dayNameIn, daysBetween, dm, dow, type ISODate } from '../../../../shared/dates';
import type { Person, Status } from '../../../../shared/domain';
import { statusLbl, type UserLists } from '../../../../shared/ranks';
import { RkName } from '../../../entities/person';
import type { DeclareError } from '../model/types';
import { warnsSomething } from '../model/warns';

/** The days of the declaration, as the warning needs them: the outs inside them are listed, and `asks` = a question follows. */
export interface WarnDays {
  from: ISODate;
  to: ISODate;
  asks: boolean;
}

/** «Παρ 27/01, Σαβ 28/01»: every day of the outs of one person inside the days of the declaration (P-237). */
function outDays(outs: Status[], days: WarnDays): string {
  const all = outs.flatMap((x) => {
    const from = x.from > days.from ? x.from : days.from;
    const to = x.to < days.to ? x.to : days.to;
    return Array.from({ length: Math.max(0, daysBetween(from, to)) }, (_, i) => addDays(from, i));
  });
  return [...new Set(all)].sort().map((d) => dow(d) + ' ' + dm(d)).join(', ');
}

/** What the amber box says about a status that is already there: «Νοσοκομείο από 27/01 χωρίς λήξη» for one with no end (P-202). */
const whenOf = (x: Status) => (x.open ? 'από ' + dm(x.from) + ' χωρίς λήξη' : dm(x.from) + '–' + dm(x.to));

/**
 * Overlapping statuses first, then the days the person does not go out, and the line that tells how to go on.
 * @param pm - people by id
 * @param lists - the user's lists (names of kinds)
 * @param today - ISODate, local app time
 * @param outsOpen - false leaves the exits out (the command still does what it does)
 */
export function declareWarning(
  w: Exclude<DeclareError, string>,
  pm: Map<number, Person>,
  lists: UserLists | undefined,
  today: string,
  days: WarnDays,
  outsOpen = true,
): ReactNode {
  if (!warnsSomething(w, outsOpen)) return null;
  const outs = outsOpen ? w.outs : [];
  const blocked = outsOpen ? w.blocked : [];
  const warn = [
    ...w.overlaps.map((o, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the warning rows have no id; position = identity, as before
      <span key={'o' + i}>
        <br />
        <b>
          <RkName p={pm.get(o.pid)!} />
        </b>{' '}
        έχει ήδη {statusLbl(o.status, lists)} {whenOf(o.status)}
      </span>
    )),
    ...[...new Set(outs.map((x) => x.pid))].map((pid) => (
      <span key={'x' + pid}>
        <br />
        <b>
          <RkName p={pm.get(pid)!} />
        </b>{' '}
        έχει έξοδο: {outDays(outs.filter((x) => x.pid === pid), days)}
      </span>
    )),
    ...blocked.map((b) => (
      <span key={'b' + b.pid}>
        <br />
        <b>
          <RkName p={pm.get(b.pid)!} />
        </b>{' '}
        δεν βγαίνει έξοδο ({dayNameIn(b.date, today)}): {b.reason}
      </span>
    )),
  ];
  return (
    <>
      <b>Προσοχή:</b>
      {warn}
      <br />
      {days.asks
        ? 'Διάλεξε παρακάτω τι θα γίνει και πάτα ξανά «Συνέχεια», ή άλλαξε άτομα και ημερομηνίες.'
        : "Πάτα ξανά «Συνέχεια» για να το δηλώσεις παρ' όλα αυτά, ή άλλαξε άτομα και ημερομηνίες."}
    </>
  );
}

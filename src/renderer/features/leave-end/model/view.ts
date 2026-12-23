// What the «Λήξη άδειας» dialog says: its wording, description line and the effect of the chosen time.
// Purpose: plain functions that build the texts of `LeaveEndDialog`, so the component keeps only state and layout.
// Does NOT: touch React, the store or the clock (the caller passes the time rules in).
// Owner layer: renderer/features/leave-end. Why: the dialog function stays under the size limit with the same texts.
// Covering test: test/status-fix.test.ts, test/screens-dialogs-forms.test.ts.
import { dm } from '../../../../shared/dates';
import { ADIK_TYPES, TYPES, type Status, type TypeKey } from '../../../../shared/domain';
import { timeNames } from '../../../../shared/hours';
import { statusLbl } from '../../../../shared/ranks';
import type { UserLists } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { joinWords } from '../../../shared/lib/joinWords';

/** The words of the dialog for a leave («άδεια») or for a hospital / ΣΤΕΠ stay. */
export interface LeaveWording {
  title: string;
  cancel: string;
  go: string;
  intro: string;
}

/** Everything about the status type that the texts depend on. */
export interface LeaveKind {
  /** A leave (category `abs`); false for hospital and ΣΤΕΠ. */
  abs: boolean;
  /** `timeNames(type)`: «Μέρα/Ώρα …» words of the type. */
  tn: ReturnType<typeof timeNames>;
  /** The long type name, lower case. */
  what: string;
  W: LeaveWording;
}

/** The wording for a status: a leave comes back («Γύρισε»), a hospital or ΣΤΕΠ stay goes out («Βγήκε»). */
export function leaveKind(st: Status): LeaveKind {
  const abs = TYPES[st.type as TypeKey].cat === 'abs';
  const what = TYPES[st.type as TypeKey].long.toLowerCase();
  // P-144: an absence with no end comes back (it is not a leave: it stays in the medical list)
  const back = abs || ADIK_TYPES.includes(st.type);
  const W: LeaveWording = back
    ? {
        title: abs ? 'Διακοπή άδειας' : 'Επιστροφή',
        cancel: abs ? 'Ακύρωση άδειας' : 'Σβήσε',
        go: 'Γύρισε',
        intro: abs ? 'Γύρισε νωρίτερα (π.χ. ανακλήθηκε): η άδεια τελειώνει' : 'Γύρισε: η ' + what + ' τελειώνει',
      }
    : { title: 'Έξοδος νωρίτερα', cancel: 'Σβήσε', go: 'Βγήκε', intro: 'Βγήκε νωρίτερα: η ' + what + ' τελειώνει' };
  return { abs, tn: timeNames(st.type), what, W };
}

/** The small line under the title: person, status and the dates (with times when there are any). */
export const leaveDescription = (personName: string, st: Status, lists: UserLists | undefined): string =>
  personName +
  ' · ' +
  statusLbl(st, lists) +
  ' ' +
  dm(st.from) +
  (st.fromTime ? ' ' + st.fromTime : '') +
  ' – ' +
  (st.open ? 'χωρίς λήξη' : dm(st.to) + (st.toTime ? ' ' + st.toTime : ''));

/**
 * The first day offered: the end date when it has passed, else today, never before the start.
 * @param today - ISODate
 */
export const firstReturnDay = (st: Status, today: string): string => {
  const max = st.open ? undefined : st.to;
  return max && max < today ? max : today < st.from ? st.from : today;
};

/** The functions `returnEffect` may speak about; a closed one loses its words. */
export interface EffectOpen {
  hkai: boolean;
  outs: boolean;
  guard: boolean;
}

const ALL_OPEN: EffectOpen = { hkai: true, outs: true, guard: true };

/** «βγαίνει έξοδο και μπαίνει σε υπηρεσίες», by what is open. */
const backInTime = (open: EffectOpen): string => {
  const does = joinWords([open.outs && 'βγαίνει έξοδο', open.guard && 'μπαίνει σε υπηρεσίες'], 'και');
  return 'Εκείνη τη μέρα μετρά παρών' + (open.hkai ? ' και στην ' + HK() : '') + (does ? ', ' + does : '') + '.';
};

/** He is back after the ΗΚΑΙ time and before the out time. */
const backBeforeOut = (t: string, open: EffectOpen): string => {
  const does = joinWords(
    [open.outs && 'βγαίνει κανονικά έξοδο', open.guard && 'μπαίνει σε υπηρεσίες που ξεκινούν μετά τις ' + t],
    'και',
  );
  const later = ' μετρά παρών από την επόμενη μέρα.';
  if (!does) return open.hkai ? 'Στην ' + HK() + later : 'Εκείνη τη μέρα γυρίζει στις ' + t + '.';
  return 'Εκείνη τη μέρα ' + does + (open.hkai ? '· στην ' + HK() + later : '.');
};

/** He is back after the out time. */
const backAfterOut = (t: string, open: EffectOpen): string => {
  const duty = open.guard ? 'Εκείνη τη μέρα μπαίνει σε υπηρεσίες που ξεκινούν μετά τις ' + t : '';
  const rest = joinWords([open.outs && 'έξοδος', open.hkai && HK()], 'και');
  const later = ' κανονικά από την επόμενη μέρα.';
  if (duty) return duty + (rest ? '· ' + rest + later : '.');
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) + later : 'Εκείνη τη μέρα γυρίζει στις ' + t + '.';
};

/**
 * What the time means on the day he comes back (same rules as the leave's hours; ΣΤΕΠ counts as unavailable in the
 * ΗΚΑΙ until he goes out).
 * @param t - the normalised time ("HH:MM"), or an empty string for no time
 * @param hk - the ΗΚΑΙ time ("HH:MM")
 * @param out - the out time of that day ("HH:MM")
 * @param open - which functions are open; all of them by default
 * @decision Michael, 29/10: ΣΤΕΠ is unavailable in the ΗΚΑΙ until the out time.
 */
export function returnEffect(t: string, hk: string, out: string, open: EffectOpen = ALL_OPEN): string {
  if (!t) return 'Χωρίς ώρα η μέρα αυτή μετρά ολόκληρη· παρών από την επόμενη μέρα.';
  if (t <= hk) return backInTime(open);
  return t <= out ? backBeforeOut(t, open) : backAfterOut(t, open);
}

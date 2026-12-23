// The draft of the window «Βάλε στέλεχος» / «Άλλαξε» of one measure of one member (B13).
//
// Purpose: `MemberDraft`, `memberDraftOf` (from the member's row or an empty one), `memberProblem` (why «Αποθήκευση» is closed)
//   and `memberCmd` (the command parts to save).
// Does NOT: draw anything or save (ui/MemberMeasureDialog.tsx and useMeasures.ts do).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12): the checks are pure and have a test. A built-in measure has
//   no start day and writes the fields of «Στοιχεία υπηρεσιών»; an own one writes `from`, `to`, `why`.
// Covering test: test/pa4-measures-view.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { MeasureItem, MeasureMember } from '../../../../core/cadre/measureList';
import { okDay } from '../../../../core/cadre/measureRead';
import type { SetMemberMeasureCmd } from '../../../../core/commands/measureCmds';

/** The draft. Dates are '' while empty. */
export interface MemberDraft {
  cid: string;
  from: ISODate | '';
  to: ISODate | '';
  why: string;
  services: string[];
  days: number[];
  /** The partner (a measure with `pairNight`). */
  with?: string;
}

/** The draft of a row (a change) or of a new member (`m` missing; the start is today). */
export const memberDraftOf = (m: MeasureMember | undefined, today: ISODate): MemberDraft => ({
  cid: m?.cid ?? '',
  from: m ? m.from : today,
  to: m?.to ?? '',
  why: m?.why ?? '',
  services: m?.services ?? [],
  days: m?.days ?? [],
  ...(m?.with ? { with: m.with } : {}),
});

/** Which fields the window shows for a measure. */
export function memberFields(it: MeasureItem): {
  from: boolean;
  to: boolean;
  why: boolean;
  services: boolean;
  days: boolean;
  partner?: true;
} {
  return {
    from: !it.basic,
    to: it.id !== 'b:noDow',
    why: !it.basic || it.id === 'b:no24',
    services: it.id === 'b:only',
    days: it.id === 'b:noDow',
    ...(it.measure?.stops.pairNight ? { partner: true as const } : {}),
  };
}

/** Why the window cannot save yet; '' when it can. */
export function memberProblem(it: MeasureItem, d: MemberDraft): string {
  const f = memberFields(it);
  if (!d.cid) return 'Διάλεξε στέλεχος';
  if (f.partner && (!d.with || d.with === d.cid)) return 'Διάλεξε τον/τη σύζυγο';
  if (f.from && !okDay(d.from)) return 'Γράψε την πρώτη μέρα';
  if (d.to && !okDay(d.to)) return 'Λάθος ημερομηνία λήξης';
  if (f.from && d.to && d.to < d.from) return 'Η λήξη είναι πριν την έναρξη';
  if (it.measure?.length.t === 'until' && !d.to) return 'Γράψε μέχρι πότε ισχύει';
  if (it.measure?.ask && !d.why.trim()) return 'Γράψε την αιτία';
  if (f.services && !d.services.length) return 'Διάλεξε τουλάχιστον μία υπηρεσία';
  if (f.days && !d.days.length) return 'Διάλεξε τουλάχιστον μία μέρα';
  return '';
}

/** The parts of `setMemberMeasure` that the draft says (without `t` and `mid`). */
export function memberCmd(it: MeasureItem, d: MemberDraft): Omit<SetMemberMeasureCmd, 't' | 'mid'> {
  const f = memberFields(it);
  return {
    cid: d.cid,
    on: true,
    ...(f.from ? { from: d.from as ISODate } : {}),
    ...(f.to && d.to ? { to: d.to as ISODate } : {}),
    ...(f.why && d.why.trim() ? { why: d.why.trim() } : {}),
    ...(f.services ? { services: d.services } : {}),
    ...(f.days ? { days: d.days } : {}),
    ...(f.partner ? { with: d.with } : {}),
  };
}

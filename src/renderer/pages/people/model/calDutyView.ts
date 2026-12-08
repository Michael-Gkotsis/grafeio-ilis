// The view rules of «Υπηρεσία…» in the «Ημερολόγιο μήνα» (main #438, Michael 1/12): names, day texts, why the menu
// item is grey, why a dialog button is grey, and the list of the warnings bar.
// Purpose: `nameOf`, `spanDays`, `dayTxt`, `dutyWhy`, `seatNeed`, `daysNeed`, `warnList`.
// Does NOT: check a seat (core/cadre/calDuty.ts) or draw (ui/).
// Owner layer: renderer/pages/people. Why: the texts are main's, unchanged; kept out of the markup so a test reads them.
// Covering test: test/monthcal-assign.test.ts.
import { inStrength, warnKey, type CalWarns, type DayRow, type SeatChoice } from '../../../../core/cadre/calDuty';
import type { CalModel } from '../../../../core/cadre/monthCal';
import { pickPeople, seatMap } from '../../../../core/duty/indexes';
import { postsOn } from '../../../../core/duty/posts';
import { addDays, dm, dow, type ISODate } from '../../../../core/lib/dates';
import type { Person } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import type { WarnPart } from '../../../entities/fill-warn';
import { rkShort } from '../../../entities/person';

/** The short name of whoever holds a seat: a soldier, a cadre member or a deleted one (as the Θέσεις), else «?». */
export function nameOf(s: AppState, id: number | null): string {
  const p = id == null ? undefined : seatMap(s).get(id) || pickPeople(s).find((x) => x.id === id);
  return p ? rkShort(p) : '?';
}

/** The days of a span `from`–`to` ('YYYY-MM-DD'), both included. */
export function spanDays(pk: { from: ISODate; to: ISODate }): ISODate[] {
  const out: ISODate[] = [];
  for (let d = pk.from; d <= pk.to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** «Τετ 02/12». */
export const dayTxt = (d: ISODate): string => dow(d) + ' ' + dm(d);

/** Why «Υπηρεσία…» is grey for the span (null = it can open): all days out of the strength, or no seats. */
export function dutyWhy(s: AppState, p: Person, dates: ISODate[]): string | null {
  if (!dates.some((d) => inStrength(s, p, d)))
    return dates.length === 1 ? 'Εκτός δύναμης αυτή τη μέρα' : 'Εκτός δύναμης αυτές τις μέρες';
  if (!dates.some((d) => postsOn(s.settings, d).length)) return 'Δεν υπάρχουν θέσεις υπηρεσιών';
  return null;
}

/** Why the button of the one-day dialog is grey ('' = it can run). */
export function seatNeed(sel: SeatChoice | undefined, reason: string, past: boolean, unlock: boolean): string {
  if (!sel) return 'Διάλεξε θέση';
  if (sel.state === 'warn' && !reason.trim()) return 'Λείπει: Αιτία';
  if (past && !unlock) return 'Περασμένη μέρα: ξεκλείδωσέ την πρώτα';
  return '';
}

/** Why the button of the many-days dialog is grey ('' = it can run); `rows` = the ticked days, `today` 'YYYY-MM-DD'. */
export function daysNeed(rows: DayRow[], reason: string, today: ISODate, unlock: boolean): string {
  if (!rows.length) return 'Διάλεξε μέρες';
  if (rows.some((r) => r.state === 'warn') && !reason.trim()) return 'Λείπει: Αιτία';
  if (rows.some((r) => r.date < today) && !unlock) return 'Περασμένη μέρα: ξεκλείδωσέ την πρώτα';
  return '';
}

/** The warnings bar: how many in the shown platoon, and per soldier the days (as «04, 09») and the limit. */
export function warnList(
  model: CalModel,
  warns: CalWarns,
): { n: number; out: { name: string; days: string[]; over: boolean }[] } {
  let n = 0;
  const out = model.rows.flatMap((r) => {
    const days = r.cells.flatMap((c, i) =>
      c.kind === 'duty' && warns.cells.has(warnKey(r.p.id, model.days[i].d)) ? [model.days[i].n] : [],
    );
    const over = warns.over.has(r.p.id);
    n += days.length + (over ? 1 : 0);
    return days.length || over ? [{ name: r.p.last, days: days.map((x) => String(x).padStart(2, '0')), over }] : [];
  });
  return { n, out };
}

/** The text of the warnings bar after the count: up to 4 soldiers, then «και N ακόμα». `mm` = the month 'MM'. */
export function warnText(list: ReturnType<typeof warnList>, mm: string): string {
  const one = (x: { name: string; days: string[]; over: boolean }) =>
    x.name +
    (x.days.length
      ? ' ' + (x.days.length > 3 ? x.days.slice(0, 3).join(', ') + '…' : x.days.join(', ')) + '/' + mm
      : '') +
    (x.over ? ' (όριο)' : '');
  const more = list.out.length > 4 ? ' · και ' + (list.out.length - 4) + ' ακόμα' : '';
  return list.out.slice(0, 4).map(one).join(' · ') + more;
}

/**
 * The reasons of one ⚠ cell. Core joins them with « · »; they split only where the next one starts with a capital or a
 * digit, so a « · » inside a reason stays (main #561).
 */
export const reasonsOf = (w: string): string[] => w.split(/ · (?=[0-9A-ZΑ-ΩΆΈΉΊΌΎΏ])/);

/**
 * The tooltip of a ⚠ cell: the tip the cell already has, then «Ddd dd/mm · CODE · NAME» and one «⚠ reason» line each.
 * @param base the tip of the cell without the ⚠ (may be '')
 * @param day ISODate of the cell
 * @param code the seat code in the cell
 * @param last the surname of the soldier
 * @param w the ⚠ text of the cell (empty = no warning, `base` comes back)
 */
export function warnTip(base: string, day: ISODate, code: string, last: string, w: string): string {
  if (!w) return base;
  const lines = reasonsOf(w).map((x) => '⚠ ' + x);
  return (base ? base + '\n' : '') + dayTxt(day) + ' · ' + code + ' · ' + last + '\n' + lines.join('\n');
}

/** One soldier with a ⚠: his lines (`i` = the day column, −1 = the limit of the month in «Υπ.»). */
export interface WarnGroup {
  p: Person;
  items: (WarnPart & { i: number })[];
}

/** All the ⚠ of the shown model, per soldier, in grid order: the list of the side panel. */
export function warnGroups(model: CalModel, warns: CalWarns): WarnGroup[] {
  return model.rows.flatMap((r) => {
    const items = r.cells.flatMap((c, i) => {
      const w = c.kind === 'duty' ? warns.cells.get(warnKey(r.p.id, model.days[i].d)) : undefined;
      const day = String(model.days[i].n).padStart(2, '0');
      return w ? [{ i, seat: dow(model.days[i].d) + ' ' + day + ' · ' + c.text, why: reasonsOf(w).join('\n') }] : [];
    });
    const over = warns.over.get(r.p.id);
    if (over) items.push({ i: -1, seat: '', why: over });
    return items.length ? [{ p: r.p, items }] : [];
  });
}

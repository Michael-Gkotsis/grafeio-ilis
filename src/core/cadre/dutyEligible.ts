// Duties of the cadre: who may do which duty on which day, as a list of reasons.
//
// Purpose: `eligibility` returns the reasons why a member should not do a service on a day (group, status, «Δεν θέλει
//   υπηρεσία», light duties, rest, limit…). The reasons are warnings: the screens show them and ask for a cause.
// Does NOT: block anything, write anything or touch the auto-fill and the fairness order of the soldiers.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: one list of reasons for the menu, the check of the month and the auto-fill.
// Covering test: test/cadre-duty-roster.test.ts.
import { cadreOn, cadreOutText } from '../people/strengthDay';
import { addDays, dm, dmy, weekday, type ISODate } from '../lib/dates';
import type { Cadre, CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { needMiss } from '../duty/needRule';
import { cadreStatusOn } from './cadre';
import { dutyIndex, monthLimit } from './dutyCount';
import { dutyCfgOf, groupsOf, isOff, svcLimitOf, live, personOf, runsOn, serviceOf } from './dutyCfg';
import { monthOf } from './plan';
import { inText } from '../lib/text';
import { overText, svcOver } from './svcLimit';
import { measureBlocks, type NightDuties } from './measures';
import { scheduleNights } from './nightDuties';
import { siBlock, stDoes } from './cadreWhoRules';

/** The kind of a reason. */
export type ReasonCode =
  | 'inactive'
  | 'group'
  | 'state'
  | 'noduty'
  | 'dow'
  | 'none'
  | 'only'
  | 'no24'
  | 'measure'
  | 'skip'
  | 'si'
  | 'need'
  | 'needw'
  | 'offonly'
  | 'days'
  | 'rest'
  | 'same'
  | 'seat'
  | 'full'
  | 'over'
  | 'over2';
/** One reason. `strong`: over the limit and the extra. */
export interface Reason {
  code: ReasonCode;
  text: string;
  strong?: boolean;
}
/** The reasons that are «restrictions» (in the check of the month), against the limit and the rest. */
export const RESTRICTION_CODES: ReasonCode[] = [
  'inactive',
  'group',
  'state',
  'noduty',
  'dow',
  'none',
  'only',
  'no24',
  'measure',
  'skip',
  'si',
  'need',
  'offonly',
  'days',
];
const DOW_NAME = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
/** Monday … Sunday, for the buttons. */
export const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
/** The first letter of each weekday (0 = Sunday). */
export const DOW_INI: Record<number, string> = { 0: 'Κ', 1: 'Δ', 2: 'Τ', 3: 'Τ', 4: 'Π', 5: 'Π', 6: 'Σ' };

// The reasons that come from the service itself: group, officers only, days of the week.
function serviceReasons(s: AppState, c: Cadre, date: ISODate, svc: CadreService): Reason[] {
  const cfg = dutyCfgOf(s.settings);
  const p = personOf(s, c.id);
  const out: Reason[] = [];
  const sg = cfg.groups.find((g) => g.services.some((v) => v.id === svc.id));
  const mine = groupsOf(p);
  if (mine.length && sg && !mine.includes(sg.id))
    out.push({
      code: 'group',
      text:
        (mine.length > 1 ? 'Είναι στις ομάδες «' : 'Είναι στην ομάδα «') +
        mine.map((id) => cfg.groups.find((g) => g.id === id)?.name || '?').join('», «') +
        '», όχι «' +
        sg.name +
        '»',
    });
  if (svc.offOnly && !isOff(s, c))
    out.push({ code: 'offonly', text: 'Η υπηρεσία «' + svc.name + '» είναι μόνο για αξιωματικούς' });
  if (!runsOn(svc, date))
    out.push({
      code: 'days',
      text: 'Η υπηρεσία «' + svc.name + '» δεν γίνεται ' + DOW_NAME[weekday(date)].toLowerCase(),
    });
  // own fields: «Αυστηρά» is a restriction, «Χαλαρά» only a warning (like the extra of the limit)
  const miss = svc.need ? needMiss(s, svc.need, 'c:' + c.id, date) : null;
  if (miss)
    out.push(
      svc.need?.loose ? { code: 'needw', text: 'Χαλαρά: δεν έχει ' + miss } : { code: 'need', text: 'Ζητά ' + miss },
    );
  return out;
}
/**
 * The reasons from the member: status, «Δεν θέλει υπηρεσία», days he does not want, light duties, measures and «Ποιος κάνει τι».
 * Exported for PA.5 (the cell «μέτρο» of the cadre «Ποιος κάνει τι» reads the same rules).
 */
export function personReasons(
  s: AppState,
  c: Cadre,
  date: ISODate,
  svc?: CadreService,
  nights?: NightDuties,
): Reason[] {
  const cfg = dutyCfgOf(s.settings);
  const p = personOf(s, c.id);
  const out: Reason[] = [];
  const st = cadreStatusOn(s, c.id, date);
  // PA.6a: «Σ.Ι. και καταστάσεις» can say «Ναι» for this service; with no `svc` the status always counts, as before
  if (st && st.col !== 'yp' && !(svc && stDoes(s, st.abs.kind, st.col, svc.id)))
    out.push({
      code: 'state',
      text: 'Έχει ' + inText(st.label) + ' ' + dm(st.abs.from) + (st.abs.to !== st.abs.from ? '–' + dm(st.abs.to) : ''),
    });
  const nd = (s.cadreNoDuty || []).find((x) => x.cid === c.id && x.from <= date && date <= x.to);
  if (nd) out.push({ code: 'noduty', text: 'Δεν θέλει υπηρεσία' + (nd.note ? ' (' + nd.note + ')' : '') });
  if (p.noDow?.includes(weekday(date)))
    out.push({ code: 'dow', text: 'Δεν θέλει ' + DOW_NAME[weekday(date)].toLowerCase() });
  if (p.none && live(p.none, date))
    out.push({ code: 'none', text: 'Ελαφράς: καμία υπηρεσία' + (p.none.until ? ' ως ' + dmy(p.none.until) : '') });
  if (p.only && live(p.only, date) && svc && !p.only.services.includes(svc.id))
    out.push({
      code: 'only',
      text:
        'Ελαφράς: μόνο ' +
        p.only.services.map((id) => serviceOf(cfg, id)?.svc.short || id).join(', ') +
        (p.only.until ? ' ως ' + dmy(p.only.until) : ''),
    });
  if (p.no24 && live(p.no24, date) && svc?.h24)
    out.push({
      code: 'no24',
      text:
        'Όχι 24ωρες' + (p.no24.why ? ' (' + p.no24.why + ')' : '') + (p.no24.until ? ' ως ' + dmy(p.no24.until) : ''),
    });
  // PA.5: «Ποιος κάνει τι»: a service he never does (no measure, no end)
  if (svc && p.skip?.includes(svc.id)) out.push({ code: 'skip', text: 'Δεν κάνει ' + svc.short + ' (Ποιος κάνει τι)' });
  // PA.6a: the Σ.Ι. of the member (optional): «Σ.Ι. και καταστάσεις»
  const siText = svc ? siBlock(s, c, svc) : null;
  if (siText) out.push({ code: 'si', text: siText });
  // PA.4: the ready and own measures, after the four built-in ones (each keeps its own rule above)
  const hits = measureBlocks(s, c.id, svc, date, false, nights);
  // two ready measures say the same words (no name): once is enough
  out.push(...[...new Set(hits.map((h) => h.text))].map((text): Reason => ({ code: 'measure', text })));
  return out;
}
// Rest and a second duty on the same day: from the index (the schedule and the posts of the soldiers together).
function restReasons(s: AppState, c: Cadre, date: ISODate, ignore?: string): Reason[] {
  const cfg = dutyCfgOf(s.settings);
  const mine = dutyIndex(s).get(c.id);
  const out: Reason[] = [];
  if (!mine) return out;
  const others = (d: ISODate) => {
    const x = mine.get(d);
    return x ? { r: x.roster.filter((y) => y.id !== ignore), seat: x.seat } : undefined;
  };
  const same = others(date);
  if (same?.r.length)
    out.push({
      code: 'same',
      text:
        'Έχει ήδη υπηρεσία ' + same.r.map((y) => serviceOf(cfg, y.svc)?.svc.name || y.svc).join(', ') + ' αυτή τη μέρα',
    });
  if (same?.seat.length)
    out.push({ code: 'seat', text: 'Έχει και υπηρεσία στρατιωτών (' + same.seat.map((y) => y.label).join(', ') + ')' });
  for (let k = 1; k <= cfg.rest; k++)
    for (const d of [addDays(date, -k), addDays(date, k)]) {
      const x = others(d);
      if (x && (x.r.length || x.seat.length)) {
        out.push({ code: 'rest', text: 'Ανάπαυση: έχει υπηρεσία ' + dm(d) });
        return out;
      }
    }
  return out;
}
/**
 * The reasons why `c` should not do `svc` on `date` (empty = free). Never a block: the screens warn and ask for a cause.
 * `opt.ignore`: the id of a duty of the schedule to leave out (the one being changed).
 */
export function eligibility(
  s: AppState,
  c: Cadre,
  date: ISODate,
  svc?: CadreService,
  opt: { ignore?: string } = {},
): Reason[] {
  const out: Reason[] = [];
  if (!cadreOn(c, date)) out.push({ code: 'inactive', text: cadreOutText(c) });
  if (svc) out.push(...serviceReasons(s, c, date, svc));
  const nights = scheduleNights(s, opt.ignore);
  out.push(...personReasons(s, c, date, svc, nights), ...restReasons(s, c, date, opt.ignore));
  if (svc) {
    const full = (s.cadreDuties || []).filter(
      (x) => x.date === date && x.svc === svc.id && x.id !== opt.ignore && x.cid !== c.id,
    ).length;
    if (full >= svc.perDay)
      out.push({
        code: 'full',
        text: 'Η υπηρεσία «' + svc.name + '» έχει ήδη ' + full + (full === 1 ? ' άτομο' : ' άτομα') + ' αυτή τη μέρα',
      });
  }
  const lim = monthLimit(s, c, monthOf(date), opt.ignore);
  const dup = dutyIndex(s)
    .get(c.id)
    ?.get(date)
    ?.roster.some((y) => y.id !== opt.ignore && svc && y.svc === svc.id);
  const own = svc ? svcOver(s, c.id, svc, date, { ignore: opt.ignore, dup: !!dup }) : null;
  // a service with its own limit («Λ/Υ ως 6») is judged only by it; the group limit stays for every other service
  if (own) out.push({ code: 'over2', strong: true, text: svc?.short + ': ' + overText(own.after, own.limit) });
  else if (svcLimitOf(svc) == null) {
    const after = lim.done + (dup ? 0 : 1);
    if (after > lim.effBase + lim.extra)
      out.push({ code: 'over2', strong: true, text: overText(after, lim.effBase, lim.extra) });
    else if (after > lim.effBase)
      out.push({ code: 'over', text: 'Στο έξτρα: ' + overText(after, lim.effBase, lim.extra) });
  }
  return out;
}

// What the cadre sheet shows, derived from the store.
// Purpose: `cadreSheetView` gives the current and past statuses, the notes groups, the month counter and the weapon text.
// Does NOT: use hooks or change anything; it is a pure function of the state, called once per render.
// Owner layer: renderer/widgets/cadre-sheet. Why: moved verbatim from screens/cadre.ts (Phase 5.3c).
// Covering test: test/cadre.test.ts.
import { cadreAbsFrom, cadreStatusOf } from '../../../../shared/cadre';
import { dm, dow, type ISODate } from '../../../../shared/dates';
import type { AppState, Cadre, CadreAbs } from '../../../../shared/domain';
import { personGroups, remLine } from '../../../../shared/notes';
import { noDutyOf } from '../../../../shared/cadrePlan';
import { cadreSeat, dutyStats, monthTxt } from '../../../../shared/rules';
import { dutyCfgOf, inGroup, monthLimit, personOf } from '../../../../shared/cadreDuty';
import { seatTxt } from '../../../../shared/weapons';
import { dutyLimitInfo } from '../../../../core/duty/dutyLimit';
import { dutyIndex } from '../../../../core/cadre/dutyCount';
import { cadreAbsFn, fnShown } from '../../../shared/lib/functions';

const lastDuty = (s: AppState, pid: number) => dutyStats(s).get(pid)?.last || null;

/** The derived values of the sheet. @param today ISODate, local time @param lvYear the year picked in the leave tab */
export function cadreSheetView(state: AppState, c: Cadre, today: ISODate, lvYear: number) {
  const cid = c.id;
  const lists = state.settings.lists;
  // a status of a closed status page stays in the data and leaves the card («Ρυθμίσεις › Λειτουργίες»)
  const open = (a: CadreAbs) => fnShown(state.settings, cadreAbsFn(cadreStatusOf(a, lists).col));
  const next = cadreAbsFrom(state, c.id, today).filter(open);
  const past = state.cadreAbs
    .filter((a) => a.cid === c.id && a.to < today && open(a))
    .sort((a, b) => b.from.localeCompare(a.from))
    .slice(0, 8);
  const ng = personGroups(state.notes, { cid }, today);
  const rem = remLine(state.notes, { cid }, today);
  // μετρητής υπηρεσιών του μήνα: κάθε ενεργό στέλεχος (και το «0» όσο δεν έχει μπει ποτέ σε θέση)· ΕΠΟΠ/ΟΒΑ «2 από 4 τον μήνα»
  const month0 = c.active
    ? c.pid != null
      ? monthTxt(state, today, cadreSeat(c), true) +
        (lastDuty(state, c.pid)
          ? ' · τελευταία ' + dow(lastDuty(state, c.pid)!) + ' ' + dm(lastDuty(state, c.pid)!)
          : '')
      : '0 τον μήνα'
    : '';
  // with duties from the schedule of the cadre they count together with those by hand on the posts (core/cadre/dutyCount.ts)
  const dl = c.active ? monthLimit(state, c, today.slice(0, 7)) : null;
  const both = !!dl && dl.roster > 0;
  // «θέσεις στρατιωτών» is said only while «Υπηρεσίες» of the soldiers is open
  const parts =
    dl && fnShown(state.settings, 'guard') ? ' (πρόγραμμα ' + dl.roster + ' · θέσεις στρατιωτών ' + dl.seat + ')' : '';
  const month =
    dl && both ? dl.done + ' τον μήνα' + parts + ' · όριο ' + dl.effBase + (dl.extra ? '+' + dl.extra : '') : month0;
  const dutyCfg = dutyCfgOf(state.settings);
  const dp = personOf(state, c.id);
  const dutyOfText = [
    dutyCfg.groups
      .filter((g) => inGroup(dp, g.id))
      .map((g) => g.name)
      .join(', '),
    dp.limit != null && 'όριο ' + dp.limit,
    dp.none && 'ελαφράς: καμία',
    dp.only && 'ελαφράς: μόνο',
    dp.no24 && 'όχι 24ωρες',
    dp.noDow?.length && 'μέρες που δεν θέλει: ' + dp.noDow.length,
  ]
    .filter(Boolean)
    .join(' · ');
  const wtxt = [c.wtype, c.weapon && 'αριθμός ' + c.weapon, (c.rack || c.wpos) && 'θέση ' + seatTxt(c.rack, c.wpos)]
    .filter(Boolean)
    .join(' · ');
  // the years the leave tab can show: around today, the picked one, and every year the member has a grant or a status in
  const ty = Number(today.slice(0, 4));
  const leaveYears = [
    ...new Set([
      ty - 1,
      ty,
      ty + 1,
      lvYear,
      ...(state.cadreGrants || []).filter((g) => g.cid === c.id).map((g) => g.year),
      ...state.cadreAbs
        .filter((a) => a.cid === c.id)
        .flatMap((a) => [Number(a.from.slice(0, 4)), Number(a.to.slice(0, 4))]),
    ]),
  ].sort();
  const noDuty = noDutyOf(state, c.id);
  // «N από ΟΡΙΟ»: one monthly limit for the posts of the soldiers (Michael 24/11)
  const lim = c.active && c.pid != null ? dutyLimitInfo(state, today, cadreSeat(c), true) : null;
  // days with 2+ duties (posts and schedule), newest first, 12 at most: the «Μετρά για 1/2» switch (Michael 26/11, main #414)
  const twice = [...(dutyIndex(state).get(c.id) || [])]
    .filter(([, x]) => x.roster.length + x.seat.length > 1)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 12)
    .map(([d, x]) => ({ d, n: x.roster.length + x.seat.length }));
  return { lists, next, past, ng, rem, month, both, wtxt, leaveYears, noDuty, dutyOfText, lim, twice };
}

/** What `cadreSheetView` returns. */
export type CadreSheetView = ReturnType<typeof cadreSheetView>;

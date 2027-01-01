// What the soldier sheet shows, derived from the store.
// Purpose: `personSheetView` gives the notes groups, the requests, the history, the duty log, the «Καμία υπηρεσία / Μόνο
//   άοπλες θέσεις / Δεν βγαίνει έξοδο» alerts, the health notes and the Σ.Ι. text.
// Does NOT: use hooks or change anything; it is a pure function of the state, called once per render.
// Owner layer: renderer/widgets/person-sheet. Why: moved verbatim from screens/people.ts (Phase 5.3c).
// Covering test: test/people.test.ts.
import type { ISODate } from '../../../../shared/dates';
import { blocksOf, everyBlock, type AppState, type DutyKind, type Person } from '../../../../shared/domain';
import { aboveOn, aboveText } from '../../../../core/duty/fromAbove';
import { apartLine, apartOf, wishesOf, wishLine } from '../../../../core/duty/wishes';
import { backBy } from '../../../../shared/hours';
import { personGroups, remLine } from '../../../../shared/notes';
import { live } from '../../../../shared/ranks';
import {
  dutyBlock,
  dutyStats,
  emptyStat,
  notesOn,
  outBlock,
  postBy,
  postsOf,
  statusesOf,
  statusesOn,
} from '../../../../shared/rules';
import { siOf } from '../../../../shared/si';
import { STAT_ROWS, statIsUnarmed, statNoDuty } from '../../../../shared/stat';
import { fnShown } from '../../../shared/lib/functions';
import { statusShown } from '../../../shared/lib/openSide';

/** The alerts at the top of the sheet: no duty / only unarmed posts (with «Υπηρεσίες») / no out (with «Εξοδούχοι»). @param nowM minutes since midnight, local time */
function sheetRules(state: AppState, pid: number, today: ISODate, nowM: number) {
  const ob = outBlock(state, today, pid);
  // ΕΑ/ΕΥ/ΕΟ/ΕΑΡΒ/ΣΤΕΠ όπως ορίζει ο πίνακας καταστάσεων· οι άλλες (άδειες, έξοδοι) όπως πριν
  const lists = state.settings.lists;
  const bl = (blocksOf(state.settings) || state.settings.blocks).filter((b) => !b.hidden);
  const ssT = statusesOn(live(state), pid, today).filter((x) => STAT_ROWS.includes(x.type));
  const rest = statusesOf(live(state), pid).filter((x) => !STAT_ROWS.includes(x.type) && !backBy(x, today, nowM)); // γύρισε σήμερα ως τώρα: όχι πια «καμία υπηρεσία»
  const noDutyT = ssT.some((x) => statNoDuty(x, bl, lists)) || !!dutyBlock(rest, today, pid, { armed: false }, lists);
  const unarmedT =
    ssT.some((x) =>
      statIsUnarmed(
        x,
        bl.filter((b) => b.kind !== 'ly'),
        lists,
      ),
    ) || !!dutyBlock(rest, today, pid, { armed: true }, lists);
  const duty = noDutyT ? 'Καμία υπηρεσία' : unarmedT ? 'Μόνο άοπλες θέσεις' : null;
  return [
    fnShown(state.settings, 'guard') ? duty : null,
    ob && fnShown(state.settings, 'outs') ? 'Δεν βγαίνει έξοδο (' + ob + ')' : null,
  ].filter((x): x is string => !!x);
}

// The words of the first duty from above of that man, day and kind (the log of the statistics does not keep `x`).
function aboveLine(state: AppState, pid: number, d: ISODate, kind: DutyKind): string | undefined {
  const e = aboveOn(state, d).find((y) => y.pid === pid && y.kind === kind);
  return e ? aboveText(e) : undefined;
}

// His wishes and pairs from today on, as the lines of the «Υπηρεσίες» tab; `win` = the window that changes the line.
function wishRows(state: AppState, pid: number, today: ISODate) {
  return [
    ...wishesOf(state, pid, today).map((w) => ({ id: w.id, line: wishLine(w), win: 'wishes' })),
    ...apartOf(state, pid, today).map((a) => ({ id: a.id, line: apartLine(state, a, pid), win: 'apart' })),
  ];
}

/** The derived values of the sheet. @param today ISODate, local time @param nowM minutes since midnight, local time */
export function personSheetView(state: AppState, p: Person, pid: number, today: ISODate, nowM: number) {
  const ng = personGroups(state.notes, { pid }, today);
  const rem = remLine(state.notes, { pid }, today);
  const reqsOpen = fnShown(state.settings, 'records.req');
  const reqs = state.requests
    .filter((r) => reqsOpen && r.pid === pid)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const posts = postsOf(state.settings);
  const hist = statusesOf(state.statuses, pid)
    .filter((s) => statusShown(state.settings, s))
    .sort((a, b) => b.from.localeCompare(a.from));
  const dd = dutyStats(state).get(pid) || emptyStat();
  // days with 2+ duties: the «Μετρά για 1/2» switch on the first line of that day (Michael 26/11, main #414)
  const perDay = dd.log.reduce((m, e) => m.set(e.d, (m.get(e.d) || 0) + 1), new Map<string, number>());
  const duties = dd.log
    .slice()
    .reverse()
    .slice(0, 40)
    .map((e, i, a) => ({
      d: e.d,
      x: e.k ? posts.find((q) => q.k === e.k) || postBy(state, e.k) : undefined,
      kind: e.kind,
      // an old duty from Excel that went to an own service of the unit: its name instead of «Άλλη υπηρεσία» (PR 2.20)
      svc: e.t ? everyBlock(state.settings).find((b) => 'b:' + b.id === e.t)?.name : undefined,
      h: e.h,
      // a duty the unit above put on him (L4.5): its own words instead of «χωρίς θέση (από Excel)»
      above: e.k ? undefined : aboveLine(state, pid, e.d, e.kind),
      twice: (perDay.get(e.d) || 0) > 1 && a[i - 1]?.d !== e.d ? perDay.get(e.d)! : 0,
    }));
  const lists = state.settings.lists;
  const rules = sheetRules(state, pid, today, nowM);
  const hn = notesOn(state, pid, today).filter((x) => statusShown(state.settings, x)); // «Σημειώσεις υγείας» (Michael, 4/11)
  const si = p.si ? siOf(p, lists) : null;
  return { ng, rem, reqs, hist, dd, duties, lists, rules, hn, si, wishes: wishRows(state, pid, today) };
}

/** What `personSheetView` returns. */
export type PersonSheetView = ReturnType<typeof personSheetView>;

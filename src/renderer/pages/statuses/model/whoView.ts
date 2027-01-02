// What the status pages count and list for «Στρατιώτες / Στελέχη / Όλοι» (PA.2).
// Purpose: the route params `stWho` and `stKind`; the status rows in force of one page (soldiers and cadre in the same
//   shape); the tiles «Ενεργές τώρα» with their numbers and their 30-day series; the rows of the cadre list; the words.
// Does NOT: read the store or the route, draw anything, or write a status: the cadre statuses are written in
//   Στελέχη › «Πρόγραμμα αδειών».
// Owner layer: renderer/pages/statuses. Why: pure, so the numbers are tested without rendering.
// Covering test: test/pa2-who-view.test.ts.
import { cadrePageOf, type CadrePage } from '../../../../core/cadre/cadrePage';
import { addDays, dm, type ISODate } from '../../../../shared/dates';
import { TYPES, type AppState, type Person, type Status } from '../../../../shared/domain';
import { cadreStatusOf } from '../../../../shared/cadre';
import { rankTxt, statusLbl, medRecord } from '../../../../shared/ranks';
import { awayNow } from '../../../../shared/rules';
import { collator } from '../../../../shared/text';
import { rkOn } from '../../../entities/person';
import { RECENT_OUT_DAYS, moveItems } from '../../../widgets/moves-list';
import { inStrength, leftTxt } from '../../../widgets/status-lists';

/** Which people the page shows: the soldiers (the page as it always was), the cadre, or both. */
export type StatusWho = 's' | 'c' | 'all';

/** The value of the route param `stWho`; missing or unknown = the soldiers. */
export const whoOf = (param: unknown): StatusWho => (param === 'c' || param === 'all' ? param : 's');

/** The view the page shows: the switch only chooses when both sides are open; a stale param never opens a closed one. */
export const whoShown = (sides: 'all' | 'p' | 'c', param: unknown): StatusWho =>
  sides === 'all' ? whoOf(param) : sides === 'c' ? 'c' : 's';

/** The pages that have the switch (the cadre have no requests). */
export type WhoPage = CadrePage;

/** The switch in the order shown, with its words. */
export const WHO_CHOICES: [StatusWho, string][] = [
  ['s', 'Στρατιώτες'],
  ['c', 'Στελέχη'],
  ['all', 'Όλοι'],
];

/** How many days the line of a tile covers, today included. */
export const SERIES_DAYS = 30;

const FAR: ISODate = '9999-12-31';

/** One status of a soldier or a cadre member, in the same shape. */
export interface ActiveItem {
  who: 's' | 'c';
  /** The soldier (`who` 's') or the cadre member ('c'). */
  pid?: number;
  cid?: string;
  /** The label the page groups by: «ΕΥ», «Κανονική», «Απόσπαση»… */
  kind: string;
  from: ISODate;
  /** Last day; a status with no end has the far day. */
  to: ISODate;
  /** In force at this minute of today (the rule of the list «Ισχύουν τώρα»). */
  now: boolean;
}

/** The statuses of the soldiers of one page, in force or not (the series needs the past ones). */
function soldierItems(
  state: AppState,
  pm: Map<number, Person>,
  page: WhoPage,
  today: ISODate,
  now: number,
): ActiveItem[] {
  if (page === 'kin')
    return moveItems(state, today).map((x) => ({
      who: 's' as const,
      pid: x.pid,
      kind: x.word,
      from: x.from,
      // an exit has no end of its own: it is «Τώρα» for RECENT_OUT_DAYS days
      to: x.to || (x.word === 'Εκτός δύναμης' ? addDays(x.from, RECENT_OUT_DAYS) : FAR),
      now: x.phase === 'now',
    }));
  const lists = state.settings.lists;
  const isPage = (s: Status) =>
    page === 'med' ? medRecord(s, lists) : page === 'pun' ? s.type === 'PUN' : TYPES[s.type].cat === 'abs';
  return state.statuses
    .filter((s) => isPage(s) && pm.has(s.pid))
    .map((s) => ({
      who: 's' as const,
      pid: s.pid,
      kind: statusLbl(s, lists),
      from: s.from,
      to: s.open ? FAR : s.to,
      // «Ιατρικά» and «Ποινές» count «now» as their tab does: only men in the strength today
      now:
        s.from <= today && awayNow(s, today, now) && (page === 'leave' || inStrength(state, pm, s.pid, today)),
    }));
}

/** The statuses of the active cadre members that belong to one page (`cadrePageOf` of their ΗΚΑΙ column). */
function cadreItems(state: AppState, page: WhoPage, today: ISODate): ActiveItem[] {
  const lists = state.settings.lists;
  const active = new Set((state.cadreList || []).filter((c) => c.active).map((c) => c.id));
  return (state.cadreAbs || []).flatMap((a) => {
    if (!active.has(a.cid)) return [];
    const st = cadreStatusOf(a, lists);
    if (cadrePageOf(st.col, lists) !== page) return [];
    return [{ who: 'c' as const, cid: a.cid, kind: st.label, from: a.from, to: a.to, now: a.from <= today && today <= a.to }];
  });
}

/**
 * Every status of the page, soldiers and cadre, both in force and ended (the series reads the past ones).
 * @param pm - people by id; a status of a person who is not in it is left out
 * @param now - minutes since midnight, app time
 */
export function pageItems(
  state: AppState,
  pm: Map<number, Person>,
  page: WhoPage,
  today: ISODate,
  now: number,
): ActiveItem[] {
  return [...soldierItems(state, pm, page, today, now), ...cadreItems(state, page, today)];
}

/** One tile: «Όλα» (kind '') or one kind, with its number, its line of words and its 30 days. */
export interface Tile {
  /** The kind it filters by; '' = «Όλα». */
  kind: string;
  label: string;
  n: number;
  /** «Στρ 4 · Στελ 1»: only the parts the switch shows. */
  line: string;
  /** How many were in force each of the last {@link SERIES_DAYS} days, oldest first, today last. Starts from 0, not from the minimum. */
  series: number[];
}

const shows = (who: StatusWho, item: ActiveItem) => who === 'all' || (who === 'c') === (item.who === 'c');

/** «Στρ 4 · Στελ 1», with the parts the switch shows. */
export function tileLine(who: StatusWho, s: number, c: number): string {
  return [who !== 'c' && 'Στρ ' + s, who !== 's' && 'Στελ ' + c].filter(Boolean).join(' · ');
}

/** The days of the series, oldest first, today last. */
export const seriesDays = (today: ISODate): ISODate[] =>
  Array.from({ length: SERIES_DAYS }, (_, i) => addDays(today, i + 1 - SERIES_DAYS));

/** A status counts on a day: today by the rule of the list, another day by its dates. */
const onDay = (it: ActiveItem, d: ISODate, today: ISODate) => (d === today ? it.now : it.from <= d && d <= it.to);

/**
 * The tiles of a page: «Όλα» first, then one for each kind that has a status in force now, biggest first (then by name).
 * @param items - from {@link pageItems}
 * @param who - the switch; items of the people it does not show are not counted
 * @returns «Όλα» always; a kind tile only when its number is 1 or more
 */
export function tilesOf(items: ActiveItem[], who: StatusWho, today: ISODate): Tile[] {
  const own = items.filter((it) => shows(who, it));
  const days = seriesDays(today);
  const perDay = days.map((d) => own.filter((it) => onDay(it, d, today)));
  const nowItems = own.filter((it) => it.now);
  const make = (kind: string, label: string): Tile => {
    const of = (it: ActiveItem) => !kind || it.kind === kind;
    const mine = nowItems.filter(of);
    const s = mine.filter((it) => it.who === 's').length;
    return {
      kind,
      label,
      n: mine.length,
      line: tileLine(who, s, mine.length - s),
      series: perDay.map((day) => day.filter(of).length),
    };
  };
  const kinds = [...new Set(nowItems.map((it) => it.kind))].map((k) => make(k, k));
  kinds.sort((a, b) => b.n - a.n || collator.compare(a.label, b.label));
  return [make('', 'Όλα'), ...kinds];
}

/** The kind the list is filtered by: the route param when a tile has it, else '' (a kind that left the tiles clears itself). */
export const activeKind = (param: unknown, tiles: Tile[]): string =>
  typeof param === 'string' && param && tiles.some((t) => t.kind === param) ? param : '';

/** The route param after a press on a tile: pressing the active kind, or «Όλα», clears it. */
export const nextKind = (active: string, pressed: string): string | undefined =>
  !pressed || pressed === active ? undefined : pressed;

/** One row of the cadre list: «Λγος ΑΛΦΑ Α.», the kind, the days and how long it lasts. */
export interface CadreRow {
  key: string;
  cid: string;
  name: string;
  kind: string;
  /** The kind of the penalty, when it was written. */
  pun?: string;
  range: string;
  left: string;
  to: ISODate;
  /** The office of the member in a total (drawn by `OfficeTag`). */
  sub?: string;
}

/**
 * The cadre statuses of a page that are in force today, soonest end first.
 * @param kind - '' = every kind
 */
export function cadreRows(state: AppState, page: WhoPage, today: ISODate, kind: string): CadreRow[] {
  const lists = state.settings.lists;
  const members = new Map((state.cadreList || []).filter((c) => c.active).map((c) => [c.id, c]));
  return (state.cadreAbs || [])
    .flatMap((a) => {
      const c = members.get(a.cid);
      const st = cadreStatusOf(a, lists);
      if (!c || a.from > today || a.to < today || cadrePageOf(st.col, lists) !== page) return [];
      if (kind && st.label !== kind) return [];
      const rank = rkOn() ? rankTxt(c) : '';
      return [
        {
          key: a.id,
          cid: a.cid,
          ...(c.sub ? { sub: c.sub } : {}),
          name: [rank, c.last, c.first ? c.first.slice(0, 1) + '.' : ''].filter(Boolean).join(' '),
          kind: st.label,
          ...(a.pun?.kind ? { pun: a.pun.kind } : {}),
          range: dm(a.from) + (a.to !== a.from ? ' – ' + dm(a.to) : ''),
          left: leftTxt({ from: a.from, to: a.to, open: false }, today),
          to: a.to,
        },
      ];
    })
    .sort((a, b) => a.to.localeCompare(b.to) || collator.compare(a.name, b.name));
}

/** The title of the band under the soldiers in «Όλοι»: «Στελέχη · 3». */
export const bandTitle = (n: number): string => 'Στελέχη · ' + n;

/** The line the cadre get on an inner tab other than «Ισχύουν τώρα». */
export const CADRE_ONLY_NOW = 'Για τα στελέχη: μόνο «Ισχύουν τώρα». Τα παλιά τους είναι στο Πρόγραμμα αδειών.';

/** The empty cadre list. */
export const cadreEmpty = (kind: string): string =>
  kind ? 'Κανένα στέλεχος με αυτό το είδος τώρα.' : 'Κανένα στέλεχος με αυτή την κατάσταση τώρα.';

/** What an inner tab of a page is: the list «Ισχύουν τώρα», the editor «Λίστες» or any other tab. */
export type InnerTab = 'now' | 'lists' | 'other';

const INNER: Record<WhoPage, { key: string; others: string[] }> = {
  med: { key: 'recTab', others: ['changes', 'expired', 'notes'] },
  pun: { key: 'punTab', others: ['expired', 'allpun'] },
  leave: { key: 'leaveTab', others: ['back'] },
  kin: { key: 'movePhase', others: ['next', 'past'] },
};

/**
 * The inner tab of a page, from its route params (each widget keeps its own param; an unknown value is «Ισχύουν τώρα»,
 * as the widgets read it).
 * @param listsTab - the value of the inner tab «Λίστες» (`LISTS_TAB`)
 */
export function innerTabOf(page: WhoPage, params: Record<string, unknown>, listsTab: string): InnerTab {
  const { key, others } = INNER[page];
  const v = params[key];
  return v === listsTab ? 'lists' : typeof v === 'string' && others.includes(v) ? 'other' : 'now';
}

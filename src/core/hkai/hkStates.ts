// The page «Στήσιμο › Καταστάσεις» of the ΗΚΑΙ: one row for each column that counts people, the states that feed it, and
// today's count of each.
//
// Purpose: `hkStateRows` (the rows, from the settings), `noColStates` (states that count in no column), `hkStatesToday`
//   (how many people each row and each state has on a day; one full ΗΚΑΙ classification) and `truthLine` (the rule of the
//   order in words).
// Does NOT: count differently from the paper (the number of a row IS `hkaiClassify`, the same call `hkaiCounts` makes; a
//   state's share is an attribution of those people by the order the count itself uses), change a setting or store data.
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: PC.6a (Michael 15/12, mockup C12, Q19). A person counts once: the first absence, then the κωλυόμενος, ΣΤΕΠ, duty,
//   ΕΥ, penalty (`soldierCol`); `Status.top` decides which absence comes first (`statusesOn`).
// Covering test: test/pc6a-hk-states.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import { cadreAbsOn, rosterCol } from '../duty/indexes';
import { type DutyCol, dutyColsOn } from '../duty/kolyomenoi';
import { hkaiClassify, type HkWho } from '../duty/hkaiCount';
import { kolMinus, stepOn } from '../duty/svcCol';
import { notLeftYet, statusesFrom, hkMin } from '../duty/statuses';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { type Status, TYPES } from '../model/status';
import { HK } from '../model/unit';
import { hkColOwn, isAbsCol } from '../people/hkRows';
import { hkColLabelS, hkColShortS } from '../people/hkInfoCols';
import { apsMove, cadreAbsOf, isAway, leaveNameKey, live } from '../people/kinds';
import { itemKey } from '../people/ranks';
import { type HkFeed, countsNowhere, hkFeeds, stateColKeys } from './hkStateFeeds';

export { FEED_FAMILY, FIXED_NOTE, countsNowhere, hkFeeds, stateColKeys, type HkFeed } from './hkStateFeeds';

/** One column of the ΗΚΑΙ that counts people, with the states that feed it. */
export interface HkStateRow {
  key: string;
  name: string;
  short: string;
  grp: 'kol' | 'abs';
  /** An own column (`u1`…): its name can change here. */
  own: boolean;
  feeds: HkFeed[];
}

/**
 * The rows of the page: the prevented columns, then the absent ones, base then own, in the order of the paper (the blank
 * column of the form is not a column).
 * @see test/pc6a-hk-states.test.ts
 */
export function hkStateRows(st: Settings): HkStateRow[] {
  const feeds = hkFeeds(st);
  return stateColKeys(st).map((key) => ({
    key,
    name: hkColLabelS(key, st),
    short: hkColShortS(key, st),
    grp: isAbsCol(key, st.lists) ? 'abs' : 'kol',
    own: !!hkColOwn(key, st.lists),
    feeds: feeds.filter((f) => f.col === key),
  }));
}

/** The states that count in no column of the ΗΚΑΙ (`-` and `-a`). */
export const noColStates = (st: Settings): HkFeed[] => hkFeeds(st).filter(countsNowhere);

/** A state absent in the app but present in the ΗΚΑΙ, with the people who have it on the day. */
export interface AwayNoCol {
  feed: HkFeed;
  people: Person[];
}

/** The numbers of a day: people of each column, share of each state, and who is absent with no column. */
export interface HkStatesToday {
  /** People of each column key (soldiers and cadre; what `hkaiCounts` counts, without the cells written by hand). */
  byCol: Record<string, number>;
  /** People of each state, by `HkFeed.id`; people of a column that no listed state explains are in `other`. */
  byFeed: Record<string, number>;
  other: Record<string, number>;
  away: AwayNoCol[];
}

const statusFeedId = (st: Pick<Status, 'type' | 'kind'>, feeds: Set<string>, s: AppState): string => {
  if (st.type === 'LEAVE') {
    const id = 'leave:' + leaveNameKey(st.kind);
    return feeds.has(id) ? id : 'type:LEAVE';
  }
  if (st.type === 'APS' && apsMove(st, s.settings.lists)) {
    const id = 'move:' + itemKey(st.kind || '');
    return feeds.has(id) ? id : 'type:APS';
  }
  return 'type:' + st.type;
};

// the order of `soldierCol`: absence, κωλυόμενος, ΣΤΕΠ, duty, ΕΥ, penalty
function soldierFeedId(s: AppState, who: HkWho, date: ISODate, feeds: Set<string>, duty: DutyCol | undefined): string {
  const lists = s.settings.lists;
  const at = hkMin(s.rules);
  const ss = notLeftYet(statusesFrom(live(s), who.p!.id, date, at), date, at);
  const abs = ss.find((x) => isAway(x, lists) && TYPES[x.type].hkai);
  if (abs) return statusFeedId(abs, feeds, s);
  const kol = kolMinus(ss, date, at, lists);
  if (kol) return kol.type === 'LEAVE' ? statusFeedId(kol, feeds, s) : 'kol:' + who.col;
  if (stepOn(ss, date, at)) return 'step';
  if (duty) return 'svc:' + who.col;
  return ss.some((x) => x.type === 'EY') ? 'type:EY' : 'type:PUN';
}

function cadreFeedId(s: AppState, who: HkWho, date: ISODate): string {
  const a = cadreAbsOn(s, who.c!.id, date);
  const kind = a && cadreAbsOf(a.kind, s.settings.lists);
  if (kind?.[2]) return 'cadre:' + kind[0];
  return rosterCol(s, who.c!.id, date) ? 'csvc:' + who.col : 'svc:' + who.col;
}

/**
 * How many people each column and each state has on `date`, from ONE `hkaiClassify` (the classification the paper uses).
 * @see test/pc6a-hk-states.test.ts
 */
export function hkStatesToday(s: AppState, date: ISODate): HkStatesToday {
  const cls = hkaiClassify(s, date);
  const duty = dutyColsOn(s, date);
  const feeds = hkFeeds(s.settings);
  const ids = new Set(feeds.map((f) => f.id));
  const out: HkStatesToday = { byCol: {}, byFeed: {}, other: {}, away: [] };
  for (const w of cls.who) {
    if (!w.col) continue;
    out.byCol[w.col] = (out.byCol[w.col] || 0) + 1;
    const id = w.kind === 'cadre' ? cadreFeedId(s, w, date) : soldierFeedId(s, w, date, ids, duty.get(w.p!.id));
    const own = feeds.find((f) => f.id === id && f.col === w.col);
    if (own) out.byFeed[id] = (out.byFeed[id] || 0) + 1;
    else out.other[w.col] = (out.other[w.col] || 0) + 1;
  }
  out.away = feeds
    .filter((f) => f.col === '-a')
    .map((feed) => ({ feed, people: cls.noCol.filter((x) => x.kind === upper(feed.name)).map((x) => x.p) }))
    .filter((x) => x.people.length > 0);
  return out;
}

/**
 * The rule of the order, in words: a person is counted once.
 * @decision Michael 15/12 (C12): write the TRUE rule of the app, not a drag-and-drop order.
 */
export const truthLine = (): string =>
  'Κάθε άτομο μετριέται μία φορά στην ' +
  HK() +
  ': πρώτα η απουσία (αν έχει δύο, μετρά αυτή που φαίνεται πρώτη στη Δύναμη), μετά ο κωλυόμενος, ο ΣΤΕΠ, η υπηρεσία, ο ΕΥ και η ποινή.';

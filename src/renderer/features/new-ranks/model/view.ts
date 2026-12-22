// Rows, words and checks of the window «Νέοι βαθμοί 2027» (pure, no React).
//
// Purpose: `rankRows` turns the people of `rankPeople` and what the user chose (`RankDraft`) into the lines of the table:
//   the new rank (a proposal or the user's pick), the reason when there is none, the ΗΚΑΙ row after the change.
//   `rankCounts` / `countsText` / `rankCommand` = the line at the bottom and what the button saves.
// Does NOT: keep state, save, or store the category and the class / year (they live only while the window is open).
// Owner layer: renderer/features/new-ranks. Covering test: test/ranks-next-screen.test.ts.
import { screenCadre } from '../../../../core/cadre/rankOrder';
import { dmy, type ISODate } from '../../../../core/lib/dates';
import { collator } from '../../../../core/lib/text';
import type { Settings } from '../../../../core/model/settings';
import type { AppState } from '../../../../core/model/state';
import { guessHk } from '../../../../core/people/hkRows';
import { cadreWithRank, rankPeople, type RankPerson } from '../../../../core/people/rankNext';
import { proposeRank, type RankCategory } from '../../../../core/people/rankProposal';
import { listSpelling } from '../../../../core/people/rankGroups';
import { itemKey } from '../../../../core/people/ranks';

/** The first day of the new ranks. */
export const RANKS_FROM: ISODate = '2027-01-01';

/** What the user typed or chose on one line. `pick` undefined = take the proposal; '' = no rank chosen. */
export interface RankDraft {
  cat?: RankCategory | '';
  year?: string;
  pick?: string;
}

/** `planned` = he has a new rank already and the line was not touched; `open` = no answer. */
export type RankStatus = 'change' | 'keep' | 'open' | 'planned';

/** One line of the table. */
export interface RankRow {
  person: RankPerson;
  cat: RankCategory | '';
  year: string;
  /** The rank shown in «Νέος βαθμός»; '' = none. */
  rank: string;
  /** Why there is no proposal; '' when there is nothing to say. */
  why: string;
  /** The ΗΚΑΙ row with that rank. */
  hk: string;
  status: RankStatus;
}

const fullYear = (text: string): number | null => (/^\d{4}$/.test(text) ? Number(text) : null);

function statusOf(person: RankPerson, rank: string, draft: RankDraft): RankStatus {
  if (person.next && draft.pick === undefined && !draft.cat) return 'planned';
  if (!rank) return 'open';
  return itemKey(rank) === itemKey(person.rank) ? 'keep' : 'change';
}

function hkAfter(s: AppState, person: RankPerson, rank: string): string {
  const lists = s.settings.lists;
  if (person.who === 'p') return guessHk(rank, lists, person.origin);
  const member = s.cadreList.find((c) => c.id === person.id);
  return member ? cadreWithRank(member, rank, lists).hk : (person.hk ?? '');
}

/** One line of the table for `person` with what was chosen on it. */
export function rankRow(s: AppState, person: RankPerson, draft: RankDraft = {}): RankRow {
  const cat = draft.cat ?? (itemKey(person.origin || '') === itemKey('ΕΠΟΠ') ? 'epop' : '');
  const year = draft.year ?? '';
  const lists = s.settings.lists;
  const proposal = cat ? proposeRank(cat, fullYear(year), person.rank) : { why: '' };
  const proposed = 'rank' in proposal ? listSpelling(lists, proposal.rank) : 'keep' in proposal ? person.rank : '';
  const rank = draft.pick ?? (cat ? proposed : (person.next?.rank ?? ''));
  return {
    person,
    cat,
    year,
    rank,
    why: rank ? '' : 'why' in proposal ? proposal.why : '',
    hk: hkAfter(s, person, rank || person.rank),
    status: statusOf(person, rank, draft),
  };
}

/** The people of the window in screen order: the cadre from the highest rank down, then the ΕΠΟΠ / ΟΒΑ soldiers. */
export function rankList(s: AppState): RankPerson[] {
  const all = rankPeople(s);
  const cadre = new Map(all.filter((p) => p.who === 'c').map((p) => [p.id, p]));
  const order = screenCadre(
    s.cadreList.filter((c) => cadre.has(c.id)),
    s.settings.lists,
  );
  const soldiers = all.filter((p) => p.who === 'p').sort((a, b) => collator.compare(a.last, b.last));
  return [...order.map((c) => cadre.get(c.id) as RankPerson), ...soldiers];
}

/** The lines of the table. */
export const rankRows = (s: AppState, people: RankPerson[], drafts: Record<string, RankDraft>): RankRow[] =>
  people.map((p) => rankRow(s, p, drafts[p.key]));

/** «6 αλλάζουν, 1 μένει όπως είναι, 1 θέλει απάντηση». Zero parts are left out. */
export function countsText(rows: RankRow[]): string {
  const n = (status: RankStatus) => rows.filter((r) => r.status === status).length;
  const part = (count: number, one: string, many: string) => (count ? count + ' ' + (count === 1 ? one : many) : '');
  return [
    part(n('change'), 'αλλάζει', 'αλλάζουν'),
    part(n('keep'), 'μένει όπως είναι', 'μένουν όπως είναι'),
    part(n('open'), 'θέλει απάντηση', 'θέλουν απάντηση'),
    part(n('planned'), 'έχει ήδη νέο βαθμό', 'έχουν ήδη νέο βαθμό'),
  ]
    .filter(Boolean)
    .join(', ');
}

/** The lines the button saves: the ones with an answer. */
export const answeredRows = (rows: RankRow[]): RankRow[] =>
  rows.filter((r) => r.status === 'change' || r.status === 'keep');

/** The command of the button; a kept line carries the rank he has. */
export const rankCommand = (rows: RankRow[], from: ISODate) => ({
  t: 'setNewRanks' as const,
  from,
  rows: answeredRows(rows).map((r) => ({ who: r.person.who, id: r.person.id, rank: r.rank })),
});

/** The words of the main button: a later day plans the ranks, else they change at once. */
export const saveLabel = (from: ISODate | '', today: ISODate): string =>
  from && from <= today ? 'Αλλαγή βαθμών τώρα' : 'Αποθήκευση' + (from ? ' για ' + dmy(from) : '');

/** Why the button is grey, '' when it works. */
export function saveWhy(from: ISODate | '', rows: RankRow[]): string {
  if (!from) return 'Λείπει: Ισχύουν από';
  return answeredRows(rows).length ? '' : 'Διάλεξε νέο βαθμό σε έναν τουλάχιστον';
}

/** True while «Δεν το χρειάζομαι» has something to close. */
export const canSwitchOff = (settings: Settings): boolean => !settings.rankAsk?.off;

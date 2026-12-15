// Rows, filters and counts of the tab «Κινήσεις» of «Καταστάσεις».
// Purpose: `moveItems` (one row per secondment, own move reason, planned move and recent exit from the strength),
//   `phaseOf` filters, `phaseCounts` and the words of a row.
// Does NOT: read the store, draw anything or write a command (ui/MovesTab.tsx does). It invents no status type: a
//   «Μετακίνηση» item does not exist in the data model, so only the data below is listed.
// Owner layer: renderer/widgets/moves-list. Why: the secondment and the own move reasons left «Ιατρικά» (PR 2.32,
//   M-15) and need a home; the rules are pure so they are tested without rendering.
// Covering test: test/pr232-moves-tab.test.ts.
import { addDays } from '../../../../shared/dates';
import type { AppState, Person, Status } from '../../../../shared/domain';
import { openStay } from '../../../../shared/mode';
import { personMap } from '../../../../shared/rules';

/** The three filters of the tab: in force now, starting later, ended (or left) in the last {@link PAST_DAYS} days. */
export type MovePhase = 'now' | 'next' | 'past';

/** How far back an ended move or an exit is still listed under «Έληξαν». */
export const PAST_DAYS = 60;
/** An exit from the strength is «Τώρα» for this many days after the day he left, then «Έληξαν». */
export const RECENT_OUT_DAYS = 14;

/** What a row can do: `move` = «Επιστροφή…» opens the move window (a move that keeps him in the strength), `end` = ends the APS status. */
export type MoveBack = 'move' | 'end';

/** One row of the tab. */
export interface MoveItem {
  key: string;
  pid: number;
  /** «Απόσπαση», the own reason (e.g. «ΣΧΟΛΕΙΟ»), the reason of a planned move or «Εκτός δύναμης». */
  word: string;
  /** Where / why, may be empty. */
  detail: string;
  /** ISODate. */
  from: string;
  /** ISODate; '' = no end (open, or an exit that has one day). */
  to: string;
  phase: MovePhase;
  /** The status that «Επιστροφή…» ends; missing = no button. */
  back?: MoveBack;
  /** The APS status of the row (`back` and «Άλλαξε»); missing for a planned move or an exit. */
  sid?: string;
  /** «Άλλαξε» (`StatusFixDialog`): a plain secondment, as «Ιατρικά» offered it before PR 2.32; an own move reason has none (main #463). */
  fix?: boolean;
}

const join = (xs: (string | undefined)[]) => xs.filter(Boolean).join(' · ');

/** The phase of a status that lasts from `from` to `to` (or has no end), or null when it ended too long ago. */
function statusPhase(s: Pick<Status, 'from' | 'to' | 'open'>, today: string): MovePhase | null {
  if (s.from > today) return 'next';
  if (s.open || s.to >= today) return 'now';
  return s.to >= addDays(today, -PAST_DAYS) ? 'past' : null;
}

const statusItem = (state: Pick<AppState, 'statuses'>, p: Person, s: Status, today: string): MoveItem | null => {
  const phase = statusPhase(s, today);
  if (!phase) return null;
  const item: MoveItem = {
    key: 's' + s.id,
    pid: s.pid,
    word: s.kind?.trim() || 'Απόσπαση',
    detail: s.note || '',
    from: s.from,
    to: s.open ? '' : s.to,
    phase,
    sid: s.id,
    fix: !s.kind?.trim(),
  };
  if (phase === 'now') item.back = openStay(state, p)?.st.id === s.id ? 'move' : 'end';
  return item;
};

const exitItem = (p: Person, today: string): MoveItem | null => {
  if (p.active || !p.outOn || p.outOn > today) return null;
  if (p.outOn < addDays(today, -PAST_DAYS)) return null;
  const last = [...(p.moves || [])].reverse().find((m) => m.dir === 'out' && m.on === p.outOn);
  return {
    key: 'o' + p.id,
    pid: p.id,
    word: 'Εκτός δύναμης',
    detail: join([p.outWhy || last?.why, p.outTo || last?.where]),
    from: p.outOn,
    to: '',
    phase: p.outOn >= addDays(today, -RECENT_OUT_DAYS) ? 'now' : 'past',
  };
};

const plannedItems = (p: Person, today: string): MoveItem[] =>
  (p.moves || [])
    .filter((m) => !m.done && m.dir === 'out' && m.on > today)
    .map((m) => ({
      key: 'm' + p.id + '|' + m.id,
      pid: p.id,
      word: m.why,
      detail: m.where || '',
      from: m.on,
      to: m.back || '',
      phase: 'next' as const,
    }));

const order = (a: MoveItem, b: MoveItem): number =>
  a.phase === 'next'
    ? a.from.localeCompare(b.from)
    : (b.to || b.from).localeCompare(a.to || a.from) || b.from.localeCompare(a.from);

/**
 * Every row of the tab, sorted inside each phase (later first; the ones that start later: soonest first).
 * @param state - app state (statuses and people)
 * @param today - ISODate, app time
 * @returns APS statuses (secondment and own move reasons, any kind), planned moves out of the strength and the men who
 *   left the strength in the last {@link PAST_DAYS} days; people who are not in the list are skipped
 * @decision Michael 15/12 (PR 2.32, M-15)
 */
export function moveItems(state: Pick<AppState, 'statuses' | 'people'>, today: string): MoveItem[] {
  const pm = personMap(state.people);
  const fromStatus = state.statuses.flatMap((s) => {
    const p = s.type === 'APS' ? pm.get(s.pid) : undefined;
    const item = p && statusItem(state, p, s, today);
    return item ? [item] : [];
  });
  const fromPeople = state.people.flatMap((p) => {
    const gone = exitItem(p, today);
    return [...(gone ? [gone] : []), ...plannedItems(p, today)];
  });
  return [...fromStatus, ...fromPeople].sort(order);
}

/** The rows of one filter. */
export const inPhase = (items: MoveItem[], phase: MovePhase): MoveItem[] => items.filter((x) => x.phase === phase);

/** The numbers on the three filters. */
export const phaseCounts = (items: MoveItem[]): Record<MovePhase, number> => ({
  now: inPhase(items, 'now').length,
  next: inPhase(items, 'next').length,
  past: inPhase(items, 'past').length,
});

/** The filters in display order, with their labels. */
export const PHASES: { value: MovePhase; label: string }[] = [
  { value: 'now', label: 'Τώρα' },
  { value: 'next', label: 'Μελλοντικές' },
  { value: 'past', label: 'Έληξαν' },
];

/** The text of an empty filter. */
export const emptyText = (phase: MovePhase): string =>
  phase === 'now'
    ? 'Καμία κίνηση τώρα.'
    : phase === 'next'
      ? 'Καμία κίνηση που ξεκινά αργότερα.'
      : 'Τίποτα δεν έληξε τις τελευταίες ' + PAST_DAYS + ' μέρες.';

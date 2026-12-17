// The three rules of the findings strip that read the state of one office: empty seats tomorrow, a room above the mean (per man),
// people with no duty for many days.
//
// Purpose: `emptyTomorrow`, `roomMean`, `noDuty` (each: state, today, numbers in force → findings, none when it holds
//   nothing) and `stateFindings` (the one the worker is asked for).
// Does NOT: hide a finding or sort (the screen does: findingsView.ts), judge a measure or an office (findingsMore.ts) or
//   count seats a second way: the empty seats are the `postsOn` seats with nobody in `guards`, as «Θέσεις» and «Σήμερα»
//   count them; the duties of a room are the rows of the source «Υπηρεσίες» that the engine counts.
// Owner layer: core/analytics (pure: no fs, no Electron, no React). It imports the engine (query.ts), so only the worker and
//   tests import this file; the command handlers never do.
// Why: a finding must be the same number the user sees on the screens it links to. Every rule is a pure function of the
//   state, the day and its numbers, so each has a test on fixed days.
// Covering test: test/analytics-findings.test.ts.
import { addDays, daysBetween, dm, type ISODate } from '../lib/dates';
import { postsOn } from '../duty/posts';
import { noDutySet } from '../duty/whoDoes';
import { statusesOn } from '../duty/statuses';
import type { Person } from '../model/person';
import { roomName, roomsOn } from '../model/roomNames';
import type { AppState } from '../model/state';
import { notYet } from '../people/leaving';
import { isAway, live } from '../people/kinds';
import { blockName } from '../reports/rowInfo';
import { dayWords, plural, type Finding, type StateRule } from './findingTypes';
import { runQuery } from './query';
import type { RuleSet } from './ruleDefs';

const MAX_ROOMS = 3;
const MAX_NAMES = 4;
const LOOK_BACK = 400;

/** «Αύριο, Τετ 16/12, μένουν 3 κενές θέσεις: Φρουρά 2, Θαλαμοφύλακες 1.» (tomorrow = the day after `today`). */
export function emptyTomorrow(s: AppState, today: ISODate, set: RuleSet): Finding[] {
  const day = addDays(today, 1);
  const have = s.guards[day] || {};
  const empty = postsOn(s.settings, day).filter((p) => !have[p.k]);
  if (empty.length === 0 || empty.length < Math.max(1, set.num)) return [];
  const by = new Map<string, number>();
  for (const p of empty) {
    const name = blockName(s, p.block) || 'Άλλη υπηρεσία';
    by.set(name, (by.get(name) ?? 0) + 1);
  }
  const bars = [...by].map(([label, value]) => ({ label, value }));
  const list = bars.map((b) => b.label + ' ' + b.value).join(', ');
  return [
    {
      rule: 'emptyTomorrow',
      key: 'emptyTomorrow:' + day,
      sig: String(empty.length) + ':' + list,
      tone: set.tone,
      sentence:
        'Αύριο, ' +
        dayWords(day) +
        ', ' +
        (empty.length === 1 ? 'μένει 1 κενή θέση' : 'μένουν ' + empty.length + ' κενές θέσεις') +
        ': ' +
        list +
        '.',
      bars,
      unit: 'κενές θέσεις',
      act: { t: 'guard', day },
      actLabel: 'Συμπλήρωσε τώρα ›',
      why: {
        rule:
          'Δείχνει όταν αύριο μένουν τουλάχιστον ' +
          plural(Math.max(1, set.num), 'κενή θέση', 'κενές θέσεις') +
          ' στις υπηρεσίες.',
        lines: ['Αύριο: ' + dm(day), 'Κενές θέσεις: ' + empty.length, 'Όριο για να φανεί: ' + Math.max(1, set.num)],
      },
    },
  ];
}

const monthStart = (d: ISODate): ISODate => d.slice(0, 8) + '01';

/** A number with one decimal and a decimal comma, as the sentences write it («3,7»; `toLocaleString` may lack Greek data). */
const comma1 = (n: number): string => n.toFixed(1).replace('.', ',');

/**
 * A room that did more duties PER MAN than the mean of the rooms by `set.num` percent, this month up to `today`.
 * The men of a room = soldiers in the strength who can do duties (no «Καμία υπηρεσία»); a room with none is skipped, so a
 * big room is not «above the mean» only because it is big. The mean is the mean of the per-man values of the rooms.
 * With 0 rooms the rule never fires. At most 3 rooms, the highest first.
 */
export function roomMean(s: AppState, today: ISODate, set: RuleSet): Finding[] {
  if (!roomsOn(s.settings)) return [];
  const range = { from: monthStart(today), to: today };
  const r = runQuery(s, {
    source: 'duties',
    range,
    filters: [{ op: 'is', field: 'filled', value: true }],
    by: [{ field: 'room' }],
    measure: { kind: 'count' },
  });
  if (!r.ok) return [];
  const men = new Map<number, number>();
  for (const p of s.people)
    if (p.active && p.room != null && !notYet(p, today) && !noDutySet(s, p.id))
      men.set(p.room, (men.get(p.room) ?? 0) + 1);
  const count = new Map(r.rows.map((k, i) => [+k.key, { n: r.rowTotals[i], who: r.who[i].flat() }]));
  const rows = [...men]
    .sort((a, b) => a[0] - b[0])
    .map(([room, m]) => {
      const n = count.get(room)?.n ?? 0;
      return { room, n, men: m, per: n / m, who: count.get(room)?.who ?? [] };
    });
  if (rows.length < 2) return [];
  const mean = rows.reduce((t, x) => t + x.per, 0) / rows.length;
  const mean1 = Math.round(mean * 10) / 10;
  const span = dm(range.from) + ' ως ' + dm(range.to);
  const round1 = (n: number): number => Math.round(n * 10) / 10;
  const bars = (top: number) =>
    rows.map((x) => ({ label: roomName(s.settings, x.room), value: round1(x.per), mark: x.room === top }));
  return rows
    .filter((x) => x.per >= mean * (1 + set.num / 100) && round1(x.per) > mean1)
    .sort((a, b) => b.per - a.per || a.room - b.room)
    .slice(0, MAX_ROOMS)
    .map((x): Finding => {
      const name = roomName(s.settings, x.room);
      return {
        rule: 'roomMean',
        key: 'roomMean:' + x.room,
        sig: round1(x.per) + ':' + mean1,
        tone: set.tone,
        sentence:
          'Ο θάλαμος ' +
          name +
          ' έκανε ' +
          comma1(x.per) +
          ' υπηρεσίες ανά άτομο, ο μέσος όρος των θαλάμων είναι ' +
          comma1(mean) +
          '.',
        bars: bars(x.room),
        mean: mean1,
        unit: 'υπηρεσίες ανά άτομο',
        who: [...new Set(x.who)],
        act: { t: 'who' },
        actLabel: 'Ποιοι είναι ›',
        why: {
          rule:
            'Δείχνει όταν ένας θάλαμος κάνει περισσότερες υπηρεσίες ανά άτομο από τον μέσο όρο των θαλάμων κατά ' +
            set.num +
            '% ή παραπάνω.',
          lines: [
            'Περίοδος: ' + span + ' (ο μήνας ως σήμερα)',
            'Θάλαμοι που μετρούν: ' + rows.length,
            'Μέσος όρος: ' + comma1(mean) + ' υπηρεσίες ανά άτομο',
            name + ': ' + x.n + ' υπηρεσίες σε ' + x.men + ' άτομα (' + comma1(x.per) + ' ανά άτομο)',
          ],
        },
      };
    });
}

/** The last day (up to `today`) each person has a duty, from the seats and from the duties with no seat. */
function lastDuties(s: AppState, today: ISODate): Map<number, ISODate> {
  const last = new Map<number, ISODate>();
  const put = (pid: number, d: ISODate): void => {
    if (d <= today && (last.get(pid) ?? '') < d) last.set(pid, d);
  };
  for (const d of Object.keys(s.guards))
    for (const pid of Object.values(s.guards[d])) if (pid != null && pid > 0) put(pid, d);
  for (const d of Object.keys(s.dutyLog)) for (const x of s.dutyLog[d]) put(x.pid, d);
  return last;
}

/** True when he is not away on at least one of `days` (so «no duty» is not only because he was away). */
function presentOnce(s: AppState, p: Person, days: ISODate[]): boolean {
  const st = live(s);
  return days.some((d) => !statusesOn(st, p.id, d).some((x) => isAway(x, s.settings.lists)));
}
const hasSkip = (p: Person, today: ISODate): boolean => (p.skips ?? []).some((k) => k.from <= today && k.to >= today);

/**
 * Soldiers in the strength with no duty in the last `set.days` days (today included): not new in those days, present at
 * least one of them, with no «Καμία υπηρεσία» and no exception today. The sentence names up to 4 of them.
 */
export function noDuty(s: AppState, today: ISODate, set: RuleSet): Finding[] {
  const n = Math.max(1, set.days);
  const from = addDays(today, 1 - n);
  const days = Array.from({ length: n }, (_, i) => addDays(from, i));
  const last = lastDuties(s, today);
  const rows = s.people
    .filter((p) => p.active && !notYet(p, from) && !noDutySet(s, p.id) && !hasSkip(p, today))
    .filter((p) => (last.get(p.id) ?? '') < from)
    .filter((p) => presentOnce(s, p, days))
    .map((p) => ({ p, last: last.get(p.id), gap: last.get(p.id) ? daysSince(last.get(p.id) as ISODate, today) : null }))
    .sort((a, b) => (b.gap ?? LOOK_BACK) - (a.gap ?? LOOK_BACK) || a.p.id - b.p.id);
  if (rows.length === 0 || rows.length < Math.max(1, set.num)) return [];
  const line = (x: (typeof rows)[number]): string =>
    (x.p.last + ' ' + (x.p.first ? x.p.first.charAt(0) + '.' : '')).trim() +
    ' (' +
    (x.gap == null ? 'καμία ακόμα' : x.gap + ' μέρες') +
    ')';
  const more = rows.length - MAX_NAMES;
  return [
    {
      rule: 'noDuty',
      key: 'noDuty',
      sig: String(rows.length),
      tone: set.tone,
      sentence:
        rows.length === 1
          ? '1 στρατιώτης δεν έχει κάνει υπηρεσία εδώ και ' + n + '+ μέρες.'
          : rows.length + ' στρατιώτες δεν έχουν κάνει υπηρεσία εδώ και ' + n + '+ μέρες.',
      lines: [...rows.slice(0, MAX_NAMES).map(line), ...(more > 0 ? ['και ' + more + ' ακόμα'] : [])],
      who: rows.map((x) => 'p:' + x.p.id),
      act: { t: 'who' },
      actLabel: 'Ποιοι είναι ›',
      why: {
        rule: 'Δείχνει στρατιώτες που είναι στη δύναμη και δεν έχουν υπηρεσία τις τελευταίες ' + n + ' μέρες.',
        lines: [
          'Περίοδος: ' + dm(from) + ' ως ' + dm(today),
          'Δεν μετρούν όσοι είναι απόντες όλες αυτές τις μέρες, μπήκαν μέσα σε αυτές, έχουν «Καμία υπηρεσία» ή εξαίρεση σήμερα.',
          'Στρατιώτες: ' + rows.length,
        ],
      },
    },
  ];
}
/** Whole days from `a` to `b` (`daysBetween` counts both ends). */
const daysSince = (a: ISODate, b: ISODate): number => daysBetween(a, b) - 1;

const RULES: Record<StateRule, (s: AppState, today: ISODate, set: RuleSet) => Finding[]> = {
  emptyTomorrow,
  roomMean,
  noDuty,
};
/** The findings of one state rule; a rule that is off has none. */
export const stateFindings = (rule: StateRule, s: AppState, today: ISODate, set: RuleSet): Finding[] =>
  set.on ? RULES[rule](s, today, set) : [];

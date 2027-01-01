// The jobs of «Σήμερα» about the day itself: today's guard, the weekend papers, yesterday's papers and the holiday exits.
// Purpose: `guardGapToday` counts the empty seats of today's guard that have not started; `dayJobs` makes the jobs from
//   it and from the made papers (P-096 P-263 P-174 a, P-207 a, P-259 a, P-129).
// Does NOT: fill a seat (the button opens «Θέσεις»), write a paper or read the store (the screen passes the pieces).
// Owner layer: renderer/pages/today. Why: on a Friday with 16 empty seats «Σήμερα» asked for tomorrow's seats only, and
//   after 30 men left the strength nothing said that today's guard had 8 empty seats.
// Covering test: test/pr29-today-jobs.test.ts.
import { coversDay, dutyStartOf, type AppState } from '../../../../shared/domain';
import { addDays, dm, dow, parseD, type ISODate } from '../../../../shared/dates';
import { live } from '../../../../shared/ranks';
import { dutyMin, holOf, postSpan, postsOn } from '../../../../shared/rules';
import { cadreDutyGaps } from '../../../../shared/reminders';
import { HK } from '../../../../shared/unit';
import { missedDay, type MadeDays } from '../../../../core/forms/madeDays';
import { paperOf, type PaperRec } from '../../../../core/forms/paperState';
import type { Nav } from '../../../shared/model';
import { isShown } from '../../../shared/lib/shown';
import { dueKey } from './jobOrder';
import { dutyEndedTask } from './dutyEndedTask';
import type { DutiesKept } from './dutiesKept';
import type { TodayTask } from './view';

/** «13:00» from minutes of the duty day (past 24:00 = the next morning). */
const hhmm = (m: number): string =>
  String(Math.floor((m % 1440) / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

/**
 * The empty seats of today's guard that have not started yet.
 * @param state - the app state
 * @param today - ISODate, local app time
 * @param nowMin - minutes since midnight, local time
 * @returns the count and the earliest start («HH:MM»), or `null` when every seat is filled or has started
 */
export function guardGapToday(state: AppState, today: ISODate, nowMin: number): { n: number; at: string } | null {
  const fallback = dutyMin(state.settings);
  const coming = postsOn(state.settings, today)
    .filter((p) => !state.guards[today]?.[p.k])
    .map((p) => postSpan(p).start ?? fallback)
    .filter((start) => start > nowMin);
  return coming.length ? { n: coming.length, at: hhmm(Math.min(...coming)) } : null;
}

/** What {@link dayJobs} reads. */
export interface DayJobsInput {
  state: AppState;
  today: ISODate;
  /** Minutes since midnight, local time. */
  nowMin: number;
  /** The made files of today and later (`useSourceStatus().forms`). */
  made: PaperRec[];
  /** The days the ΗΚΑΙ / Εξοδούχοι paper was made for (`boot.madeDays`). */
  madeDays?: MadeDays;
  nav: Nav;
  /** Which duties are this office's work (`dutiesKept`); missing = both. */
  keeps?: DutiesKept;
}

/** An exit list needs soldiers: a higher office with nobody of its own is never asked for one. */
const hasSoldiers = (state: AppState): boolean => state.people.some((p) => p.active);

const seats = (n: number) => n + (n === 1 ? ' κενή θέση' : ' κενές θέσεις');

/** Today's guard and today's cadre services with nobody, while they have not started. */
function todayJobs({ state, today, nowMin, nav, keeps }: DayJobsInput): TodayTask[] {
  const gap = keeps?.guard === false ? null : guardGapToday(state, today, nowMin);
  const start = dutyStartOf(state.settings);
  const asked = keeps?.cadre !== false && nowMin < dutyMin(state.settings);
  const cadre = asked ? cadreDutyGaps(state, today) : [];
  return [
    ...(gap
      ? [
          {
            key: 'guardToday',
            kind: 'seats' as const,
            title: 'Φρουρά σήμερα (' + gap.at + '): ' + seats(gap.n),
            sub: 'Η υπηρεσία ξεκινά σήμερα στις ' + gap.at + ' · συμπλήρωσέ την πριν ξεκινήσει',
            urgent: true,
            due: dueKey(today, gap.at),
            btn: 'Συμπλήρωσε',
            fn: () => nav.go('guard', { guardDate: today }),
          },
        ]
      : []),
    ...(cadre.length
      ? [
          {
            key: 'cdutyToday',
            kind: 'cduty' as const,
            title: 'Υπηρεσίες στελεχών σήμερα (' + start + ')',
            sub:
              'Χωρίς κανέναν: ' +
              cadre
                .slice(0, 4)
                .map((v) => v.name)
                .join(', ') +
              (cadre.length > 4 ? ' κ.ά.' : ''),
            urgent: true,
            due: dueKey(today, start),
            btn: 'Συμπλήρωσε',
            fn: () => nav.go('cadre', { cview: 'duty', cmonth: today.slice(0, 7), cdm: 'svc' }),
          },
        ]
      : []),
  ];
}

/** Friday: the duty paper and the exit list of Saturday and Sunday are not made yet (P-207 a). */
function weekendJob({ state, today, made, nav, keeps }: DayJobsInput): TodayTask[] {
  if (parseD(today).getDay() !== 5) return [];
  const [sat, sun] = [addDays(today, 1), addDays(today, 2)];
  const lacks = (kind: 'froura' | 'outs') => !paperOf(made, kind, sat) || !paperOf(made, kind, sun);
  // only the papers of the open screens are asked for
  const duty = keeps?.guard !== false && isShown(state.settings, 'guard') && lacks('froura');
  const outs = hasSoldiers(state) && isShown(state.settings, 'outs') && lacks('outs');
  if (!duty && !outs) return [];
  return [
    {
      key: 'weekend',
      kind: 'papers',
      title: 'Χαρτιά Σαββατοκύριακου, ' + dm(sat) + ' και ' + dm(sun),
      sub: [duty ? 'Υπηρεσίες: δεν βγήκαν' : '', outs ? 'Εξοδούχοι: δεν βγήκαν' : ''].filter(Boolean).join(' · '),
      btn: duty ? 'Άνοιξε τις Υπηρεσίες' : 'Άνοιξε τους Εξοδούχους',
      fn: () => (duty ? nav.go('guard', { guardDate: sat }) : nav.go('outs', { outDate: sat })),
    },
  ];
}

/** Yesterday's ΗΚΑΙ or exit list was never made, and the holiday exits of today (P-259 a, P-129). */
function missedJobs({ state, today, madeDays, nav }: DayJobsInput): TodayTask[] {
  const yesterday = addDays(today, -1);
  const day = dow(yesterday) + ' ' + dm(yesterday);
  const holiday = holOf(state.settings, today);
  const exitToday = live(state).some((s) => s.type === 'OUT' && !s.pending && coversDay(s, today));
  return [
    ...(missedDay(madeDays, 'hkai', yesterday)
      ? [
          {
            key: 'hkaiYesterday',
            kind: 'papers' as const,
            title: 'Χθες (' + day + ') δεν βγήκε ' + HK(),
            sub: 'Το χαρτί αυτής της μέρας λείπει από το γραφείο',
            btn: "Βγάλ' την",
            fn: () => nav.go('hkai', { hkaiDate: yesterday }),
          },
        ]
      : []),
    ...(missedDay(madeDays, 'outs', yesterday)
      ? [
          {
            key: 'outsYesterday',
            kind: 'papers' as const,
            title: 'Χθες (' + day + ') δεν βγήκαν εξοδούχοι',
            sub: 'Η λίστα εξόδου αυτής της μέρας δεν βγήκε',
            btn: 'Άνοιξε τους Εξοδούχους',
            fn: () => nav.go('outs', { outDate: yesterday }),
          },
        ]
      : []),
    ...(holiday && hasSoldiers(state) && !exitToday && !state.settings.autoOut
      ? [
          {
            key: 'holidayOuts',
            kind: 'papers' as const,
            title: 'Οι εξοδούχοι της αργίας δεν βγήκαν',
            sub: holiday + ' · η λίστα εξόδου δεν έχει γίνει ακόμα',
            urgent: true,
            btn: 'Εξοδούχοι',
            fn: () => nav.go('outs', { outDate: today }),
          },
        ]
      : []),
  ];
}

/**
 * The jobs about the day: today's guard and cadre services, the weekend papers on a Friday, yesterday's missing papers and
 * the exits of a holiday.
 * @param a - the state, the day, the made papers and the navigation
 */
export const dayJobs = (a: DayJobsInput): TodayTask[] => {
  // a job whose screen is hidden (Ρυθμίσεις › Λειτουργίες) leaves the list (main #421)
  const st = a.state.settings;
  const shown: Record<string, boolean> = {
    guardToday: isShown(st, 'guard'),
    cdutyToday: isShown(st, 'cadre', 'duty'),
    weekend: isShown(st, 'guard') || isShown(st, 'outs'),
    hkaiYesterday: isShown(st, 'hkai'),
    outsYesterday: isShown(st, 'outs'),
    holidayOuts: isShown(st, 'outs'),
  };
  return [
    ...todayJobs(a),
    ...dutyEndedTask(a.state, a.today, a.nowMin, a.nav),
    ...weekendJob(a),
    ...missedJobs(a),
  ].filter((t) => shown[t.key] !== false);
};

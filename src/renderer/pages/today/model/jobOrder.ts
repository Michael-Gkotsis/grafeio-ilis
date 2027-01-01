// The order of the jobs of «Σήμερα»: by the hour they are needed.
// Purpose: `dueKey` (a sortable moment), `noteJobDue` (the moment of a note job with an hour), `sortJobs` (stable order:
//   what is needed now first, then by day and hour; a job that can wait last of today) and `dueLabel` (the hour shown before a job).
// Does NOT: build any job (view.ts, paperTasks.ts, dayJobs.ts do) or draw anything.
// Owner layer: renderer/pages/today. Why: Michael 8/12 (M-04): «μία γραμμή ανά δουλειά, με τη σειρά της ώρας».
// Covering test: test/pr29-today-jobs.test.ts.
import { addDays, dow, type ISODate } from '../../../../shared/dates';
import type { Note } from '../../../../shared/domain';

/** A sortable moment: «2026-12-09T13:00». */
export const dueKey = (day: ISODate, hm: string): string => day + 'T' + hm;

/**
 * The `due` of a «Σημείωση με υπενθύμιση» job: the earliest hour of the notes that remind today, else nothing (needed now).
 * @param notes - the notes whose reminder has come
 * @param today - ISODate, local app time
 */
export function noteJobDue(notes: Note[], today: ISODate): { due?: string } {
  const hours = notes.filter((n) => n.rem === today && n.remAt).map((n) => n.remAt as string);
  return hours.length ? { due: dueKey(today, [...hours].sort()[0]) } : {};
}

/**
 * Stable order of the open jobs: the ones with no hour are needed now, so they come first; then by day and hour. A job
 * with `rest` and no hour comes after the hours of today.
 * @param jobs - the open jobs
 * @param today - ISODate, local app time
 */
export function sortJobs<T extends { due?: string; rest?: true }>(jobs: T[], today: ISODate): T[] {
  const now = dueKey(today, '00:00');
  return jobs
    .map((j, i) => ({ j, i, k: j.due && j.due > now ? j.due : j.rest ? dueKey(today, '23:59') : now }))
    .sort((a, b) => a.k.localeCompare(b.k) || a.i - b.i)
    .map((x) => x.j);
}

/** «13:00» for today, «αύριο 08:00» for tomorrow, «Σάβ 08:00» later; nothing for a job with no hour. */
export function dueLabel(due: string | undefined, today: ISODate): string {
  if (!due) return '';
  const day = due.slice(0, 10) as ISODate;
  const hm = due.slice(11, 16);
  if (day <= today) return day < today ? '' : hm;
  return (day === addDays(today, 1) ? 'αύριο' : dow(day)) + ' ' + hm;
}

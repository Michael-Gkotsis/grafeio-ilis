// The list of backup files, and the rule that decides which of them to delete.
//
// Purpose: `BackupInfo`, `listBackups` (read `data/backups`) and `backupsToDelete` (the keep/delete rule, pure).
// Does NOT: create or delete files (`Store.backup` and `Store.pruneBackups` do), or know the database.
// Owner layer: main (architecture), `shared/db`.
// Why: split out of src/main/db.ts. The file name format `ilh_YYYY-MM-DD_*.db` is a FROZEN contract: users upgrade in
//   place and their old backups must still be listed.
// Covering test: test/cases.test.ts (`backupsToDelete`), test/db.test.ts (`listBackups`).
import fs from 'fs';
import path from 'path';
import { daysBetween } from '../../../shared/dates';
import type { BackupInfo } from '../../../shared/ipc/backups';

export type { BackupInfo };

/** The label of the daily copy (`Store.backup('ημερήσιο')`); the rule «one a day» counts only these files. */
export const DAILY_LABEL = 'ημερήσιο';

/**
 * The hour of a backup, from its name `ilh_YYYY-MM-DD_HHMMSS_<label>.db`.
 * @returns 'HH:MM', or undefined for an old name without an hour
 */
export function backupTime(name: string): string | undefined {
  const m = /^ilh_\d{4}-\d{2}-\d{2}_(\d{2})(\d{2})\d{2}(?:_|\.db$)/.exec(name);
  return m ? m[1] + ':' + m[2] : undefined;
}

/** The stamp `YYYY-MM-DD_HHMMSS` of a backup name (names sort by it); the day alone for a name without an hour. */
export const backupStamp = (name: string): string =>
  /^ilh_(\d{4}-\d{2}-\d{2}_\d{6})/.exec(name)?.[1] ?? name.slice(4, 14);

/**
 * Lists the backups of a folder, newest first.
 *
 * @param dir The backups folder. A missing folder gives an empty list. Files that do not match the name format are
 *   ignored.
 */
export function listBackups(dir: string): BackupInfo[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^ilh_\d{4}-\d{2}-\d{2}_.*\.db$/.test(f))
    .sort()
    .reverse()
    .map((f) => ({
      name: f,
      day: f.slice(4, 14),
      ...(backupTime(f) ? { time: backupTime(f) } : {}),
      label: f.replace(/^ilh_\d{4}-\d{2}-\d{2}_\d+_?/, '').replace(/\.db$/, ''),
      size: fs.statSync(path.join(dir, f)).size,
    }));
}

/**
 * Pure function so a test can check it: which backups to delete.
 *
 * @param names File names, newest first.
 * @param now ISODate of today (local time).
 * @returns The names to delete. The rule keeps every backup of the last 14 days, one per week for 8 more weeks, and
 *   one per month after that.
 */
export function backupsToDelete(names: string[], now: string): string[] {
  const del: string[] = [];
  const weeks = new Set<number>();
  const months = new Set<string>();
  for (const f of [...names].sort().reverse()) {
    const day = f.slice(4, 14);
    const age = daysBetween(day, now) - 1;
    if (age < 14) continue;
    const week = Math.floor(age / 7);
    if (age < 14 + 56) {
      if (!weeks.has(week)) {
        weeks.add(week);
        continue;
      }
      del.push(f);
      continue;
    }
    const m = day.slice(0, 7);
    if (!months.has(m)) {
      months.add(m);
      continue;
    }
    del.push(f);
  }
  return del;
}

/**
 * Is a new daily copy due (P-232)? Only the files `_ημερήσιο.db` of the day count: a copy that was brought in, kept before a
 * restore or put on a USB is not a daily one, and a copy made with a wrong clock has another day.
 * A new one is also due when the newest daily copy of the day was made before the last restore, or is under half the
 * size of the live data (it holds the data of before an import).
 * @param list the backups, as `listBackups` gives them
 * @param today ISODate, local time
 * @param live the size in bytes of the live database (0 = unknown) and the stamp of the last restore (`YYYY-MM-DD_HHMMSS`)
 */
export function dailyDue(list: BackupInfo[], today: string, live: { size: number; restoredAt?: string }): boolean {
  const newest = list
    .filter((b) => b.day === today && b.label === DAILY_LABEL)
    .map((b) => ({ stamp: backupStamp(b.name), size: b.size }))
    .sort((a, b) => (a.stamp < b.stamp ? 1 : -1))[0];
  if (!newest) return true;
  if (live.restoredAt && newest.stamp < live.restoredAt) return true;
  return live.size > 0 && newest.size * 2 < live.size;
}

/**
 * What a restore of a backup loses: the actions of the history after it, and the days they were done on. These are the
 * rows of `audit` of a later day, or of the same day with a later hour. The automatic rows (`source` 'auto', for example
 * the expiry of a leave) are not actions of the user.
 * @param time 'HH:MM' of the copy; without it every row of the day counts
 * @returns `days` = how many different days have such rows (not the days that went by), `actions` = the rows
 */
export function lossAfter(
  audit: { day: string; at: string; source: string }[],
  day: string,
  time = '',
): { days: number; actions: number } {
  const rows = audit.filter((a) => a.source !== 'auto' && (a.day > day || (a.day === day && a.at > time)));
  return { days: new Set(rows.map((a) => a.day)).size, actions: rows.length };
}

/** The label of a copy that was brought in from a file (`importBackup`); a number is added when the name exists. */
export const IMPORT_LABEL = 'από-αρχείο';

const two = (n: number) => String(n).padStart(2, '0');

/**
 * The name in `data/backups` of a file brought in from outside (P-225): the day and the hour of the file itself, never
 * the moment of the import, because the day and the hour are what the user reads in the list.
 * @param srcName the file name of the source; when it is `ilh_YYYY-MM-DD_HHMMSS_*` its own stamp is used
 * @param mtime the modification time of the source, used for any other name (local time)
 * @param exists tells when a name is taken: `-2`, `-3`... is added to the label then
 */
export function importName(srcName: string, mtime: Date, exists: (name: string) => boolean): string {
  const own = /^ilh_(\d{4}-\d{2}-\d{2}_\d{6})/.exec(srcName)?.[1];
  const stamp =
    own ??
    `${mtime.getFullYear()}-${two(mtime.getMonth() + 1)}-${two(mtime.getDate())}_` +
      two(mtime.getHours()) +
      two(mtime.getMinutes()) +
      two(mtime.getSeconds());
  const first = `ilh_${stamp}_${IMPORT_LABEL}.db`;
  if (!exists(first)) return first;
  for (let n = 2; ; n++) {
    const next = `ilh_${stamp}_${IMPORT_LABEL}-${n}.db`;
    if (!exists(next)) return next;
  }
}

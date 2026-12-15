// The backups part of the IPC contract: the list line, the restore plan and the «restored from» mark.
//
// Purpose: `BackupInfo` (a file of `data/backups`), `RestoredFrom` (what main keeps in meta.json before the relaunch of a
//   restore), `RestorePlan` (what a restore loses) and `BackupsApi` (`restorePlan`, `restoreSeen`), part of `Api`.
// Does NOT: read or write a backup (src/main/features/backups does) or decide the texts (renderer settings model).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit. The file names `ilh_YYYY-MM-DD_HHMMSS_<label>.db` stay frozen.
// Covering test: test/backups-restore.test.ts, test/ipc-contract.test.ts.
import type { Fail } from './results';

/** One backup file in `data/backups`. `time` ('HH:MM') comes from the file name; an old name without it has none. */
export interface BackupInfo {
  name: string;
  day: string;
  time?: string;
  label: string;
  size: number;
}

/**
 * Written to meta.json (optional, additive) just before the relaunch of a restore. `day` / `time` are those of the
 * copy; `at` = the moment of the restore as `YYYY-MM-DD_HHMMSS` (the form of a backup name); `held` = the first start
 * after the restore already kept the papers of today from being written again.
 */
export interface RestoredFrom {
  name: string;
  day: string;
  time: string;
  at: string;
  held?: boolean;
}

/** What a restore of a copy loses: the actions of the history after it, and the number of days they were done on. */
export interface RestorePlan {
  days: number;
  actions: number;
}

export interface BackupsApi {
  /** What the restore of the backup `name` would lose. */
  restorePlan(name: string): Promise<({ ok: true } & RestorePlan) | Fail>;
  /** «Κλείσε» of the note on «Σήμερα»: the mark `restoredFrom` leaves meta.json. */
  restoreSeen(): Promise<void>;
  /** A folder for ONE export (P-173, PR 2.27): the picker saves nothing; null = cancelled or the folder takes no file. */
  dirPick(from?: string): Promise<string | null>;
}

// The «Σήμερα» job «Στείλε στη Μονάδα» and the lines of the card «Προς τη Μονάδα».
//
// Purpose: `orgTask` (a job when nothing went out for more than `remindDays` days), `sentLine` (the card text).
// Does NOT: send (features/org-send) or read the org file. A company with no parent gets no job and no card.
// Owner layer: renderer/pages/today. Why: view.ts is at its size limit; Office levels PR 1.3.
// Covering test: test/levels-screens.test.ts.
import { dmy, type ISODate } from '../../../../core/lib/dates';
import { freshness, type OrgFile } from '../../../../core/org';
import { sendButton } from '../../../features/org-send';
import type { TodayTask } from './view';

/** «Δεν έχεις στείλει ακόμα.» or «Τελευταίο πακέτο: 05/12/2026 09:30 (4 μέρες πριν).» */
export function sentLine(sentAt: string | undefined, today: ISODate): string {
  if (!sentAt) return 'Δεν έχεις στείλει ακόμα.';
  const f = freshness(sentAt, today, 0);
  const ago = f.ok ? 'σήμερα' : f.late === 1 ? '1 μέρα πριν' : f.late + ' μέρες πριν';
  return 'Τελευταίο πακέτο: ' + dmy(sentAt.slice(0, 10)) + ' ' + sentAt.slice(11, 16) + ' (' + ago + ').';
}

/** The job: none without a parent, or when the last package is not older than `remindDays`. */
export function orgTask(
  org: OrgFile | null,
  sentAt: string | undefined,
  today: ISODate,
  send: () => void,
): TodayTask[] {
  if (!org?.parent) return [];
  const f = freshness(sentAt, today, org.remindDays);
  if (f.ok) return [];
  const to = org.parent.level === 'brigade' ? 'στην Ταξιαρχία' : 'στη Μονάδα';
  return [
    {
      key: 'orgSend',
      title:
        f.late < 0
          ? 'Δεν έχεις στείλει ακόμα ' + to
          : 'Έχεις να στείλεις ' + to + ' ' + f.late + (f.late === 1 ? ' μέρα' : ' μέρες'),
      sub: 'Το πακέτο έχει τα στοιχεία σου· το γραφείο πάνω από εσένα τα βλέπει μόνο όταν το στείλεις',
      btn: sendButton(org.parent.level),
      fn: send,
    },
  ];
}

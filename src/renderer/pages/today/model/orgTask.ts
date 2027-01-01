// The «Σήμερα» job «Στείλε στη Μονάδα» and the lines of the card «Προς τη Μονάδα».
//
// Purpose: `orgTask` (a job when nothing went out for more than `remindDays` days), `sentLine` (the card text).
// Does NOT: send (features/org-send) or read the org file. A company with no parent gets no job and no card.
// Owner layer: renderer/pages/today. Why: view.ts is at its size limit; Office levels PR 1.3.
// Covering test: test/levels-screens.test.ts.
import { dmy, type ISODate } from '../../../../core/lib/dates';
import {
  aboveWord,
  autoWorks,
  cardLine,
  freshness,
  isMainDesk,
  sentCovered,
  tierRow,
  type NextPack,
  type OrgFile,
} from '../../../../core/org';
import { sendButton } from '../../../features/org-send';
import type { TodayTask } from './view';

/** «Δεν έχεις στείλει ακόμα.» or «Τελευταίο πακέτο: 05/12/2026 09:30 (4 μέρες πριν).» */
export function sentLine(sentAt: string | undefined, today: ISODate): string {
  if (!sentAt) return 'Δεν έχεις στείλει ακόμα.';
  const f = freshness(sentAt, today, 0);
  const ago = f.ok ? 'σήμερα' : f.late === 1 ? '1 μέρα πριν' : f.late + ' μέρες πριν';
  return 'Τελευταίο πακέτο: ' + dmy(sentAt.slice(0, 10)) + ' ' + sentAt.slice(11, 16) + ' (' + ago + ').';
}

/**
 * The office whose «Προς τη Μονάδα» card and job «Στείλε…» «Σήμερα» draws: none while a child office is shown read only, and none on a PC
 * that is not the main desk (main refuses the send, L3.1a).
 */
export const sendOrgOf = (org: OrgFile | null, readOnly: boolean): OrgFile | null =>
  readOnly || (org && !isMainDesk(org)) ? null : org;

/** The job: none without a parent, or when the last package is not older than `remindDays`. */
export function orgTask(
  org: OrgFile | null,
  sentAt: string | undefined,
  today: ISODate,
  send: () => void,
  stopped = false,
): TodayTask[] {
  if (!org?.parent || (!stopped && autoWorks(org, today))) return [];
  const f = freshness(sentAt, today, org.remindDays);
  if (f.ok) return [];
  const to = tierRow(org.parent).at;
  return [
    {
      key: 'orgSend',
      kind: 'offices',
      title:
        f.late < 0
          ? 'Δεν έχεις στείλει ακόμα ' + to
          : 'Έχεις να στείλεις ' + to + ' ' + f.late + (f.late === 1 ? ' μέρα' : ' μέρες'),
      sub: 'Το πακέτο έχει τα στοιχεία σου· το γραφείο πάνω από εσένα τα βλέπει μόνο όταν το στείλεις',
      btn: sendButton(org.parent),
      fn: send,
    },
  ];
}

/** The card «Προς τη Μονάδα»: `line` = what waits to go, `last` = the last package (with a chip once the office above answered or not). */
export interface CardWords {
  line: string;
  last: { text: string; chip?: { tone: 'ok' | 'warn'; text: string } } | null;
}

/**
 * The three states of the card (L2.8, mockup 7): changes waiting + a confirmed last package, the same with a last package not
 * answered yet, a full package next (no last line: the reason says it). With no `next` yet (it loads after the first paint) or
 * with no office above the old line of `sentLine` is the only text.
 */
export function cardWords(org: OrgFile, next: NextPack | null, sentAt: string | undefined, today: ISODate): CardWords {
  const parent = org.parent;
  if (!parent || !next) return { line: sentLine(sentAt, today), last: null };
  const line = cardLine(next, parent);
  if (next.kind === 'full') return { line, last: null };
  if (!sentAt) return { line, last: { text: 'Δεν έχεις στείλει ακόμα.' } };
  const covered = sentCovered(org);
  const who = aboveWord(parent);
  return {
    line,
    last: {
      text: 'Τελευταίο πακέτο: ' + dmy(sentAt.slice(0, 10)).slice(0, 5) + ' ' + sentAt.slice(11, 16) + ' ·',
      chip: covered
        ? { tone: 'ok', text: who + ' το πήρε\u00a0✓' }
        : { tone: 'warn', text: who + ' δεν απάντησε ακόμα' },
    },
  };
}

/** The job of a desk that is not the main one when the main desk wrote it a full database (L3.3c): the button opens «Ανταλλαγή». */
export function deskFullTask(needFull: boolean, open: () => void): TodayTask[] {
  if (!needFull) return [];
  return [
    {
      key: 'deskFull',
      kind: 'offices',
      title: 'Πάρε την πλήρη βάση από το κύριο γραφείο',
      sub: 'Το κύριο γραφείο έγραψε πλήρη βάση για αυτόν τον υπολογιστή· χωρίς αυτήν οι αλλαγές δεν ταιριάζουν',
      btn: 'Άνοιξε την Ανταλλαγή',
      fn: open,
    },
  ];
}

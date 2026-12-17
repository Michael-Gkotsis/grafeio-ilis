// The next package of an office, and the words about it (L2.8).
//
// Purpose: `nextOf` (what the next send will do: full with the reason, or changes with the count), and the Greek words for it:
//   `waitCell` («4 αλλαγές από 11/12 08:05»), `nextNote` (the blue note of «Ανταλλαγή»), `cardLine` (the card «Προς τη Μονάδα»),
//   `aboveWord`.
// Does NOT: read the journal or the clock, write files or draw anything (the caller gives the numbers).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the screen must never say something the send will not do, so `nextOf` calls the same `sendPlan` that `sendPackage`
//   (main/features/org/sendPack.ts) calls, with the same inputs. The only addition is the reason 'asked': the office above asked
//   for a full package (`OrgFile.askedFull`), which `sendPlan` sees as 'first' because the answer removed `acked`.
// Covering test: test/levels-next.test.ts.
import { dm } from '../lib/dates';
import { sendPlan, type FullWhy, type SendIn } from './changes';
import { tierRow, type TierIn } from './tiers';
import type { OrgFile } from './types';

/** Why the next package is full: the reasons of `sendPlan` and the request of the office above. */
export type NextWhy = FullWhy | 'asked';

/** What the next send writes. `rows` = the changes inside, `since` = the last package sent to this office, `kb` = gzip size rounded up. */
export type NextPack =
  | { kind: 'full'; why: NextWhy }
  | { kind: 'changes'; rows: number; since: string | null; kb: number };

/** The inputs of `sendPlan` plus the numbers a screen shows. */
export interface NextIn extends SendIn {
  rows: number;
  kb: number;
}

/** What the next send of `org` writes, or null when there is no office above. */
export function nextOf(org: OrgFile, i: NextIn): NextPack | null {
  if (!org.parent) return null;
  const plan = sendPlan(i);
  if (plan.kind === 'full') return { kind: 'full', why: plan.why === 'first' && org.askedFull ? 'asked' : plan.why };
  const since = org.sent && org.sent.to === org.parent.id ? org.sent.at : null;
  return { kind: 'changes', rows: i.rows, since, kb: i.kb };
}

/** «η Μονάδα», «η Ταξιαρχία», «ο Λόχος» (the office above, as a subject); `above` = the office above, or its level. */
export const aboveWord = (above: TierIn): string => tierRow(above).the;

const changes = (n: number): string => (n === 1 ? '1 αλλαγή' : n + ' αλλαγές');
const when = (at: string): string => dm(at.slice(0, 10)) + ' ' + at.slice(11, 16);

const WHY: Record<NextWhy, string> = {
  first: 'είναι το πρώτο',
  base: 'έγινε επαναφορά αντιγράφου ή νέα ΕΣΣΟ',
  gap: 'λείπουν αλλαγές',
  size: 'οι αλλαγές είναι πολλές',
  asked: '{above} το ζήτησε',
};

/** The reason of a full package, in Greek, without a full stop («η Μονάδα το ζήτησε»). */
export const whyText = (why: NextWhy, above: TierIn): string => WHY[why].replace('{above}', aboveWord(above));

/** The cell «Περιμένουν» of the company row: «4 αλλαγές από 11/12 08:05» or «πλήρες πακέτο». */
export function waitCell(n: NextPack): string {
  if (n.kind === 'full') return 'πλήρες πακέτο';
  return n.rows === 0 ? 'τίποτα' : changes(n.rows) + (n.since ? ' από ' + when(n.since) : '');
}

/** The blue note under the table of the company. */
export function nextNote(n: NextPack, above: TierIn): string {
  if (n.kind === 'full') return 'Το επόμενο πακέτο θα είναι πλήρες: ' + whyText(n.why, above) + '.';
  if (n.rows === 0) return 'Δεν υπάρχουν νέες αλλαγές από το τελευταίο πακέτο.';
  const only = n.rows === 1 ? 'την 1 αλλαγή' : 'τις ' + n.rows + ' αλλαγές';
  return 'Το επόμενο πακέτο θα έχει μόνο ' + only + ' (περίπου ' + n.kb + ' KB).';
}

/** The first line of the card «Προς τη Μονάδα»: «12 αλλαγές από 07/12 περιμένουν να φύγουν.» */
export function cardLine(n: NextPack, above: TierIn): string {
  if (n.kind === 'full') return nextNote(n, above);
  if (n.rows === 0) return 'Δεν περιμένει καμία αλλαγή να φύγει.';
  const from = n.since ? ' από ' + dm(n.since.slice(0, 10)) : '';
  return changes(n.rows) + from + (n.rows === 1 ? ' περιμένει να φύγει.' : ' περιμένουν να φύγουν.');
}

/** Did the office above confirm the last package sent to it? `acked` of the same series reaches the position of `sent`. null = nothing was sent to it. */
export function sentCovered(org: OrgFile): boolean | null {
  const { sent, parent, acked } = org;
  if (!sent || !parent || sent.to !== parent.id) return null;
  return !!(sent.seq && acked && acked.base === sent.seq.base && acked.n >= sent.seq.n);
}

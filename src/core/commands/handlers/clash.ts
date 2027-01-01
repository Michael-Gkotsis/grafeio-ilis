// Handler: a clash of two desks (improvement 1): «Εντάξει» or the other value again.
//
// Purpose: `handleClash` runs `clashSeen` (marks the record seen) and `clashTake` (writes the covered value as a normal change
//   and marks it seen). One command = one undo.
// Does NOT: note a clash (main/shared/db/deskReview.ts does) or check which desk may change the area (main/app/deskGuard.ts
//   `clashGuard` does). A refusal is a thrown Greek error.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the covered value goes back only while the record still holds the value that covered it; after a later change the
//   user must look and change it where it is.
// Covering test: test/levels-desk-clash.test.ts.
import { clashWords } from '../../org/clashWords';
import { canTake, type DeskClash } from '../../org/deskClash';
import { recordOf, withRecord } from '../../org/deskRecord';
import { sameData } from '../../org/deskMerge';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

export const CHANGED_AGAIN = 'Αυτή η εγγραφή άλλαξε πάλι από τότε. Άνοιξέ την και άλλαξέ την εκεί.';

const json = (v: unknown): string | null => (v === undefined ? null : JSON.stringify(v));

const seen = (s: AppState, c: DeskClash): AppState => ({
  ...s,
  deskClash: (s.deskClash ?? []).map((x) => (x.id === c.id ? { ...x, seen: true as const } : x)),
});

/** The value to write back: an own field keeps the values the winning side added for other people. */
function covered(c: DeskClash): unknown {
  if (c.lose === null) return undefined;
  const lose = JSON.parse(c.lose);
  if (!c.key.startsWith('kv|ownFields|') || c.win === null) return lose;
  return { ...lose, vals: { ...JSON.parse(c.win).vals, ...lose.vals } };
}

/** Handler of `clashSeen` and `clashTake`. */
export function handleClash(s: AppState, cmd: CommandOf<'clashSeen' | 'clashTake'>): Result {
  const c = (s.deskClash ?? []).find((x) => x.id === cmd.id && !x.seen);
  if (!c) throw new Error('Δεν βρέθηκε. Ίσως το διάβασε ήδη άλλο γραφείο.');
  const words = clashWords(c, s);
  const name = [words.kind, words.what].filter(Boolean).join(' ');
  if (cmd.t === 'clashSeen')
    return { state: seen(s, c), text: `Δύο γραφεία άλλαξαν το ίδιο: «Εντάξει» (${name})`, files: [] };
  if (!canTake(c)) throw new Error('Δεν γίνεται να μπει η άλλη τιμή. Άλλαξέ την εκεί που είναι.');
  if (!sameData(json(recordOf(s, c.key)), c.win)) throw new Error(CHANGED_AGAIN);
  return {
    state: seen(withRecord(s, c.key, covered(c)), c),
    text: `Δύο γραφεία άλλαξαν το ίδιο: μπήκε η άλλη τιμή (${name}: ${words.lose})`,
    files: [],
  };
}

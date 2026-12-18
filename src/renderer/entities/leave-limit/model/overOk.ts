// «Μπορεί να περάσει το όριο»: the draft, its check and the person it makes (G1 part 3, mockup 4).
//
// Purpose: `OverOkDraft`, `overDraft` (card → texts), `overOkOf` (texts → `Person.overOk`, or the Greek reason it is not ready),
//   `withOverOk` (the card with the permission put or taken away).
// Does NOT: save (the caller runs ONE `updatePerson`) or judge a leave (core/leaves/check.ts).
// Owner layer: renderer/entities/leave-limit (pure, tested).
// Why: the same permission is given from the soldier card and from the window that blocked a leave.
// Covering test: test/leave-check-ui.test.ts, test/leave-balance-ui.test.ts.
import type { Person } from '../../../../core/model/person';

/** The boxes as texts, so a half-typed number is not lost. */
export interface OverOkDraft {
  on: boolean;
  why: string;
  /** Empty = no number («έως N μέρες πάνω» is optional). */
  days: string;
}

/** The draft of a card. */
export const overDraft = (p: Pick<Person, 'overOk'>): OverOkDraft => ({
  on: !!p.overOk,
  why: p.overOk?.why ?? '',
  days: p.overOk?.days === undefined ? '' : String(p.overOk.days),
});

/** What the permission is, or why it cannot be saved. Off = `null` (no permission). */
export function overOkOf(d: OverOkDraft): { ok: true; value: Person['overOk'] | null } | { ok: false; error: string } {
  if (!d.on) return { ok: true, value: null };
  const why = d.why.replace(/\s+/g, ' ').trim();
  if (!why) return { ok: false, error: 'Γράψε τον λόγο που του επιτρέπεις να περάσει το όριο' };
  if (d.days.trim() === '') return { ok: true, value: { why } };
  const n = Number(d.days);
  if (!Number.isInteger(n) || n < 1 || n > 365)
    return { ok: false, error: 'Οι μέρες πάνω από το όριο είναι ακέραιος αριθμός από 1 έως 365, ή άδειο' };
  return { ok: true, value: { why, days: n } };
}

/** The card with the permission put (or taken away: `null`). */
export function withOverOk(p: Person, v: Person['overOk'] | null): Person {
  const q: Person = { ...p };
  if (v) q.overOk = v;
  else delete q.overOk;
  return q;
}

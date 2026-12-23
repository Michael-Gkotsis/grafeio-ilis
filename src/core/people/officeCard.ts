// The card of a soldier as another office needs it: «Μετάθεση / Απόσπαση σε άλλο γραφείο» (L3.7).
//
// Purpose: `CARD_KEYS` (the fields of a soldier that travel with him to the other office), `CardIn` (their shape) and `cardOf`
//   (reads them from the soldier of the office he leaves; empty fields are left out).
// Does NOT: send anything, or carry what belongs to the office he leaves: room, post, role, weapon, caps, notes, seats, statuses, moves.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: the man is the same man; the new office needs his names, ΑΣΜ, rank and personal data, and decides his room and duties itself.
// Covering test: test/levels-office-move.test.ts.
import type { Person } from '../model/person';

/** The fields that travel. Order = the order of the card. */
export const CARD_KEYS = [
  'rank',
  'origin',
  'spec',
  'last',
  'first',
  'father',
  'asm',
  'phone',
  'si',
  'siCat',
  'essos',
  'serve',
  'enlist',
  'resident',
  'borderBefore',
  'leaveBefore',
  'leaveSet',
  'dischargeFix',
  'eid',
  'religion',
  'iban',
  'amka',
  'afm',
  'email',
  'relEmail',
  'blood',
  'matro',
  'resid',
  'momPhone',
  'dadPhone',
] as const;

/** One field name of `CARD_KEYS`. */
export type CardKey = (typeof CARD_KEYS)[number];

/** The data that travels: names, ΑΣΜ, rank, origin, specialty, ΕΣΣΟ, phone, personal and family fields, Σ.Ι. */
export type CardIn = Partial<Pick<Person, CardKey>> & Pick<Person, 'last' | 'first'>;

/** The card of `p`: only the fields that have a value. */
export function cardOf(p: Person): CardIn {
  const card: Record<string, unknown> = {};
  for (const k of CARD_KEYS) if (p[k] !== undefined && p[k] !== '' && p[k] !== null) card[k] = p[k];
  return card as unknown as CardIn;
}

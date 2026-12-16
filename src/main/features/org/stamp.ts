// The local time stamp 'YYYY-MM-DDTHH:MM:SS' the packages and invitations carry.
//
// Purpose: `stamp`.
// Does NOT: format a date for a screen.
// Owner layer: main (architecture), `features/org`.
// Why: ipc.ts and deskIpc.ts both need it; a file of its own keeps them from importing each other.
// Covering test: test/levels-pack.test.ts (the packages carry it).
import { nowParts, today } from '../../../shared/dates';

/** Now as local 'YYYY-MM-DDTHH:MM:SS'. */
export const stamp = (): string => {
  const n = nowParts();
  return `${today()}T${[n.h, n.mi, n.s].map((v) => String(v).padStart(2, '0')).join(':')}`;
};

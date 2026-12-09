// When this PC last wrote a package for the office above.
//
// Purpose: `loadSent`, `saveSent` (localStorage key `grafeio.orgSent`, shape `{ to, at }`).
// Does NOT: read the package files or the org file. Only this PC knows it: a copy of the data on another PC starts
//   with «δεν έχεις στείλει ακόμα».
// Owner layer: renderer/shared/lib. Why: `data/org.json` has no field for it and main is frozen for this PR; the
//   reminder is a help, not a record.
// Covering test: test/levels-screens.test.ts.
import { load, save } from './prefs';

const KEY = 'grafeio.orgSent';

/** 'YYYY-MM-DDTHH:MM' of the last package for the office `parentId`, or undefined (never, or for another parent). */
export function loadSent(parentId: string | undefined): string | undefined {
  const v = load<{ to?: string; at?: string }>(KEY, {});
  return parentId && v.to === parentId && typeof v.at === 'string' ? v.at : undefined;
}

/** Remembers the time of a package for the office `parentId`. */
export const saveSent = (parentId: string, at: string): void => save(KEY, { to: parentId, at });

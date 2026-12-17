// The numbers of the offices with no app, as a package for the office above carries them (L6.4).
//
// Purpose: `sumsOut` = the `sums.json` of every office with no app in the subtree of this office (its children and its
//   `below` entries marked `noApp`) that has a file, as the `sums` field of a package.
// Does NOT: write a package (service.ts), take sums from one (relayTake.ts), read a form (formTake.ts) or ask the office above
//   for anything: there is no answer and no queue.
// Owner layer: main (architecture), `features/org`. Takes the data folder as an argument so a test can use a temp one.
// Why: the sums are small (at most 400 days) and the same file is written again every time, so no position is kept: an
//   office above that already has them writes nothing. There is no `relayOn` gate (an older app above ignores the field).
// Covering test: test/levels-noapp-relay.test.ts.
import type { OrgFile } from '../../../core/org';
import { readSumsFile } from '../../shared/facts/sums';
import type { SumsItem } from './packWire';

/** The sums of the offices with no app below this one, in tree order; none with no office above (nobody to send them to). Never throws. */
export function sumsOut(dataDir: string, org: OrgFile): SumsItem[] {
  if (!org.parent) return [];
  const ids = [...org.children, ...(org.below ?? [])].filter((o) => o.noApp).map((o) => o.id);
  return ids.flatMap((id): SumsItem[] => {
    const file = readSumsFile(dataDir, id);
    return file ? [{ id, file }] : [];
  });
}

// The check of a copy against the fingerprint its package carries (pure).
//
// Purpose: `OfficeCheck` (what `org.json` keeps for an office below), `judgeOffice` (same / ask for a full package / stuck),
//   `readOfficeCheck`, `officeDataWords` (the words of «Ανταλλαγή»).
// Does NOT: hash or read a copy (main/shared/db/dataPrint.ts) or write the answer (`needFull` does that, core/org/answers.ts).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: never a loop. A difference after a package of changes asks for a full package; a difference that a full package still
//   has is only said, and nothing is asked again until the two are once the same.
// Covering test: test/levels-data-up.test.ts.
import { differWords, readPrint, type DataPrint } from './dataPrint';
import { AREAS, type AreaId } from './journalAreas';
import type { OfficeCheck } from './printTypes';

export type { OfficeCheck } from './printTypes';

/** `areas` = `comparePrints` (null = no verdict: nothing is kept). `full` = the package was a full one. */
export function judgeOffice(
  prev: OfficeCheck | undefined,
  mark: DataPrint,
  areas: AreaId[] | null,
  full: boolean,
  at: string,
): { check?: OfficeCheck; ask: boolean } {
  if (!areas) return { ask: false };
  if (!areas.length) return { check: { state: 'same', at, mark }, ask: false };
  const state = full || prev?.state === 'stuck' ? 'stuck' : 'differ';
  return { check: { state, at, areas, mark }, ask: state === 'differ' };
}

/** From unknown JSON (`org.json`), or undefined. Never throws. */
export function readOfficeCheck(v: unknown): OfficeCheck | undefined {
  const o = v as Partial<Record<'state' | 'at' | 'areas' | 'mark', unknown>> | null;
  if (!o || typeof o.at !== 'string') return undefined;
  if (o.state !== 'same' && o.state !== 'differ' && o.state !== 'stuck') return undefined;
  const areas = Array.isArray(o.areas)
    ? o.areas.filter((a): a is AreaId => typeof a === 'string' && Object.keys(AREAS).includes(a))
    : [];
  const mark = readPrint(o.mark);
  return { state: o.state, at: o.at, ...(areas.length && { areas }), ...(mark && { mark }) };
}

/** «ίδια δεδομένα ✓», «διαφέρουν: Υπηρεσίες», or nothing. */
export function officeDataWords(c: OfficeCheck | undefined): string | undefined {
  if (!c) return undefined;
  if (c.state === 'same') return 'ίδια δεδομένα ✓';
  const words = differWords(c.areas ?? []);
  return c.state === 'stuck' ? words + ' (και μετά το πλήρες πακέτο)' : words;
}

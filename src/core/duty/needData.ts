// The stored rule «Ζητά από τα δικά μου πεδία» of a service, read from data that may be junk.
//
// Purpose: `readNeed`.
// Does NOT: judge a person (core/duty/needRule.ts).
// Owner layer: core/duty (no fs, no Electron, no React). Why: core/duty/cadreOnly.ts and needRule.ts both read it, and they
//   may not import each other both ways.
// Covering test: test/own-fields-duty.test.ts.
import type { BlockNeed } from '../model/duty';
import type { OwnCond } from '../model/reportTypes';
import { OWN_KEY } from '../reports/ownCols';

const isCond = (c: unknown): c is OwnCond => {
  const x = c as Partial<OwnCond> | null;
  return typeof x?.k === 'string' && x.k.startsWith(OWN_KEY) && typeof x.rule?.op === 'string';
};

/** The stored rule of a service; junk never throws, and a rule with no condition is no rule. */
export function readNeed(x: unknown): BlockNeed | undefined {
  const n = x as Partial<BlockNeed> | null | undefined;
  if (!Array.isArray(n?.list)) return undefined;
  const list = n.list.filter(isCond);
  return list.length ? { list, ...(n.loose ? { loose: true as const } : {}) } : undefined;
}

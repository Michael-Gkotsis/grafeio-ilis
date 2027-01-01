// The own-field values the pooled soldiers bring to the unit's services (own fields stage 5b, pure).
//
// Purpose: `wantedOwn` (the unit's fields that a service asks for), `wantSig` (so a cache is made again when they change),
//   `pooledOwn` (the values of a company under the unit's field ids) and `ownWith` (the unit's fields with them).
// Does NOT: decide which fields are the same (core/people/ownCommon.ts) or judge a value (core/duty/needRule.ts).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: every office makes its own field ids; without the values a company soldier never gets a seat that asks for one.
//   Only the asked fields travel, to keep the pool file small.
// Covering test: test/own-fields-pool.test.ts.
import { readNeed } from '../duty/needData';
import { everyBlock } from '../model/settingsAccess';
import type { OwnField } from '../model/ownField';
import type { AppState } from '../model/state';
import { commonValue, sameField } from '../people/ownCommon';
import { OWN_KEY } from '../reports/ownCols';

/** Unit field id → joined key `p:<remapPid>` → the value as the unit's field writes it. */
export type PooledOwn = Record<string, Record<string, string>>;

/** The definitions (no values) of the unit's fields that a service of the unit asks for. */
export function wantedOwn(s: Pick<AppState, 'settings' | 'ownFields'>): OwnField[] {
  if (!s.ownFields?.length) return [];
  const asked = new Set(
    everyBlock(s.settings)
      .filter((b) => !b.gone)
      .flatMap((b) => (readNeed(b.need)?.list ?? []).map((c) => c.k)),
  );
  return s.ownFields.filter((f) => asked.has(OWN_KEY + f.id)).map((f) => ({ ...f, vals: {} }));
}

/** A text of the wanted definitions; undefined when nothing is wanted (an older cache file then stays good). */
export const wantSig = (want: readonly OwnField[]): string | undefined =>
  want.length ? JSON.stringify(want) : undefined;

/**
 * The values of a company for the wanted fields. `keys` = the company's `p:<pid>` of the pooled soldiers → the joined key.
 * @returns undefined when there is no value at all, so the pool stays as before
 */
export function pooledOwn(
  fields: readonly OwnField[] | undefined,
  want: readonly OwnField[],
  keys: ReadonlyMap<string, string>,
): PooledOwn | undefined {
  const out = want.flatMap((field): [string, Record<string, string>][] => {
    const theirs = sameField(fields ?? [], field);
    if (!theirs) return [];
    const vals = Object.entries(theirs.vals).flatMap(([key, value]) => {
      const to = keys.get(key);
      const v = to && commonValue(field, theirs, value);
      return to && v ? [[to, v] as const] : [];
    });
    return vals.length ? [[field.id, Object.fromEntries(vals)]] : [];
  });
  return out.length ? Object.fromEntries(out) : undefined;
}

/** The unit's fields with the values of the pooled soldiers; the same list when no pool brings a value. */
export function ownWith(base: OwnField[] | undefined, pools: readonly { own?: PooledOwn }[]): OwnField[] | undefined {
  const fed = pools.flatMap((p) => (p.own ? [p.own] : []));
  if (!base || !fed.some((own) => base.some((f) => own[f.id]))) return base;
  return base.map((f) => {
    const more = fed.map((own) => own[f.id]).filter(Boolean);
    return more.length ? { ...f, vals: Object.assign({}, f.vals, ...more) as Record<string, string> } : f;
  });
}

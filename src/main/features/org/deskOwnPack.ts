// The file a desk writes in a round: its rows, how far it got with the others and the mark of its data (L3.3b).
//
// Purpose: `ownPack`, and `sawOf` (the records whose main row this desk held back).
// Does NOT: read the files of the others, apply a row (deskRound.ts) or write the file (deskPack.ts).
// Owner layer: main (architecture), `features/org`.
// Why: moved out of deskRound.ts so that file stays small. The mark of the data is asked only with desks, and by a desk only
//   while no own row of it waits: else there is nothing to compare.
// Covering test: test/levels-desk-sync.test.ts, test/levels-data-desk.test.ts.
import {
  CAP_ONE,
  MAIN_DESK,
  desksOf,
  hasDesks,
  isMainDesk,
  mainRowsFrom,
  selfDesk,
  type DeskPack,
  type OrgFile,
  type Seq,
} from '../../../core/org';
import { DESK_KEYS, getPos, mainPositions } from '../../shared/db/deskPos';
import { getMeta, journalHead, journalSince } from '../../shared/db/journal';
import type { RemoteOpts } from '../../shared/db/remoteApply';
import type { Store } from '../../shared/db/store';
import { deskPrint, differsFor, mainPrint, type PrintEnv } from './deskCompare';

type OwnEnv = { store: Store; org: OrgFile; at: string; appVersion: string; schema: number; print?: PrintEnv['print'] };

/** The records whose main row this desk held back, with the main position before it (`meta`, JSON). */
export const sawOf = (db: Parameters<NonNullable<RemoteOpts['inTx']>>[0]): Record<string, number> =>
  JSON.parse(getMeta(db, DESK_KEYS.saw) ?? '{}');

/** The file of this desk: main = every row above what the slowest desk confirmed; a desk = its own rows main has not confirmed. */
export async function ownPack(env: OwnEnv): Promise<DeskPack> {
  const { store, org } = env;
  const self = selfDesk(org);
  const others = desksOf(org).filter((d) => d.id !== self);
  const pack = store.withDb((db): DeskPack => {
    const head = journalHead(db);
    const main = isMainDesk(org);
    const p = main
      ? mainPositions(
          db,
          others.map((d) => d.id),
        )
      : null;
    const acked = main ? undefined : getPos(db, DESK_KEYS.macked);
    const from = p
      ? mainRowsFrom(
          p.ack,
          others.map((d) => d.id),
          head,
        )
      : acked && acked.base === head.base
        ? Math.max(acked.n, head.first - 1)
        : head.first - 1;
    const rows = journalSince(db, from)
      .filter((r) => main || r.desk === self)
      .map(({ n, desk, tbl, key, data }) => ({ n, desk, tbl, key, data }));
    const got: Record<string, Seq> = {};
    if (p)
      for (const d of others) {
        const s = p.got[d.id];
        if (s) got[d.id] = s;
      }
    else {
      const m = getPos(db, DESK_KEYS.mgot);
      if (m) got[MAIN_DESK] = m;
    }
    const saw = main ? {} : sawOf(db);
    // `<id>@<series>`: sent only while this is still the series that started on that full database
    const [fullId, fullBase] = (main ? '' : (getMeta(db, DESK_KEYS.mfull) ?? '')).split('@');
    const meta = {
      v: 1 as const,
      kind: 'deskPack' as const,
      office: org.self.id,
      desk: self,
      at: env.at,
      appVersion: env.appVersion,
      schema: env.schema,
      base: head.base,
      next: head.next,
      from,
      ...(main && { desks: desksOf(org) }),
      caps: [CAP_ONE],
      ...(Object.keys(saw).length && { saw }),
      ...(fullId && fullBase === head.base && { full: fullId }),
      ...(main && {
        differ: differsFor(
          db,
          others.map((d) => d.id),
        ),
      }),
    };
    return { meta, got, rows };
  }, false);
  // a desk with a waiting own row has nothing to compare: nothing is computed
  const idle = !hasDesks(org) || (!isMainDesk(org) && (pack.rows.length > 0 || !!pack.meta.saw));
  const mark = idle
    ? null
    : isMainDesk(org)
      ? await mainPrint(env, pack.meta)
      : await deskPrint(env, pack.meta, pack.got[MAIN_DESK]);
  return mark ? { ...pack, meta: { ...pack.meta, print: mark } } : pack;
}

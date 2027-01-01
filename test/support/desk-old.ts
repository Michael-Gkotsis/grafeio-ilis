// A desk with the app from before improvement 1: a small copy of its `deskTake`, of its round and of its file reader.
// Purpose: `oldDeskTake`, `oldRound` (takes main's file by the old rule, writes a file with no `caps`), `oldReadDeskPack`.
// Does NOT: journal the old way (the journal of the PC is the one of this app) or write the full database (a desk never does).
import { MAIN_DESK, readPos, posText, selfDesk, type DeskPack, type DeskRow, type Seq } from '../../src/core/org';
import { deskPacksIn, writeDeskPack } from '../../src/main/features/org/deskPack';
import { getPos, setPos, DESK_KEYS } from '../../src/main/shared/db/deskPos';
import { journalHead, journalSince } from '../../src/main/shared/db/journal';
import { applyRemote } from '../../src/main/shared/db/remoteApply';
import { SCHEMA_VERSION } from '../../src/main/shared/db/schema';
import { nextAt, type Pc } from './desk-sync-world';

/** The old rule: every row of another desk above my position, whatever I have waiting. */
export function oldDeskTake(pack: DeskPack, pos: { mgot?: Seq; base: string }, self: string) {
  const g = pack.got[self];
  const macked = g && g.base === pos.base ? g.n : undefined;
  const { mgot } = pos;
  if (mgot && (mgot.base !== pack.meta.base || pack.meta.from > mgot.n)) return { rows: [] as DeskRow[], macked };
  const above = mgot ? mgot.n : -1;
  const rows = pack.rows.filter((r) => r.desk !== self && r.n > above).sort((a, b) => a.n - b.n);
  return { rows, macked, newGot: { base: pack.meta.base, n: Math.max(pack.meta.next - 1, above) } };
}

/** One round of an older desk on `dir`. */
export async function oldRound(pc: Pc, dir: string): Promise<void> {
  const self = selfDesk(pc.org);
  const pack = deskPacksIn(dir, pc.org.self.id).find((p) => p.meta.desk === MAIN_DESK);
  if (pack) {
    if (pack.meta.desks) pc.org = { ...pc.org, desks: pack.meta.desks };
    const pos = pc.store.withDb((db) => ({ mgot: getPos(db, DESK_KEYS.mgot), base: journalHead(db).base }), false);
    const t = oldDeskTake(pack, pos, self);
    applyRemote(pc.store, t.rows, { desk: MAIN_DESK, name: 'Κύριο' }, pc.org, undefined, {
      perRow: true,
      inTx: (db) => {
        if (t.newGot) setPos(db, DESK_KEYS.mgot, t.newGot);
        if (t.macked !== undefined) setPos(db, DESK_KEYS.macked, { base: pos.base, n: t.macked });
      },
    });
  }
  const file = pc.store.withDb((db): DeskPack => {
    const head = journalHead(db);
    const acked = getPos(db, DESK_KEYS.macked);
    const from = acked && acked.base === head.base ? Math.max(acked.n, head.first - 1) : head.first - 1;
    const m = getPos(db, DESK_KEYS.mgot);
    return {
      meta: {
        v: 1,
        kind: 'deskPack',
        office: pc.org.self.id,
        desk: self,
        at: nextAt(),
        appVersion: '0.9.0',
        schema: SCHEMA_VERSION,
        base: head.base,
        next: head.next,
        from,
      },
      got: m ? { [MAIN_DESK]: readPos(posText(m)) as Seq } : {},
      rows: journalSince(db, from)
        .filter((r) => r.desk === self)
        .map(({ n, desk, tbl, key, data }) => ({ n, desk, tbl, key, data })),
    };
  }, false);
  writeDeskPack(dir, file);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The old reader: the fields it asks for, nothing else looked at. @returns null when it would not take the file. */
export function oldReadDeskPack(json: unknown): { meta: Record<string, unknown>; rows: unknown[] } | null {
  if (!isObj(json) || !isObj(json.meta) || !Array.isArray(json.rows) || !isObj(json.got)) return null;
  const m = json.meta;
  const strings = ['office', 'desk', 'at'].every((k) => typeof m[k] === 'string' && m[k] !== '');
  const numbers = ['schema', 'next', 'from'].every((k) => Number.isInteger(m[k]) && (m[k] as number) >= 0);
  if (m.v !== 1 || m.kind !== 'deskPack' || !strings || !numbers) return null;
  if (typeof m.appVersion !== 'string' || typeof m.base !== 'string') return null;
  const rows = json.rows.every(
    (r) => isObj(r) && Number.isInteger(r.n) && !!r.desk && !!r.tbl && typeof r.key === 'string',
  );
  const got = Object.values(json.got).every((s) => isObj(s) && typeof s.base === 'string' && Number.isInteger(s.n));
  return rows && got ? { meta: m, rows: json.rows } : null;
}

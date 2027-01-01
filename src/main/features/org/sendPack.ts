// Which package an office sends up, and what it writes in `org.json` afterwards (L2.6).
//
// Purpose: `sendPackage` (chooses full or changes by `sendPlan`, writes the file, gives the new org file).
// Does NOT: flush the database, read the journal (the caller gives `peek`, made by the worker job `journalPeek`), open
//   dialogs or save `org.json`.
// Owner layer: main (architecture), `features/org`.
// Why: the sender sends changes only after the office above answered once with the new app (`OrgFile.acked`, L2.7); until
//   then the plan is always «full» and an old unit never gets a package it cannot read. A lost package is sent again inside
//   the next one (every row not yet confirmed), so no hole forms. `sent.seq` and `full` are saved so a screen can say where
//   the last package stopped.
// Covering test: test/levels-changes.test.ts.
import {
  DESK_ONLY,
  foldSettings,
  type ChangeRow,
  sendPlan,
  type DataPrint,
  type OrgFile,
  type Seq,
  type SendPlan,
} from '../../../core/org';
import type { JournalHead, JournalRow } from '../../shared/db/journal';
import { withPics, type PicItem } from './packPics';
import { writeChangePack, writePack } from './service';
import { MAIN_DESK } from './journalCtx';
import { withSent, type RelayOut } from './relayUp';

/** The journal read of the file (`peekJournal`): its head, and the rows above `acked.n` when `acked` is of this base. */
export interface Peek {
  head: JournalHead;
  rows: JournalRow[] | null;
}

/** What `sendPackage` did. `kind` and `why` are for the tests and the later screens. */
export type SentPack =
  | { ok: true; file: string; kind: 'full' | 'changes'; why?: string; org: OrgFile }
  | { ok: false; error: string };

/** Size of the rows as JSON text, a little more than gzip makes of them (the rule «more than half of a full package» is rough). */
export const rowBytes = (rows: readonly JournalRow[]): number =>
  rows.reduce((n, r) => n + 40 + r.key.length + (r.data?.length ?? 0), 0);

/** A package went out: the request of the office above for a full one (`askedFull`) is answered. */
const sansAsked = (org: OrgFile): OrgFile => {
  const { askedFull: _f, ...rest } = org;
  return rest;
};

/** The clashes between desks («Δύο γραφεία άλλαξαν το ίδιο») are this office's own business: they do not go up. */
const goesUp = (r: JournalRow): boolean => !(r.tbl === 'kv' && DESK_ONLY.includes(r.key.split('|')[0]));

/**
 * The rows of a package of changes. The receiver counts them against `from`..`to` (every version does), so a row that does
 * not go up, or that the settings fold takes in, leaves an empty one in its place: a delete of a key that no office has.
 */
export function upRows(rows: readonly JournalRow[], settings: () => string | null): ChangeRow[] {
  const kept = new Map(foldSettings(rows.filter(goesUp), settings).map((r) => [r.n, r]));
  return rows.map((r) => kept.get(r.n) ?? { n: r.n, tbl: 'kv', key: 'none|', data: null });
}

/** The plan `sendPackage` follows; `nextPack.ts` (the screen's «next package») calls the same function, so they never differ. */
export function planOf(org: OrgFile, peek: Peek, fullBytes: number): SendPlan {
  const { head, rows } = peek;
  return sendPlan({ head, full: org.full, acked: org.acked, changeBytes: rows ? rowBytes(rows) : 0, fullBytes });
}

/** What a send writes in `org.json`. The rest stays as it is NOW: the user may have changed it while the worker read. */
const SEND_KEYS = ['sent', 'full', 'askedFull', 'relay', 'picsUp'] as const;

export function withSend(now: OrgFile, made: OrgFile): OrgFile {
  const rest = { ...now };
  for (const k of SEND_KEYS) delete rest[k];
  return { ...rest, ...Object.fromEntries(SEND_KEYS.filter((k) => made[k] !== undefined).map((k) => [k, made[k]])) };
}

/**
 * Writes the package for the office above into `dir`. `db` is read only when a full package is chosen; `fullBytes` = the size
 * of the database file. `settings` = the JSON text of the whole current settings: the rows `settings|<key>` of a desk office fold
 * into ONE row `settings` with it (L3.3a: the office above knows only that form). `print` = the fingerprint at the head of
 * `peek`, asked AFTER `db`: undefined when the file changed since, so a mark never speaks about other bytes.
 */
export function sendPackage(
  dir: string,
  org: OrgFile,
  at: string,
  env: { schema: number; appVersion: string },
  peek: Peek,
  fullBytes: number,
  db: () => Uint8Array,
  settings: () => string | null = () => null,
  relay?: RelayOut,
  print: () => DataPrint | undefined = () => undefined,
  pics: (full: boolean, base: string | undefined) => PicItem[] = () => [],
): SentPack {
  const { head, rows } = peek;
  const plan = planOf(org, peek, fullBytes);
  const to = org.parent?.id ?? '';
  if (plan.kind === 'changes' && rows) {
    const seq = { base: head.base, from: plan.from, to: head.next - 1 };
    const sentPics = pics(false, head.base);
    const r = writeChangePack(
      dir,
      org,
      upRows(rows, settings),
      seq,
      MAIN_DESK,
      at,
      env,
      relay?.items,
      relay?.sums,
      print(),
      sentPics,
    );
    if (!r.ok) return r;
    return {
      ok: true,
      file: r.file,
      kind: 'changes',
      org: withSent(
        withPics(
          { ...sansAsked(org), sent: { at, to, seq: { base: seq.base, n: seq.to }, rows: rows.length } },
          sentPics,
          { base: seq.base, n: seq.to },
        ),
        relay?.sent ?? {},
      ),
    };
  }
  // a file with no base (journal off) has no position: the receiver then keeps the clock rule of Phase 1
  const seq: Seq | undefined = head.base ? { base: head.base, n: head.next - 1 } : undefined;
  const bytes = db();
  const sentPics = pics(true, head.base);
  const r = writePack(dir, org, bytes, at, env, seq, relay?.items, relay?.sums, print(), sentPics);
  if (!r.ok) return r;
  const next: OrgFile = {
    ...sansAsked(org),
    sent: { at, to, ...(seq && { seq }), full: true as const },
    ...(seq && { full: seq }),
  };
  return {
    ok: true,
    file: r.file,
    kind: 'full',
    why: plan.kind === 'full' ? plan.why : undefined,
    org: withSent(withPics(next, sentPics, seq), relay?.sent ?? {}),
  };
}

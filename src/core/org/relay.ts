// The relay up (L5.3): a middle office passes the packages of the offices below it to the office above.
//
// Purpose: `treeOf` (the subtree an office names in its packages), `applyTree` (the office above learns it), `belowAnswer`
//   (the positions it answers for the subtree of one child), `withAcks` (the middle office reads them), `relayPlan` (what
//   goes up for one office: nothing, a full item, or the queued items), `acceptFrom` (is a relay item from an office the
//   sender may speak for).
// Does NOT: read or write files, build items or read a clock (main/features/org/relayUp.ts, relayTake.ts).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: Phase 5 (Michael 17/12): a brigade holds the copies of the companies of its units. The same package files carry them:
//   a middle office adds the packages the office above has not confirmed. Before the office above answered at all, every
//   package carries a full item of each office below (`relayMode` 'first', Michael 29/12: the brigade sees the whole subtree
//   from the first package). After an answer with `below` (`OrgFile.relayOn`) only what is not confirmed goes; after an
//   answer without it (an older app above) nothing goes, so it does not get a full copy in every package for ever. The
//   office above is the authority for what it holds (`ack`); the middle office never judges the copies of others.
// Covering test: test/levels-relay.test.ts.
import type { BelowOffice, OrgFile, Seq, TreeOffice } from './types';

/** The subtree of this office as its packages name it: its children (`up` = this office) and its own `below` entries. Empty = a company alone. */
export function treeOf(org: OrgFile): TreeOffice[] {
  // L6.4: an office with no app is in the tree with `noApp` (no copy, but the office above shows its numbers)
  const kids = org.children.map(
    ({ id, level, name, tier, noApp }): TreeOffice => ({
      id,
      level,
      name,
      up: org.self.id,
      ...(tier !== undefined && { tier }),
      ...(noApp && { noApp: true as const }),
    }),
  );
  const deep = (org.below ?? []).map(
    ({ id, level, name, tier, up, noApp }): TreeOffice => ({
      id,
      level,
      name,
      up,
      ...(tier !== undefined && { tier }),
      ...(noApp && { noApp: true as const }),
    }),
  );
  return [...kids, ...deep];
}

/** How this office passes up the offices below it: not at all, every copy in every package (no answer yet), or by the answers. */
export type RelayMode = 'off' | 'first' | 'on';

/**
 * 'on' = the office above answered once with `below`. 'first' = it has a parent and offices below, and the parent has not
 * answered (no `acked`, no `ackedAt`): a lost first package then does no harm. 'off' = no parent, nothing below, or the
 * parent answered without `below` (an older app).
 */
export function relayMode(org: OrgFile): RelayMode {
  if (!org.parent) return 'off';
  if (org.relayOn) return 'on';
  const hasBelow = org.children.length > 0 || !!org.below?.length;
  return hasBelow && !org.acked && !org.ackedAt ? 'first' : 'off';
}

/** What `applyTree` did: the org file, and the offices of the tree it did not take (it would be itself, a child, or under another child). */
export interface TreeApplied {
  org: OrgFile;
  ignored: string[];
}

/**
 * The tree of the direct child `viaId` replaces every `below` entry with `via === viaId`. An entry that stays keeps its `seq`,
 * `last` and `needFull`; one that left the tree leaves `below` (its copy folder stays on disk). Ignored: this office, a direct
 * child, an office already in `below` through another child, and one whose `up` leads nowhere (the child or a taken entry).
 */
export function applyTree(org: OrgFile, viaId: string, tree: readonly TreeOffice[]): TreeApplied {
  const old = new Map((org.below ?? []).filter((b) => b.via === viaId).map((b) => [b.id, b]));
  const taken = new Set([
    org.self.id,
    ...org.children.map((c) => c.id),
    ...(org.below ?? []).filter((b) => b.via !== viaId).map((b) => b.id),
  ]);
  const ignored: string[] = [];
  const bad = tree.filter((t) => taken.has(t.id));
  for (const t of bad) ignored.push(t.id);
  let rest = tree.filter((t) => !taken.has(t.id));
  const kept: BelowOffice[] = [];
  const under = new Set([viaId]);
  // entries come in any order: take the ones whose `up` is already taken until nothing more joins
  for (let n = -1; n !== kept.length; ) {
    n = kept.length;
    const fit = rest.filter((t) => under.has(t.up));
    rest = rest.filter((t) => !under.has(t.up));
    for (const t of fit) {
      under.add(t.id);
      const { up, ...office } = t;
      const had = old.get(t.id);
      kept.push({
        ...office,
        up,
        via: viaId,
        ...(had?.seq && { seq: had.seq }),
        ...(had?.last && { last: had.last }),
        ...(had?.needFull && { needFull: true as const }),
        ...(had?.check && { check: had.check }),
      });
    }
  }
  for (const t of rest) ignored.push(t.id);
  const others = (org.below ?? []).filter((b) => b.via !== viaId);
  const below = [...others, ...kept];
  const same = JSON.stringify(below) === JSON.stringify(org.below ?? []);
  if (same) return { org, ignored };
  const { below: _b, ...without } = org;
  return { org: below.length ? { ...without, below } : without, ignored };
}

/** The `below` entry of an office that sent a relay item through `viaId`, or null (not in that child's tree, or the item would speak for this office or a child). */
export function acceptFrom(org: OrgFile, viaId: string, fromId: string): BelowOffice | null {
  if (fromId === org.self.id || org.children.some((c) => c.id === fromId)) return null;
  return (org.below ?? []).find((b) => b.id === fromId && b.via === viaId) ?? null;
}

/** The answer to the child `childId`: the position of the copy of each office below it (L6.4: an office with no app has none), or 'full' when it needs a full item. Always an object (even `{}`: «I take relays»). */
export function belowAnswer(org: OrgFile, childId: string): Record<string, Seq | 'full'> {
  const out: Record<string, Seq | 'full'> = {};
  for (const b of org.below ?? []) if (b.via === childId && !b.noApp) out[b.id] = b.needFull || !b.seq ? 'full' : b.seq;
  return out;
}

/**
 * The office reads an answer's `below`. Only an office with offices below keeps it (a company alone stays as it was). Each id in
 * `below` gets `ack` and loses `sent`: the answer is what the office above holds, so a lost item is carried again.
 * @returns the org file, and the positions to prune the queue to.
 */
export function withAcks(
  org: OrgFile,
  below: Record<string, Seq | 'full'> | undefined,
): { org: OrgFile; pruned: { id: string; seq: Seq }[] } {
  if (!below || (org.children.length === 0 && !org.below?.length)) return { org, pruned: [] };
  const relay = { ...org.relay };
  const pruned: { id: string; seq: Seq }[] = [];
  for (const [id, ack] of Object.entries(below)) {
    relay[id] = { ack };
    if (ack !== 'full') pruned.push({ id, seq: ack });
  }
  return { org: { ...org, relay, relayOn: true }, pruned };
}

/** One queued item of an office: the series (`base`), the rows `from`..`to`. */
export interface Queued {
  base: string;
  from: number;
  to: number;
}

/** What goes up for one office: nothing, a full item built from the copy, or the queued items (indexes into the list given, in order). */
export type RelayWhat = { kind: 'none' } | { kind: 'full' } | { kind: 'items'; take: number[] };

/** The indexes of the items that carry the copy from `have` to `cur`, or null when they leave a hole. */
function chain(queue: readonly Queued[], have: number, cur: number): number[] | null {
  const take: number[] = [];
  let at = have;
  const order = queue.map((_q, i) => i).sort((a, b) => queue[a].to - queue[b].to);
  for (const i of order) {
    const q = queue[i];
    if (q.to <= have) continue;
    if (q.from > at + 1) return null;
    take.push(i);
    at = Math.max(at, q.to);
  }
  return at >= cur ? take : null;
}

/**
 * What goes up for the office whose copy stands at `cur`. `ack` = what the office above said, `sent` = the newest position put in
 * a package. Items with `to` above the confirmed position go in every package until the answer moves it (a lost package is
 * carried again). When they leave a hole (the queue was cut) a full item goes, once: `sent` says it is on its way, and any answer
 * clears `sent`. Another series than `cur.base` is not a position of this copy.
 */
export function relayPlan(
  cur: Seq,
  ack: Seq | 'full' | undefined,
  sent: Seq | undefined,
  queue: readonly Queued[],
): RelayWhat {
  const same = queue.filter((q) => q.base === cur.base);
  const ackSeq = ack && ack !== 'full' && ack.base === cur.base ? ack : undefined;
  const sentSeq = sent && sent.base === cur.base ? sent : undefined;
  if (ackSeq && ackSeq.n >= cur.n) return { kind: 'none' };
  const idx = same.map((q) => queue.indexOf(q));
  const lift = (take: number[]): RelayWhat => ({ kind: 'items', take: take.map((i) => idx[i]) });
  if (ackSeq) {
    const take = chain(same, ackSeq.n, cur.n);
    if (take) return lift(take);
  } else if (sentSeq) {
    if (sentSeq.n >= cur.n) return { kind: 'none' };
    const take = chain(same, sentSeq.n, cur.n);
    if (take) return lift(take);
  }
  return sentSeq && sentSeq.n >= cur.n ? { kind: 'none' } : { kind: 'full' };
}

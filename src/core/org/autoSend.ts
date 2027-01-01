// When the app sends up by itself, and which older package a new one makes useless.
//
// Purpose: `autoDue` (send now?), `autoWorks` (does «Σήμερα» stay quiet?), `covers` (may the older file go?).
// Does NOT: read the clock, a file or the journal (main/features/org/autoSend.ts does).
// Owner layer: core/org (no fs, no Electron, no React). Why: testable with a made-up clock.
// Covering test: test/levels-auto-send.test.ts.
import type { ISODate } from '../lib/dates';
import { freshness } from './orgFile';
import type { ChangeSeq, OrgFile, PackMeta, Seq } from './types';

const HALF_HOUR = 30 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Does an office below stand at a position this office has not yet put in a package? */
const newBelow = (org: OrgFile): boolean =>
  !!org.relayOn &&
  [...org.children, ...(org.below ?? [])].some((c) => {
    const put = org.relay?.[c.id]?.sent ?? org.relay?.[c.id]?.ack;
    return !!c.seq && !c.noApp && (!put || put === 'full' || put.base !== c.seq.base || put.n < c.seq.n);
  });

/** Is there something the last package to the office above did not have? `head` = the journal of this office now. */
function waits(org: OrgFile, head: { base: string; next: number }): boolean {
  const s = org.sent?.seq;
  if (org.askedFull || newBelow(org)) return true;
  return !!head.base && (!s || s.base !== head.base || head.next - 1 > s.n);
}

/**
 * Should a package go now? `now` = local 'YYYY-MM-DDTHH:MM:SS'. `head` is asked only when the age allows something to go.
 * An age below 0 (the PC clock was set back) counts as old enough.
 */
export async function autoDue(
  org: OrgFile,
  now: string,
  head: () => Promise<{ base: string; next: number }>,
): Promise<boolean> {
  if (!org.autoSend || !org.parent) return false;
  const { sent } = org;
  if (!sent || sent.to !== org.parent.id) return true;
  const age = Date.parse(now) - Date.parse(sent.at);
  if (!(age >= 0) || age >= DAY) return true;
  return age >= HALF_HOUR && waits(org, await head());
}

/** The automatic send is on and the last package is at most a day old. */
export const autoWorks = (org: OrgFile, today: ISODate): boolean =>
  !!org.autoSend && !!org.folder && org.sent?.to === org.parent?.id && freshness(org.sent?.at, today, 1).ok;

/** What a package holds, as far as `covers` compares: its meta, and the metas, numbers and pictures it carries. */
export interface PackHolds {
  meta: PackMeta;
  relay: readonly { meta: PackMeta }[];
  /** `id|JSON` of each entry of numbers, and the ids of the header pictures. */
  sums: readonly string[];
  pics: readonly string[];
}

/** Does the main part (or relay item) `a` hold everything `b` holds? Not sure = no. */
function holds(a: PackMeta, b: PackMeta): boolean {
  if (a.kind !== 'changes') {
    const end = b.kind === 'changes' ? (b.seq as ChangeSeq | undefined)?.to : (b.seq as Seq | undefined)?.n;
    const s = a.seq as Seq | undefined;
    // a full copy of the same series must reach at least as far
    return !s || !b.seq || s.base !== b.seq.base || (end !== undefined && s.n >= end);
  }
  if (b.kind !== 'changes') return false;
  const x = a.seq as ChangeSeq;
  const y = b.seq as ChangeSeq;
  return x.base === y.base && x.from <= y.from && x.to >= y.to;
}

/** Is the older package `old` useless next to `next`? Both are of this office to the same office above. */
export const covers = (next: PackHolds, old: PackHolds): boolean =>
  holds(next.meta, old.meta) &&
  old.relay.every((o) => next.relay.some((n) => n.meta.from.id === o.meta.from.id && holds(n.meta, o.meta))) &&
  old.sums.every((s) => next.sums.includes(s)) &&
  old.pics.every((p) => next.pics.includes(p));

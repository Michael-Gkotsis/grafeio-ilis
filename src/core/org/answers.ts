// Answers that go down (L2.7): the shape of an answer, and what the office above does with one.
//
// Purpose: `readAnswer` (from unknown JSON, never throws), `answerOf` (what a unit says about the copy of one child),
//   `answerJson` (the object a file keeps) and `takeAnswer` (the org file after an answer: `acked`, or no `acked`).
// Does NOT: gzip, read or write files (main/features/org/receipts.ts), open the journal (the caller gives its head and prunes
//   the rows when `acked` moved), or read a clock.
// Owner layer: core/org (no fs, no Electron, no React).
// Why (the plan, Michael 15/12): an answer goes down after each package the unit takes; the company then sends only the rows
//   above the answer and deletes the rows below it. An answer has its OWN file extension `.gila`, so an older app (that lists
//   only `.gil`) never sees it. A missing number asks for a full package (`needFull`). The PC clock decides nothing: an answer
//   that came late has a number below the one we have, and is ignored.
// Covering test: test/levels-answers.test.ts.
import { readViews, type SavedView } from '../tableview/savedView';
import { readSaved } from '../analytics/saved';
import type { SavedAnalysis } from '../analytics/types';
import { readExt, type ExtPayload } from './extSeats';
import { readOffice, readSeq } from './orgFile';
import { readOrders, type Order } from './orders';
import { withAcks } from './relay';
import type { AnsweredMark, ChildOffice, Office, OrgFile, Seq } from './types';

/** The meta of an answer file. `at` = local 'YYYY-MM-DDTHH:MM:SS'. */
export interface AnswerMeta {
  v: 1;
  kind: 'answer';
  from: Office;
  to: Office;
  at: string;
  appVersion: string;
}

/** An answer: where the copy of the receiver stands (`seq`, null = unknown) and whether it needs a full package. */
export interface Answer {
  meta: AnswerMeta;
  seq: Seq | null;
  needFull: boolean;
  /** L3.5a, additive: the orders of the office above for this office (an older app reads an answer and ignores them). */
  orders?: Order[];
  /**
   * L3.9, additive: the analyses the office above shares with this office ('down'). PRESENT (even empty) = the list of a new
   * app: it replaces what this office kept from there; MISSING = an older app, nothing changes.
   */
  analyses?: SavedAnalysis[];
  /** The same for the saved views of the table page. */
  views?: SavedView[];
  /**
   * L4.4, additive: the seats of the unit held by soldiers of THIS office. PRESENT (even with no rows) = the window of a new
   * unit: it replaces what this office kept from there; MISSING = an older unit, nothing changes.
   */
  ext?: ExtPayload;
  /**
   * L5.3, additive: the position the writer holds of each office of the receiver's subtree ('full' = it needs a full copy).
   * PRESENT (even `{}`) = the writer is a new app that takes relays; MISSING = an older app.
   */
  below?: Record<string, Seq | 'full'>;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** An answer from unknown JSON, or null when it is not one. Only well-formed fields are kept. */
export function readAnswer(json: unknown): Answer | null {
  if (!isObj(json) || !isObj(json.meta)) return null;
  const m = json.meta;
  const from = readOffice(m.from);
  const to = readOffice(m.to);
  if (m.v !== 1 || m.kind !== 'answer' || !from || !to) return null;
  if (typeof m.at !== 'string' || !m.at || typeof m.appVersion !== 'string') return null;
  const orders = readOrders(json.orders);
  const ext = readExt(json.ext);
  const below = readBelowPos(json.below);
  return {
    meta: { v: 1, kind: 'answer', from, to, at: m.at, appVersion: m.appVersion },
    seq: readSeq(json.seq) ?? null,
    needFull: json.needFull === true,
    ...(orders.length > 0 && { orders }),
    ...(Array.isArray(json.analyses) && { analyses: readSaved(json.analyses) }),
    ...(Array.isArray(json.views) && { views: readViews(json.views) }),
    ...(ext && { ext }),
    ...(below && { below }),
  };
}

/** The `below` of an answer: only good positions and 'full' stay; `{}` stays (it says «I take relays»); undefined when the field is not an object. */
function readBelowPos(v: unknown): Answer['below'] {
  if (!isObj(v)) return undefined;
  const out: Record<string, Seq | 'full'> = {};
  for (const [id, e] of Object.entries(v)) {
    const seq = e === 'full' ? ('full' as const) : readSeq(e);
    if (seq) out[id] = seq;
  }
  return out;
}

/**
 * What a unit says about its copy of `child`: the position, and whether a full package is needed. null = the last package of
 * that child carried no position (an older app above... below): it gets no answer.
 */
export function answerOf(child: ChildOffice): { seq: Seq | null; needFull: boolean } | null {
  if (child.noApp || (!child.seq && !child.needFull)) return null; // L6.3: an office with no app gets no answer
  return { seq: child.seq ?? null, needFull: !!child.needFull };
}

/** The lists an office above shares with every answer; a missing field = an older office, nothing changes there. */
export interface Shares {
  analyses?: readonly SavedAnalysis[];
  views?: readonly SavedView[];
}

/** The shared lists as one object; a bare list is the analyses (the form of older callers). */
export const sharesOf = (x?: readonly SavedAnalysis[] | Shares): Shares =>
  Array.isArray(x) ? { analyses: x } : ((x as Shares | undefined) ?? {});

/** The object an answer file keeps (the caller gzips it). `orders` goes in only when it is not empty; `analyses` and `views` go in whenever the caller gives a list (an empty one says «unshare»); `ext` whenever the caller gives one (L4.4, even with no rows). */
export const answerJson = (
  meta: AnswerMeta,
  a: { seq: Seq | null; needFull: boolean },
  orders: readonly Order[] = [],
  shared?: readonly SavedAnalysis[] | Shares,
  ext?: ExtPayload,
  below?: Record<string, Seq | 'full'>,
): Answer => {
  const { analyses, views } = sharesOf(shared);
  return {
    meta,
    seq: a.seq,
    needFull: a.needFull,
    ...(orders.length > 0 && { orders: [...orders] }),
    ...(analyses && { analyses: [...analyses] }),
    ...(views && { views: [...views] }),
    ...(ext && { ext }),
    ...(below && { below }),
  };
};

/** What `takeAnswer` did: the new org file, `acked` = the number to prune the journal to (only when it moved), and a Greek sentence. */
export type TakenAnswer =
  | { ok: true; org: OrgFile; status: 'new' | 'old'; acked?: number; text: string; pruned?: { id: string; seq: Seq }[] }
  | { ok: false; error: string };

const OLD = 'Η απάντηση είναι παλιά: δεν άλλαξε κάτι.';

/**
 * An answer from the office above. `ackedAt` = the time written in the answer (no clock is read here); `needFull` also sets
 * `askedFull` (kept until the next full package is sent, so a screen can say «η Μονάδα το ζήτησε»), a new position clears it. Refused when it is not from the parent or not for this office. `needFull` removes `acked`
 * (the next send is a full package). A position of another series than `head.base`, above the last number written
 * (`head.next - 1`), or below the `acked` we hold of the same series, changes nothing. Else `acked` is the position.
 * `head` = the head of the journal of this office, read by the caller.
 */
export function takeAnswer(org: OrgFile, head: { base: string; next: number }, a: Answer): TakenAnswer {
  const r = takeOwn(org, head, a);
  if (!r.ok) return r;
  // L5.3: the positions the office above holds of the offices below this one (`relay`), whatever the answer says of this office
  const w = withAcks(r.org, a.below);
  return w.org === r.org ? r : { ...r, org: w.org, pruned: w.pruned };
}

function takeOwn(org: OrgFile, head: { base: string; next: number }, a: Answer): TakenAnswer {
  const { from, to } = a.meta;
  if (!org.parent || from.id !== org.parent.id || to.id !== org.self.id)
    return { ok: false, error: 'Αυτή η απάντηση δεν είναι από το γραφείο πάνω από εσένα.' };
  const name = org.parent.name || from.name || 'Γραφείο';
  if (a.needFull) {
    const { acked: _a, ...rest } = org;
    return {
      ok: true,
      org: { ...rest, ackedAt: a.meta.at, askedFull: true },
      status: 'new',
      text: `Η «${name}» ζήτησε πλήρες πακέτο: θα φύγει με την επόμενη αποστολή.`,
    };
  }
  const s = a.seq;
  const old = !s || s.base !== head.base || s.n > head.next - 1 || (org.acked?.base === s.base && s.n <= org.acked.n);
  if (old || !s) return { ok: true, org, status: 'old', text: OLD };
  const { askedFull: _f, ...kept } = org; // a new position means the office above has a copy again
  return {
    ok: true,
    org: { ...kept, acked: s, ackedAt: a.meta.at },
    status: 'new',
    acked: s.n,
    text: `Η «${name}» πήρε τα στοιχεία σου ως την αλλαγή ${s.n}.`,
  };
}

/**
 * The org file with the mark of an answer just written for `childId` (L2.8): the place, the time and the position it said;
 * `an` / `vw` = `sharedSig` of the shared analyses (L3.9) / saved views it carried, `ext` = `extSig` of the seats it carried (L4.4).
 */
export function markAnswered(
  org: OrgFile,
  childId: string,
  place: AnsweredMark['place'],
  at: string,
  an = '',
  ext = '',
  vw = '',
): OrgFile {
  return {
    ...org,
    children: org.children.map((c) => {
      const said = c.id === childId ? answerOf(c) : null;
      if (!said) return c;
      const { seq, needFull } = said;
      return {
        ...c,
        answered: {
          at,
          place,
          ...(seq && { base: seq.base, n: seq.n }),
          ...(needFull && { needFull: true as const }),
          ...(an && { an }),
          ...(ext && { ext }),
          ...(vw && { vw }),
        },
      };
    }),
  };
}

/** What a child is waiting for from this office: its copy needs a full package, one answer, or nothing (L2.8). */
export type Waiting = 'full' | 'answer' | 'none';

/**
 * «Περιμένουν» of a unit row. 'full' = the child's last package did not fit the copy. 'answer' = the copy stands at a position
 * the last answer did not say (never answered, another series, a bigger number). 'none' = no position yet, or the answer is current.
 */
export function waitingOf(child: ChildOffice): Waiting {
  if (child.needFull) return 'full';
  const { seq, answered } = child;
  if (!seq) return 'none';
  return answered && !answered.needFull && answered.base === seq.base && (answered.n ?? -1) >= seq.n
    ? 'none'
    : 'answer';
}

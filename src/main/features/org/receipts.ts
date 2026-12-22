// Answers that go down (L2.7): write one for a child office, find the answers in a folder, take one from above.
//
// Purpose: `writeAnswer` (a `.gila` file into a folder), `answerFilesIn`, `tidyAnswers` (only the newest answer to a child stays
//   in a folder), `answerEach` (the shared folder: one answer for each child that sent a package), `takeAnswerBytes` (the
//   company reads an answer: `acked` moves, the journal rows below it go).
// Does NOT: open dialogs (ipc.ts), poll (poll.ts, service.ts `pollFolderAsync` calls these), decide what an answer means
//   (core/org/answers.ts) or open the database (the caller gives `head` and `prune`).
// Owner layer: main (architecture), `features/org`.
// Why: an answer has its own extension `.gila`, so an older app (which lists only `.gil`) never sees or refuses it. The unit
//   writes one by itself in the shared folder after it took a package; for USB or a file the user presses «Στείλε…» (L2.8).
//   The company deletes the journal rows up to `acked` only when `acked` moved forward.
// Covering test: test/levels-answers.test.ts.
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import {
  NAME_FIRST,
  answerJson,
  answerOf,
  belowAnswer,
  MAX_ORDERS_IN_ANSWER,
  NO_NEW_ORDER,
  childById,
  mainOnly,
  ordersDue,
  pendingFor,
  readAnswer,
  takeAnswer,
  extSig,
  NO_NEW_EXT,
  splitExt,
  withExtDown,
  type Answer,
  type ExtPayload,
  type Order,
  type OrgFile,
  type Seq,
  type TakeFacts,
} from '../../../core/org';
import { NO_NEW_VIEWS, sharedSig } from '../../../core/org/analysesShared';
import type { Shares } from '../../../core/org/answers';
import { NO_NEW_SHARED, sameShared, stampShared } from '../../../core/analytics/share';
import type { SavedAnalysis } from '../../../core/analytics/types';
import type { SavedView } from '../../../core/tableview/savedView';
import { writeDurable } from '../../files';
import { ANSWER_EXT, freeName, packName } from './names';

/** L4.4: the seats of the unit held by soldiers of the child `childId` (main: `extFor`), or nothing for an app that does not send them. */
export type ExtOf = (childId: string) => ExtPayload | undefined;

/** What the company needs to read an answer: the head of its journal (read from the flushed file), and the prune of the rows. */
export interface AnswerEnv {
  head: () => Promise<{ base: string; next: number }>;
  /** Deletes the journal rows up to `n` and writes the file (`Store.pruneJournal`). */
  prune: (n: number) => void;
  /**
   * L3.5a: runs the orders of the answer on this office (main: the command `takeOrders`). `ok: false` with `NO_NEW_ORDER` is
   * quiet (every order was done before); another error is a line of the take.
   */
  /**
   * L3.9: puts the analyses the office above shares into this office (main: the command `takeSharedAnalyses`). Called only for an
   * answer that has the field; the caller has already seen that the list changed.
   */
  analyses?: (
    from: { office: string; name: string },
    list: SavedAnalysis[],
  ) => { ok: true } | { ok: false; error: string };
  /** L3.9: the analyses this office keeps from `office` now (to see if the answer changes them). */
  heldFrom?: (office: string) => readonly SavedAnalysis[];
  /** The same as `analyses` and `heldFrom` for the saved views (`takeSharedViews`). */
  views?: (from: { office: string; name: string }, list: SavedView[]) => { ok: true } | { ok: false; error: string };
  heldViews?: (office: string) => readonly SavedView[];
  /** L4.4: puts the unit's seats for this office into its duty log (main: the command `takeExt`); `NO_NEW_EXT` is quiet. */
  /** `text` = the history line when the seats changed something (L5.7: the take line says it, also on an old position). */
  ext?: (from: { id: string; name: string }, ext: ExtPayload) => { ok: true; text?: string } | { ok: false; error: string };
  /** L5.3: the office above confirmed the position `seq` of the office `id` below this one: its queue files up to it go (relayUp.ts `queuePrune`). */
  pruneQueue?: (id: string, seq: Seq) => void;
  orders?: (
    from: string,
    fromName: string,
    orders: Order[],
  ) => { ok: true; done: number; failed: number } | { ok: false; error: string };
}

/** The bytes of an answer file. */
export const makeAnswer = (a: Answer): Buffer => gzipSync(JSON.stringify(a));

/** An answer from its bytes, or null when the file is not one. Never throws. */
export function readAnswerBytes(bytes: Uint8Array): Answer | null {
  try {
    return readAnswer(JSON.parse(gunzipSync(bytes).toString('utf8')));
  } catch {
    return null;
  }
}

/** The `.gila` files of a folder (full paths, by name); empty when the folder cannot be read. */
export function answerFilesIn(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((n) => n.toLowerCase().endsWith(ANSWER_EXT))
      .sort()
      .map((n) => path.join(dir, n));
  } catch {
    return [];
  }
}

/**
 * Writes the answer of this office for the child `childId` into `dir` (made if missing).
 * @returns the file, or the Greek reason: no such child, the child sent no position (an older app: no answer), no own name.
 */
export function writeAnswer(
  dir: string,
  org: OrgFile,
  childId: string,
  at: string,
  appVersion: string,
  ordersOut: readonly Order[] = [],
  shared?: readonly SavedAnalysis[] | Shares,
  ext?: ExtOf,
): { ok: true; file: string } | { ok: false; error: string } {
  const gate = mainOnly(org, 'γράφει απαντήσεις στα γραφεία κάτω από αυτό'); // L3.1a
  if (gate) return { ok: false, error: gate };
  const child = childById(org, childId);
  if (!child) return { ok: false, error: 'Αυτό το γραφείο δεν είναι κάτω από εσένα.' };
  if (child.noApp) return { ok: false, error: `Το «${child.name}» δεν έχει εφαρμογή: δεν παίρνει απάντηση.` }; // L6.3
  if (!org.self.name) return { ok: false, error: NAME_FIRST };
  const said = answerOf(child);
  if (!said)
    return { ok: false, error: `Το «${child.name}» δεν έχει στείλει ακόμα πακέτο με θέση: δεν υπάρχει απάντηση.` };
  const { id, level, name } = child;
  const meta = { v: 1 as const, kind: 'answer' as const, from: org.self, to: { id, level, name }, at, appVersion };
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(
      dir,
      freeName(packName(org.self.name, name || 'Γραφείο', at, ANSWER_EXT), (n) => fs.existsSync(path.join(dir, n))),
    );
    // L3.5a: the orders to this child that its copy does not say are done (at most `MAX_ORDERS_IN_ANSWER`; the rest go next time)
    const orders = pendingFor(ordersOut, id, child.ordersDone ?? []).slice(0, MAX_ORDERS_IN_ANSWER);
    writeDurable(file, makeAnswer(answerJson(meta, said, orders, shared, ext?.(id), belowAnswer(org, id))));
    return { ok: true, file };
  } catch (e) {
    return {
      ok: false,
      error: 'Δεν γράφτηκε η απάντηση στο ' + dir + ': ' + (e instanceof Error ? e.message : String(e)),
    };
  }
}

/** Deletes the `.gila` files in `dir` that this office wrote for `toId`, except `keep`. Other files, other offices and unreadable files stay. */
export function tidyAnswers(dir: string, selfId: string, toId: string, keep: string): void {
  for (const file of answerFilesIn(dir)) {
    if (path.resolve(file) === path.resolve(keep)) continue;
    try {
      const a = readAnswerBytes(fs.readFileSync(file));
      if (a && a.meta.from.id === selfId && a.meta.to.id === toId) fs.rmSync(file);
    } catch (e) {
      console.error('org: παλιά απάντηση', e);
    }
  }
}

/**
 * The shared folder: one answer for each child in `ids` (an office that sent no position gets none), and the older answers to
 * the same child go. A failure of one child is only logged: the others still get theirs.
 * @returns the files written, each with the child it is for.
 */
export function answerEach(
  dir: string,
  org: OrgFile,
  ids: readonly string[],
  at: string,
  appVersion: string,
  ordersOut: readonly Order[] = [],
  shared?: readonly SavedAnalysis[] | Shares,
  ext?: ExtOf,
): { id: string; file: string }[] {
  const out: { id: string; file: string }[] = [];
  for (const id of ids) {
    if (!childById(org, id) || !answerOf(childById(org, id)!)) continue;
    const r = writeAnswer(dir, org, id, at, appVersion, ordersOut, shared, ext);
    if (!r.ok) {
      console.error('org: απάντηση', r.error);
      continue;
    }
    tidyAnswers(dir, org.self.id, id, r.file);
    out.push({ id, file: r.file });
  }
  return out;
}

/**
 * L3.9: the children answered before whose last answer carried another list of shared analyses (`answered.an` against
 * `sharedSig`), so a change of the list reaches them with the next round even when they sent no package.
 */
export const analysesWaiting = (org: OrgFile, list: readonly SavedAnalysis[]): string[] => {
  const sig = sharedSig(list);
  return org.children.filter((c) => !c.noApp && c.answered && (c.answered.an ?? '') !== sig).map((c) => c.id);
};

/** The same as `analysesWaiting` for the saved views (`answered.vw`). */
export const viewsWaiting = (org: OrgFile, list: readonly SavedView[]): string[] => {
  const sig = sharedSig(list);
  return org.children.filter((c) => !c.noApp && c.answered && (c.answered.vw ?? '') !== sig).map((c) => c.id);
};

/**
 * L4.4: the children answered before whose last answer carried other unit seats (`answered.ext` against `extSig` of what the
 * unit holds for them now), so a fill that moves a company soldier reaches the company with the next round.
 */
export const extWaiting = (org: OrgFile, ext: ExtOf): string[] =>
  org.children.filter((c) => !c.noApp && c.answered && (c.answered.ext ?? '') !== extSig(ext(c.id)?.rows ?? [])).map((c) => c.id);

/** The children that need an answer only for their orders (see `ordersDue`): they sent no package this round. */
export const ordersWaiting = (org: OrgFile, ordersOut: readonly Order[]): string[] =>
  ordersOut.length ? org.children.filter((c) => !c.noApp && ordersDue(ordersOut, c)).map((c) => c.id) : []; // L6.3: an office with no app gets no answer

/** The result of taking one answer, in the shape of `TakeResult` of packs.ts. */
export type AnswerTaken =
  | { ok: true; status: 'new' | 'old'; org: OrgFile; text: string; facts?: TakeFacts }
  | { ok: false; error: string };

/** «Θέσεις για τα γραφεία κάτω από εσένα: 3. Φεύγουν με την επόμενη απάντηση.» (L5.7): the seats a middle office passes on. */
function downWords(down: Record<string, ExtPayload>): string {
  const n = Object.values(down).reduce((sum, p) => sum + p.rows.length, 0);
  return n === 0
    ? 'Δεν έχει πια θέσεις για τα γραφεία κάτω από εσένα: φεύγει με την επόμενη απάντηση.'
    : `Θέσεις για τα γραφεία κάτω από εσένα: ${n}. Φεύγουν με την επόμενη απάντηση.`;
}

/**
 * The company reads an answer. When `acked` moved forward the journal rows up to it are deleted (`env.prune`); the caller saves
 * the org file. A file that is not an answer is refused.
 */
export async function takeAnswerBytes(org: OrgFile, bytes: Uint8Array, env: AnswerEnv): Promise<AnswerTaken> {
  const gate = mainOnly(org, 'διαβάζει απαντήσεις'); // L3.1a
  if (gate) return { ok: false, error: gate };
  const a = readAnswerBytes(bytes);
  if (!a) return { ok: false, error: 'Το αρχείο δεν είναι απάντηση του Γραφείου Λοχία.' };
  const r = takeAnswer(org, a.needFull ? { base: '', next: 0 } : await env.head(), a);
  if (!r.ok) return r;
  if (r.acked !== undefined) env.prune(r.acked);
  for (const p of r.pruned ?? []) env.pruneQueue?.(p.id, p.seq); // L5.3
  const kind = a.needFull ? 'answerFull' : r.status === 'new' ? 'answer' : 'answerOld';
  const facts: TakeFacts = { kind, office: a.meta.from.name };
  // L3.5a: the orders are idempotent by id, so they run also when the position of the answer is old
  if (a.orders?.length && env.orders) {
    const done = env.orders(a.meta.from.id, a.meta.from.name, a.orders);
    if (done.ok) facts.orders = { done: done.done, failed: done.failed };
    else if (done.error !== NO_NEW_ORDER) {
      console.error('org: εντολές', done.error);
      facts.orders = { done: 0, failed: a.orders.length, error: done.error };
    }
  }
  // L3.9: only when the answer has the field AND it differs from what we hold; an older unit (no field) changes nothing
  if (a.analyses && env.analyses) {
    const office = a.meta.from.id;
    const list = stampShared(office, a.meta.from.name, a.analyses);
    if (!env.heldFrom || !sameShared(env.heldFrom(office), list)) {
      const done = env.analyses({ office, name: a.meta.from.name }, a.analyses);
      if (!done.ok && !done.error.includes(NO_NEW_SHARED)) console.error('org: αναλύσεις', done.error);
    }
  }
  if (a.views && env.views) {
    const office = a.meta.from.id;
    const list = stampShared(office, a.meta.from.name, a.views);
    if (!env.heldViews || !sameShared(env.heldViews(office), list)) {
      const done = env.views({ office, name: a.meta.from.name }, a.views);
      if (!done.ok && !done.error.includes(NO_NEW_VIEWS)) console.error('org: προβολές', done.error);
    }
  }
  // L4.4: only when the answer has the field; an older unit (no field) changes nothing. `takeAnswer` has already checked the parent.
  // L5.6: the rows of offices below this one are not counted here: they are kept in `extDown` of the child that leads to them.
  let outOrg = r.org;
  let extLine = '';
  if (a.ext) {
    const { own, down } = splitExt(r.org, a.ext, a.meta.from.id);
    const done = env.ext?.({ id: a.meta.from.id, name: a.meta.from.name }, own);
    if (done && !done.ok && !done.error.includes(NO_NEW_EXT)) console.error('org: υπηρεσίες μονάδας', done.error);
    outOrg = withExtDown(r.org, down);
    // L5.7 (found by the test by use): an answer with only seats has an old position; the line must not say «δεν άλλαξε κάτι»
    extLine = [done?.ok ? done.text : '', outOrg !== r.org ? downWords(down) : ''].filter(Boolean).join(' ');
  }
  const text = !extLine ? r.text : r.status === 'old' ? extLine : r.text + ' ' + extLine;
  return { ok: true, status: r.status, org: outOrg, text, facts };
}

// Taking a package into the COPY of one office: the checks and the writes both a child and an office further below use.
//
// Purpose: `prepareChanges` (a package of changes: apply, already had, or a full package is needed), `prepareFull` (a full
//   package written over the copy unless it came before), `TakeEnv`, `ApplyJob`, `TakeResult`, `Prepared`.
// Does NOT: read package bytes (packWire.ts), find the office a package is from (packs.ts, relayTake.ts), open dialogs.
//   Never touches `data/ilh.db`.
// Owner layer: main (architecture), `features/org`.
// Why (L5.3): the copy of an office further below is taken with the SAME rules as a child's. The code takes a «copy record»
//   (`ChildOffice`; a `BelowOffice` is one with `up` and `via` that stay as they are) and an `Put` that says where in the org
//   file the record lives (`children` or `below`), so there is one place for `takePlan`, `takeFullPlan`, `ilh.prev.db` and the
//   `.tmp` check.
// Covering test: test/levels-pack.test.ts, test/levels-changes.test.ts, test/levels-relay.test.ts.
import fs from 'fs';
import path from 'path';
import {
  comparePrints,
  judgeOffice,
  takeFullPlan,
  takePlan,
  type AreaId,
  type ChangeRow,
  type ChangeSeq,
  type ChildOffice,
  type DataPrint,
  type OrgFile,
  type PackMeta,
  type Seq,
  type TakeFacts,
} from '../../../core/org';
import type { ISODate } from '../../../shared/dates';
import type { ApplyResult } from '../../shared/db/applyChanges';
import type { FilePrint } from '../../shared/db/dataPrint';
import { copyDurable, writeDurable } from '../../files';

/** The newest database version this app can read (`SCHEMA_VERSION`; main passes it, a test may pass another). */
export interface TakeEnv {
  dataDir: string;
  schema: number;
  /** `null` = the file is a good database, else the reason. */
  validate: (file: string) => string | null;
  /** L3.5a: the ids of the orders a copy file says it did (the worker job `ordersDone`); without it `ordersDone` of a child stays as it was. */
  doneOf?: (file: string) => Promise<{ ids: string[]; bad: { id: string; why: string }[] }>;
  /** The fingerprint of a copy that a full package wrote (the worker job `dataPrint`); without it nothing is checked. */
  print?: (file: string) => Promise<FilePrint>;
  /** L6.3: the time of a take and the day of the app, for a filled Excel form; without it the real clock (a test gives its own). */
  clock?: () => { at: string; today: ISODate };
}

/** The result of taking one package: the org file to save (changed for status `new`, and for `old` when a full package is needed). */
export type TakeResult =
  | { ok: true; status: 'new' | 'old'; org: OrgFile; text: string; facts?: TakeFacts }
  | { ok: false; error: string };

/** What the worker does with a copy: the file and the rows to put into it. */
export interface ApplyJob {
  live: string;
  rows: ChangeRow[];
  /** The sender's fingerprint, when the package has one: the same job compares the copy with it. */
  print?: DataPrint;
}

export type Apply = (job: ApplyJob) => Promise<ApplyResult>;

export type Prepared = { done: TakeResult } | { job: ApplyJob; finish: (result: ApplyResult) => TakeResult };

/** Changes the record of an office in the org file (a child in `children`, an office further below in `below`). */
export type Put = (org: OrgFile, id: string, f: (c: ChildOffice) => ChildOffice) => OrgFile;

/** `Put` for a direct child. */
export const putChild: Put = (org, id, f) => ({ ...org, children: org.children.map((c) => (c.id === id ? f(c) : c)) });

/** `Put` for an office further below: `up` and `via` stay (the record is read as a `ChildOffice`, the spread keeps them). */
export const putBelow: Put = (org, id, f) => ({
  ...org,
  below: (org.below ?? []).map((b) => (b.id === id ? (f(b) as typeof b) : b)),
});

export const isChangeSeq = (s: Seq | ChangeSeq | undefined): s is ChangeSeq => !!s && 'from' in s;

const noSeq = (c: ChildOffice): ChildOffice => {
  const { seq: _s, needFull: _n, check: _c, ...rest } = c;
  return rest;
};

/** The record with the verdict on its copy (none: the check goes); a difference that a full package may repair asks for one. */
function withCheck(c: ChildOffice, mark: DataPrint, areas: AreaId[] | null, full: boolean, at: string): ChildOffice {
  const { check: prev, ...rest } = c;
  const j = judgeOffice(prev, mark, areas, full, at);
  return { ...rest, ...(j.check && { check: j.check }), ...(j.ask && { needFull: true as const }) };
}

/** After a FULL package: the copy it wrote against the sender's fingerprint (a package of changes is checked in its own job). */
export async function checkFull(
  env: TakeEnv,
  res: TakeResult,
  id: string,
  meta: PackMeta,
  put: Put = putChild,
): Promise<TakeResult> {
  const mark = meta.print;
  if (!env.print || !mark || meta.kind || !res.ok || res.status !== 'new') return res;
  try {
    const copy = await env.print(path.join(env.dataDir, 'orgs', id, 'ilh.db'));
    const areas = comparePrints(mark, { ...copy.mark, n: mark.n });
    return { ...res, org: put(res.org, id, (c) => withCheck(c, mark, areas, true, meta.at)) };
  } catch (e) {
    console.error('org: έλεγχος αντιγράφου', e);
    return res;
  }
}

const seen = (child: ChildOffice, org: OrgFile, text: string, kind: 'seen' | 'needFull' = 'seen'): Prepared => ({
  done: {
    ok: true,
    status: 'old',
    org,
    text: text.replace('{name}', child.name),
    facts: { kind, office: child.name, ...(child.last && { copyAt: child.last.at }) },
  },
});

/** A package of changes: apply (a job for the worker), already had, or a full package is needed. */
export function prepareChanges(
  org: OrgFile,
  child: ChildOffice,
  meta: PackMeta,
  rows: ChangeRow[],
  dir: string,
  fileName: string,
  put: Put = putChild,
): Prepared {
  const got = meta.seq;
  if (!isChangeSeq(got) || rows.length !== got.to - got.from + 1)
    return { done: { ok: false, error: 'Το πακέτο αλλαγών δεν είναι σωστό.' } };
  const live = path.join(dir, 'ilh.db');
  const what = fs.existsSync(live) ? takePlan(child.seq, got) : 'needFull';
  if (what === 'old') return seen(child, org, 'Το πακέτο του «{name}» το έχεις ήδη.');
  if (what === 'needFull') {
    const next = put(org, child.id, (c) => ({ ...c, needFull: true }));
    return seen(child, next, 'Χρειάζεται πλήρες πακέτο από «{name}».', 'needFull');
  }
  const have = child.seq?.n ?? 0;
  const take = rows.filter((r) => r.n > have);
  return {
    job: { live, rows: take, ...(meta.print?.n === got.to && { print: meta.print }) },
    finish: (result) => {
      const error = typeof result === 'string' ? result : null;
      const areas = result && typeof result === 'object' ? result.differ : null;
      if (error) return { ok: false, error: 'Οι αλλαγές δεν μπήκαν στο αντίγραφο: ' + error };
      const next = put(org, child.id, (c) => {
        const { needFull: _n, check, ...rest } = c;
        const taken = {
          ...rest,
          seq: { base: got.base, n: got.to },
          last: { at: meta.at, file: fileName, rows: take.length },
        };
        if (!meta.print) return taken; // an older sender: nothing to show
        return withCheck({ ...taken, ...(check && { check }) }, meta.print, areas, false, meta.at);
      });
      const text = `Οι αλλαγές του «${child.name}» διαβάστηκαν (${take.length} αλλαγές).`;
      return {
        ok: true,
        status: 'new',
        org: next,
        text,
        facts: { kind: 'changes', office: child.name, rows: take.length, at: meta.at },
      };
    },
  };
}

/** A full package: written over the copy, unless it came before. */
export function prepareFull(
  env: TakeEnv,
  org: OrgFile,
  child: ChildOffice,
  meta: PackMeta,
  db: Buffer,
  dir: string,
  fileName: string,
  put: Put = putChild,
): Prepared {
  if (meta.seq && !isChangeSeq(meta.seq)) {
    // the full package that repairs a copy that differs stands on the same position: it is taken
    const repairs =
      child.needFull &&
      child.check?.state === 'differ' &&
      child.seq?.base === meta.seq.base &&
      child.seq.n === meta.seq.n;
    if (!repairs && takeFullPlan(child.seq, meta.seq) === 'old')
      return seen(child, org, 'Το πακέτο του «{name}» το έχεις ήδη.');
  } else if (child.last && meta.at <= child.last.at) {
    return seen(child, org, 'Το πακέτο του «{name}» δεν είναι νεότερο από αυτό που έχεις.');
  }
  const live = path.join(dir, 'ilh.db');
  const tmp = path.join(dir, 'ilh.in.db');
  fs.mkdirSync(dir, { recursive: true });
  try {
    writeDurable(tmp, db);
    const bad = env.validate(tmp);
    if (bad) return { done: { ok: false, error: 'Το πακέτο δεν έχει καλή βάση: ' + bad } };
    if (fs.existsSync(live)) copyDurable(live, path.join(dir, 'ilh.prev.db'));
    fs.renameSync(tmp, live);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  // a full package with no position leaves the copy at an unknown place: the next package of changes asks for a full one
  const seq = meta.seq && !isChangeSeq(meta.seq) ? meta.seq : undefined;
  const next = put(org, child.id, (c) => ({
    ...noSeq(c),
    last: { at: meta.at, file: fileName, full: true as const },
    ...(seq && { seq }),
  }));
  const facts: TakeFacts = { kind: 'full', office: child.name, at: meta.at };
  return { done: { ok: true, status: 'new', org: next, text: `Το πακέτο του «${child.name}» διαβάστηκε.`, facts } };
}

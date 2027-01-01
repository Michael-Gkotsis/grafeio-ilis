// Test world of the relay (L5.3): a chain or tree of offices, each with a real Store on a temp folder, a real journal, and
// the real send / take / answer code. Files are carried by hand, so a test can lose, double, delay or change them.
// Purpose: `makeWorld`, `Node`, `edit`, `send`, `deliver`, `answerBack`, `round`, `settle`, `view` (state of a database file).
// Does NOT: use Electron; the IPC and the poll timer are thin and not tested here.
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { gzipSync } from 'zlib';
import { Store } from '../../src/main/db';
import { SCHEMA_VERSION } from '../../src/main/shared/db/schema';
import { loadState } from '../../src/main/shared/db/loadState';
import { applyChangesFile } from '../../src/main/shared/db/applyChanges';
import { peekJournal } from '../../src/main/shared/db/journalPeek';
import { printFile } from '../../src/main/shared/db/dataPrint';
import { takePackAsync, type TakeResult } from '../../src/main/features/org/packs';
import { sendPackage } from '../../src/main/features/org/sendPack';
import { buildRelay, queuePrune } from '../../src/main/features/org/relayUp';
import { takeAnswerBytes, writeAnswer, type AnswerEnv } from '../../src/main/features/org/receipts';
import type { Office, OrgFile } from '../../src/core/org';
import type { AppState } from '../../src/shared/domain';
import { fakePeople } from '../fixtures';

export const WASM = path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
export const tmp = (p = 'gil-relay-'): string => fs.mkdtempSync(path.join(os.tmpdir(), p));

/** One office: its Store (the folder is also its data folder, so copies are in `dir/orgs/<id>/`), org file and a folder for its packages. */
export interface Node {
  id: string;
  office: Office;
  st: Store;
  dir: string;
  out: string;
  org: OrgFile;
  ans: AnswerEnv;
}

let SQL: SqlJsStatic | null = null;
export async function sqlJs(): Promise<SqlJsStatic> {
  SQL ??= await initSqlJs({ locateFile: () => WASM });
  return SQL;
}

let clock = 0;
/** A stamp that grows with every call. */
export const stampNow = (): string => {
  clock++;
  return `2026-12-17T${String(Math.floor(clock / 3600) % 24).padStart(2, '0')}:${String(Math.floor(clock / 60) % 60).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`;
};

const tierLevel = (tier: number): Office['level'] => (tier >= 50 ? 'brigade' : tier >= 40 ? 'unit' : 'company');

/** A node with a journal; `parent` = the office above (the org of the parent must list it as a child: `link`). */
export async function makeNode(id: string, tier: number, parent?: Node): Promise<Node> {
  const dir = tmp();
  const st = new Store(dir, WASM);
  await st.open();
  st.setJournal({ office: id, desk: 'main' });
  const office: Office = { id, level: tierLevel(tier), tier, name: 'Γραφείο ' + id };
  const node: Node = {
    id,
    office,
    st,
    dir,
    out: tmp(),
    org: { self: office, ...(parent && { parent: parent.office }), children: [], remindDays: 1 },
    ans: {
      head: async () => {
        st.flush();
        return (await peekJournal(WASM, path.join(dir, 'ilh.db'))).head;
      },
      prune: (n) => st.pruneJournal(n),
      pruneQueue: (oid, seq) => queuePrune(dir, oid, seq),
    },
  };
  if (parent) parent.org = { ...parent.org, children: [...parent.org.children, office] };
  return node;
}

/** A chain top -> ... -> bottom: tiers 50, 40, 30, 20. */
export async function makeChain(ids: string[]): Promise<Node[]> {
  const nodes: Node[] = [];
  let tier = 50;
  for (const id of ids) {
    nodes.push(await makeNode(id, tier, nodes[nodes.length - 1]));
    tier -= 10;
  }
  return nodes;
}

/** One small change in the state of the node (a person added, or a guard written). */
export function edit(n: Node, k: number): void {
  const s = n.st.state;
  const id = Math.max(0, ...s.people.map((p) => p.id)) + 1;
  if (k % 2 === 0) n.st.commit({ ...s, people: [...s.people, { ...fakePeople(id)[id - 1], id }] });
  else
    n.st.commit({
      ...s,
      guards: { ...s.guards, [`2026-12-${String(1 + (k % 28)).padStart(2, '0')}`]: { a: k, b: k + 1 } },
    });
}

// as envs.ts: the copy is compared with the mark of the package
const tenv = (n: Node) => ({
  dataDir: n.dir,
  schema: SCHEMA_VERSION,
  validate: (f: string) => n.st.validate(f),
  print: (f: string) => printFile(WASM, f, true),
});

/** The node writes a package for its parent into its `out` folder (the real code: plan, relay, tree). Returns the file. */
export async function send(n: Node): Promise<string> {
  n.st.flush();
  const file = path.join(n.dir, 'ilh.db');
  const peek = await peekJournal(WASM, file, n.org.acked, true);
  const at = stampNow();
  const env = { schema: SCHEMA_VERSION, appVersion: 't' };
  const relay = buildRelay(n.dir, n.org, at, env.schema, env.appVersion);
  const r = sendPackage(
    n.out,
    n.org,
    at,
    env,
    peek,
    fs.statSync(file).size,
    () => fs.readFileSync(file),
    () => JSON.stringify(n.st.state.settings),
    relay,
    () => peek.mark,
  );
  if (!r.ok) throw new Error(r.error);
  n.org = r.org;
  return r.file;
}

/** The parent takes a package file. Returns the result. */
export async function deliver(parent: Node, file: string): Promise<TakeResult> {
  const r = await takePackAsync(tenv(parent), parent.org, fs.readFileSync(file), path.basename(file), (j) =>
    applyChangesFile(WASM, j.live, j.rows, j.print),
  );
  if (r.ok) parent.org = r.org;
  return r;
}

/** The parent writes its answer to a child; the child reads it. `strip` removes fields of the answer (an older parent). */
export async function answerBack(parent: Node, child: Node, strip: string[] = []): Promise<void> {
  const w = writeAnswer(parent.out, parent.org, child.id, stampNow(), 't');
  if (!w.ok) return; // the parent holds no position yet
  let bytes = fs.readFileSync(w.file);
  if (strip.length) {
    const { gunzipSync } = await import('zlib');
    const json = JSON.parse(gunzipSync(bytes).toString('utf8')) as Record<string, unknown>;
    for (const k of strip) delete json[k];
    bytes = gzipSync(JSON.stringify(json));
  }
  const r = await takeAnswerBytes(child.org, bytes, child.ans);
  if (r.ok) child.org = r.org;
}

/** One round: the child sends, the parent takes, the parent answers, the child reads the answer. */
export async function round(child: Node, parent: Node, strip: string[] = []): Promise<string> {
  const file = await send(child);
  await deliver(parent, file);
  await answerBack(parent, child, strip);
  return file;
}

/** Rounds from the bottom of the chain up, `times` times: every copy converges. */
export async function settle(chain: Node[], times = 4, strip: string[] = []): Promise<void> {
  for (let t = 0; t < times; t++) for (let i = chain.length - 1; i > 0; i--) await round(chain[i], chain[i - 1], strip);
}

/** The state in a database file. */
export async function view(file: string): Promise<AppState> {
  const db = new (await sqlJs()).Database(fs.readFileSync(file));
  try {
    return loadState(db);
  } finally {
    db.close();
  }
}

/** The state of the copy that `holder` keeps of `id`. */
export const copyOf = (holder: Node, id: string): Promise<AppState> =>
  view(path.join(holder.dir, 'orgs', id, 'ilh.db'));
/** The own state of a node (flushed). */
export const ownOf = (n: Node): Promise<AppState> => {
  n.st.flush();
  return view(path.join(n.dir, 'ilh.db'));
};

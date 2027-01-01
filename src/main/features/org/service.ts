// Writing and reading the packages of the office exchange, for a folder or a list of files.
//
// Purpose: `writePack` (a package into a folder), `packFilesIn`, `takeFiles` (the packages the user picked or a USB
//   holds), `pollFolder` (the shared folder: only packages addressed to this office, read ones move to `Διαβάστηκαν`);
//   L2.7: the same functions read answers `.gila` from above (`AnswerEnv`), and `pollFolderAsync` writes the answers down.
// Does NOT: open dialogs (ipc.ts), flush the database, or decide when to poll (poll.ts).
// Owner layer: main (architecture), `features/org`. Takes `TakeEnv` and the org file; returns the new org file, the
//   caller saves it.
// Why: one rule for all three places (file, USB, shared folder): the checks are in `takePack`.
// Covering test: test/levels-pack.test.ts.
import fs from 'fs';
import path from 'path';
import {
  NAME_FIRST,
  extSig,
  mainOnly,
  parentAt,
  markAnswered,
  relayMode,
  treeOf,
  type ChangeRow,
  type ChangeSeq,
  type Order,
  type OrgFile,
  type PackMeta,
  type Seq,
} from '../../../core/org';
import type { TakeLine } from '../../../shared/ipc/org';
import { writeDurable } from '../../files';
import { ANSWER_EXT, PACK_EXT, READ_DIR, freeName, packName } from './names';
import { unreadableOf, unsentOf } from './badFiles';
import type { SavedView } from '../../../core/tableview/savedView';
import { sharedSig } from '../../../core/org/viewsShared';
import {
  viewsWaiting,
  extWaiting,
  answerEach,
  answerFilesIn,
  ordersWaiting,
  readAnswerBytes,
  takeAnswerBytes,
  type AnswerEnv,
  type ExtOf,
} from './receipts';
import { isCarrierName } from '../../../core/org/xlCarrier';
import { carrierBytes, hiddenOf, markerOf, NOT_XL, senderOfCarrier } from './xlTake';
import { takeForm } from './formTake';
import { stamp } from './stamp';
import { today } from '../../../shared/dates';
import type { DataPrint } from '../../../core/org/dataPrint';
import type { PicItem } from './packPics';
import { makeChangePack, makePack, readAnyPack, takePack, takePackAsync, type Apply, type TakeEnv } from './packs';
import type { RelayItem, SumsItem } from './packWire';

/** The package meta of this office for the office above (`at` = 'YYYY-MM-DDTHH:MM:SS'), or the Greek reason there is none. */
function metaFor(
  org: OrgFile,
  at: string,
  env: { schema: number; appVersion: string },
): { ok: true; meta: PackMeta } | { ok: false; error: string } {
  const gate = mainOnly(org, 'στέλνει πακέτα ' + parentAt(org.parent)); // L3.1a: writePack and writeChangePack both come through here
  if (gate) return { ok: false, error: gate };
  if (!org.parent) return { ok: false, error: 'Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.' };
  if (!org.self.name) return { ok: false, error: NAME_FIRST };
  // L5.3: the offices below, so the office above can keep their copies; none for a company alone. An office that had offices
  // below (`relayMode` 'on') and has none now says `tree: []`, so the office above lets them go.
  const tree = treeOf(org);
  return {
    ok: true,
    meta: {
      v: 1,
      from: org.self,
      to: org.parent,
      at,
      schema: env.schema,
      appVersion: env.appVersion,
      ...(org.inviteId && org.inviteId !== org.self.id && { invite: org.inviteId }),
      ...((tree.length > 0 || relayMode(org) === 'on') && { tree }),
    },
  };
}

/** Writes `bytes` into a free file name of `dir` (made if missing). */
function putPack(
  dir: string,
  org: OrgFile,
  at: string,
  bytes: Buffer,
): { ok: true; file: string } | { ok: false; error: string; code?: string } {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(
      dir,
      freeName(packName(org.self.name, org.parent?.name || 'Γραφείο', at), (n) => fs.existsSync(path.join(dir, n))),
    );
    writeDurable(file, bytes);
    return { ok: true, file };
  } catch (e) {
    return {
      ok: false,
      code: (e as NodeJS.ErrnoException).code,
      error: 'Δεν γράφτηκε το πακέτο στο ' + dir + ': ' + (e instanceof Error ? e.message : String(e)),
    };
  }
}

/**
 * Writes a FULL package for the office above into `dir`. `seq` (L2.6) = the journal position of `db`, written in the meta
 * so the receiver can tell a package that came before without a clock.
 */
export function writePack(
  dir: string,
  org: OrgFile,
  db: Uint8Array,
  at: string,
  env: { schema: number; appVersion: string },
  seq?: Seq,
  relay?: readonly RelayItem[],
  sums?: readonly SumsItem[],
  print?: DataPrint,
  pics?: readonly PicItem[],
): { ok: true; file: string } | { ok: false; error: string } {
  const m = metaFor(org, at, env);
  if (!m.ok) return m;
  const meta: PackMeta = { ...m.meta, ...(seq && { seq }), ...(print && print.n === seq?.n && { print }) };
  return putPack(dir, org, at, makePack(meta, db, relay, sums, pics));
}

/** Writes a package of CHANGES (rows `seq.from`..`seq.to`, nothing else) for the office above (L2.6). `schema` is the one of this app. */
export function writeChangePack(
  dir: string,
  org: OrgFile,
  rows: readonly ChangeRow[],
  seq: ChangeSeq,
  desk: string,
  at: string,
  env: { schema: number; appVersion: string },
  relay?: readonly RelayItem[],
  sums?: readonly SumsItem[],
  print?: DataPrint,
  pics?: readonly PicItem[],
): { ok: true; file: string } | { ok: false; error: string } {
  const m = metaFor(org, at, env);
  if (!m.ok) return m;
  const meta: PackMeta = { ...m.meta, kind: 'changes', seq, desk, ...(print?.n === seq.to && { print }) };
  return putPack(dir, org, at, makeChangePack(meta, rows, relay, sums, pics));
}

/** The `.gil` files of a folder (full paths, by name); empty when the folder cannot be read. */
export function packFilesIn(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((n) => n.toLowerCase().endsWith(PACK_EXT))
      .sort()
      .map((n) => path.join(dir, n));
  } catch {
    return [];
  }
}

/** The `.xlsx` files of a folder that may be Excel packages (the name holds « προς »): full paths, by name. */
export function carrierFilesIn(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter(isCarrierName)
      .sort()
      .map((n) => path.join(dir, n));
  } catch {
    return [];
  }
}

const isXlsx = (name: string): boolean => name.toLowerCase().endsWith('.xlsx');

type Taker = (
  org: OrgFile,
  bytes: Uint8Array,
  name: string,
) => ReturnType<typeof takePack> | Promise<ReturnType<typeof takePack>>;

async function takeOne(take: Taker, org: OrgFile, file: string): Promise<{ org: OrgFile; line: TakeLine }> {
  const name = path.basename(file);
  try {
    const r = await take(org, fs.readFileSync(file), name);
    if (!r.ok) return { org, line: { file: name, status: 'refused', text: r.error } };
    return { org: r.org, line: { file: name, status: r.status, text: r.text, ...(r.facts && { facts: r.facts }) } };
  } catch (e) {
    return {
      org,
      line: { file: name, status: 'refused', text: 'Δεν διαβάστηκε: ' + (e instanceof Error ? e.message : String(e)) },
    };
  }
}

/** The taker of the app: a package of changes goes into the copy through `apply` (the worker); an answer (`.gila`) through `ans`. */
const takerOf =
  (env: TakeEnv, apply: Apply, ans?: AnswerEnv): Taker =>
  async (org, bytes, name) => {
    // L6.2: an Excel package holds the bytes of a `.gil`; from here on it is taken exactly like one.
    // L6.3: an Excel FORM of an office with no app holds only numbers; the marker row of the hidden sheet tells the two apart.
    if (isXlsx(name)) {
      const h = await hiddenOf(bytes);
      if (!h) return { ok: false, error: NOT_XL };
      if (markerOf(h.cells) === 'form') {
        const now = env.clock?.() ?? { at: stamp(), today: today() };
        return takeForm(env.dataDir, org, h, name, now.at, now.today);
      }
      const u = carrierBytes(h.cells);
      return u.ok ? takePackAsync(env, org, u.bytes, name, apply) : u;
    }
    return name.toLowerCase().endsWith(ANSWER_EXT)
      ? ans
        ? takeAnswerBytes(org, bytes, ans)
        : { ok: false, error: 'Οι απαντήσεις δεν διαβάζονται εδώ.' }
      : takePackAsync(env, org, bytes, name, apply);
  };

/**
 * Takes the packages in the given files, one after the other. Every file gets a line. A package of changes is put into the
 * copy by `apply` (the worker job `applyChanges`); without `apply` it is refused.
 */
export async function takeFilesAsync(
  env: TakeEnv,
  org: OrgFile,
  files: string[],
  apply: Apply,
  ans?: AnswerEnv,
): Promise<{ org: OrgFile; lines: TakeLine[] }> {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of files) {
    const r = await takeOne(takerOf(env, apply, ans), now, file);
    now = r.org;
    lines.push(r.line);
  }
  return { org: now, lines };
}

/** Takes the packages in the given files, one after the other (full packages; `applySync` for a package of changes). */
export function takeFiles(env: TakeEnv, org: OrgFile, files: string[]): { org: OrgFile; lines: TakeLine[] } {
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of files) {
    const name = path.basename(file);
    let line: TakeLine;
    try {
      const r = isXlsx(name)
        ? { ok: false as const, error: 'Τα πακέτα Excel διαβάζονται μόνο από το «Πάρε…».' }
        : takePack(env, now, fs.readFileSync(file), name);
      if (r.ok) now = r.org;
      line = r.ok
        ? { file: name, status: r.status, text: r.text, ...(r.facts && { facts: r.facts }) }
        : { file: name, status: 'refused', text: r.error };
    } catch (e) {
      line = { file: name, status: 'refused', text: 'Δεν διαβάστηκε: ' + (e instanceof Error ? e.message : String(e)) };
    }
    lines.push(line);
  }
  return { org: now, lines };
}

/** Who sent the file, when it is a package or an answer addressed to this office; null otherwise. A file still being copied is «not yet». */
function senderIfMine(file: string, selfId: string): string | null {
  try {
    const bytes = fs.readFileSync(file);
    if (file.toLowerCase().endsWith(ANSWER_EXT)) {
      const a = readAnswerBytes(bytes);
      return a && a.meta.to.id === selfId ? a.meta.from.id : null;
    }
    const p = readAnyPack(bytes);
    return p.ok && p.meta.to.id === selfId ? p.meta.from.id : null;
  } catch {
    return null;
  }
}

/** `senderIfMine` that also opens an Excel package (L6.2). */
async function senderIfMineAsync(file: string, selfId: string): Promise<string | null> {
  if (!isXlsx(file)) return senderIfMine(file, selfId);
  try {
    return await senderOfCarrier(fs.readFileSync(file), selfId);
  } catch {
    return null;
  }
}

/** A package that was read moves into `Διαβάστηκαν` of its folder. */
function moveRead(folder: string, file: string, name: string): void {
  try {
    const done = path.join(folder, READ_DIR);
    fs.mkdirSync(done, { recursive: true });
    fs.renameSync(file, path.join(done, fs.existsSync(path.join(done, name)) ? Date.now() + ' ' + name : name));
  } catch (e) {
    console.error('org: Διαβάστηκαν', e);
  }
}

/** What the unit writes after the poll took packages: the time and the app version of the answer. */
export interface AnswerOut {
  at: () => string;
  appVersion: string;
  /** L3.5a: the orders of this office to the offices below (its `ordersOut`); read at the moment of the poll. */
  orders?: () => readonly Order[];
  /** The saved views this office shares with the offices below; in every answer. */
  views?: () => readonly SavedView[];
  /** L4.4: the unit's seats held by soldiers of a child, for each answer (`extFor`); a child answered before also gets one when they changed. */
  ext?: (org: OrgFile) => ExtOf;
}

/**
 * The shared folder: packages addressed to this office are taken; one that was taken (new or not newer) moves into
 * `Διαβάστηκαν`. A package for another office stays; a refused one stays too (the user can update the app and try again).
 * A package of changes is put into the copy by `apply` (the worker job `applyChanges`). L2.7: answers (`.gila`) from the
 * office above are read with `ans`; with `out`, an answer for each child that sent a package goes into the same folder
 * (`result.answered` = the files written).
 */
export async function pollFolderAsync(
  env: TakeEnv,
  org: OrgFile,
  folder: string,
  apply: Apply,
  ans?: AnswerEnv,
  out?: AnswerOut,
): Promise<{ org: OrgFile; lines: TakeLine[]; answered: string[]; bad?: Record<string, string> }> {
  if (mainOnly(org, '')) return { org, lines: [], answered: [] }; // L3.1a: a desk that is not the main one reads and writes nothing here
  const lines: TakeLine[] = [];
  const from = new Set<string>(); // the children whose package was taken (new, old or a ask for a full one)
  let now = org;
  const bad: Record<string, string> = {}; // office id → what went wrong with its file; the others go on
  for (const file of [...packFilesIn(folder), ...carrierFilesIn(folder), ...answerFilesIn(folder)]) {
    const sender = await senderIfMineAsync(file, now.self.id);
    if (sender === null) {
      const owner = unreadableOf(file, now);
      if (owner) bad[owner] = 'Ένα αρχείο του στον κοινό φάκελο δεν διαβάζεται.';
      continue;
    }
    const r = await takeOne(takerOf(env, apply, ans), now, file);
    now = r.org;
    lines.push(r.line);
    if (r.line.status === 'refused') {
      bad[sender] = r.line.text;
      continue;
    }
    const kind = r.line.facts?.kind;
    if (kind === 'formEmpty') continue; // L6.3: a form with no number yet stays: the clerk may still fill it there
    moveRead(folder, file, r.line.file);
    if (!file.toLowerCase().endsWith(ANSWER_EXT) && kind !== 'form') from.add(sender); // an office with no app gets no answer
  }
  // L3.5a: an office with orders waiting also gets an answer when it sent no package this round, unless the last answer written
  // for it is newer than its newest order (`ordersDue`): one answer carries every order it has not done, so none is sent twice
  const ordersOut = out?.orders?.() ?? [];
  const views = out?.views?.() ?? [];
  // L3.9: also an office whose last answer carried another list of shared views
  const extOf = out?.ext?.(now);
  const due = out
    ? [
        ...ordersWaiting(now, ordersOut),
        ...(out.views ? viewsWaiting(now, views) : []),
        ...(extOf ? extWaiting(now, extOf) : []), // L4.4
      ]
    : [];
  const ids = [...new Set([...from, ...due])].flatMap((id) => (now.children.some((c) => c.id === id) ? [id] : []));
  const at = out?.at();
  const written =
    out && at && ids.length
      ? answerEach(folder, now, ids, at, out.appVersion, ordersOut, { views: out.views && views }, extOf)
      : [];
  // L2.8: each office remembers the answer it wrote, so «Ανταλλαγή» can say what the child still waits for
  if (at)
    now = written.reduce(
      (o, w) => markAnswered(o, w.id, 'folder', at, extSig(extOf?.(w.id)?.rows ?? []), sharedSig(views)),
      now,
    );
  Object.assign(bad, unsentOf(now, ids, written));
  return { org: now, lines, answered: written.map((w) => w.file), bad };
}

/** `pollFolderAsync` for full packages only (a package of changes is refused and stays in the folder). */
export function pollFolder(env: TakeEnv, org: OrgFile, folder: string): { org: OrgFile; lines: TakeLine[] } {
  if (mainOnly(org, '')) return { org, lines: [] }; // L3.1a
  const lines: TakeLine[] = [];
  let now = org;
  for (const file of packFilesIn(folder)) {
    if (senderIfMine(file, now.self.id) === null) continue;
    const r = takeFiles(env, now, [file]);
    now = r.org;
    lines.push(...r.lines);
    if (r.lines[0].status !== 'refused') moveRead(folder, file, r.lines[0].file);
  }
  return { org: now, lines };
}

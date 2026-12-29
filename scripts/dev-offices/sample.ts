// Sample data for one empty office: a «Μονάδα» mode unit with six weeks of history, written like the app writes it.
//
// Purpose: `makeSample`: builds the state with the app's own commands, writes it to the office and sends one package up.
// Does NOT: decide which office gets data (main.ts) or run in the window's process (sampleJob.ts does).
// Owner layer: scripts (dev tool only).
// Why: the database is made in a temp folder and renamed at the end, so a crash leaves the old state. A full office
//   is refused.
// Covering test: test/dev-offices-sample.test.ts.
import { randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';
import { addDays, type ISODate } from '../../src/core/lib/dates';
import { setUnitKind } from '../../src/core/model/unit';
import type { UnitKind } from '../../src/core/model/settings';
import type { AppState } from '../../src/core/model/state';
import { postsOf } from '../../src/core/duty/posts';
import { writeDurable } from '../../src/main/files';
import { Store } from '../../src/main/shared/db';
import { journalCtxOf } from '../../src/main/features/org/journalCtx';
import { loadOrg } from '../../src/main/features/org/orgDisk';
import { makeRandom } from './sampleNames';
import { makeWorld, type Audit, type World } from './sampleRun';
import { setupUnit } from './sampleSetup';
import { addAssets } from './sampleAssets';
import { addForms } from './sampleForms';
import { runDays } from './sampleDays';
import { openToday } from './sampleToday';
import { makeFree } from './sampleFree';
import { dataDirOf, isEmptyData } from './empty';
import { sendUp } from './samplePackage';

export interface SampleInput {
  /** The folder of the office (not of its data). */
  dir: string;
  today: ISODate;
  slot: number;
  /** Header lines, top first: the offices above and this one. */
  lines: [string, string, string];
  kind: UnitKind;
  wasm: string;
  appVersion: string;
}

export interface SampleReport {
  soldiers: number;
  cadre: number;
  /** Commands the app refused (none in a normal run). */
  skipped: string[];
  /** Seats of today with nobody. */
  emptyToday: string[];
}

const BACKUP = 'ilh.πριν-το-δείγμα';
const FORMS = 'Πρότυπα εντύπων';

/** The Monday at least six weeks before `today` (43 to 49 days before). */
export const startOf = (today: ISODate): ISODate => {
  const d = addDays(today, -43);
  return addDays(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
};

async function buildWorld(input: SampleInput, fresh: AppState, formsDir: string): Promise<World> {
  const { today, slot, lines, kind } = input;
  const w = makeWorld({ s: fresh, today, slot, lines, kind, start: startOf(today), rnd: makeRandom(slot * 7919 + 1) });
  setUnitKind({ unitKind: kind });
  setupUnit(w);
  addAssets(w);
  await addForms(w, formsDir);
  const free = makeFree();
  runDays(w, free);
  openToday(w, free);
  return w;
}

/** Copies an existing database aside, never over an older copy. */
function keepOld(dataDir: string): void {
  const db = path.join(dataDir, 'ilh.db');
  if (!fs.existsSync(db)) return;
  let target = path.join(dataDir, BACKUP + '.db');
  for (let n = 2; fs.existsSync(target); n++) target = path.join(dataDir, `${BACKUP} (${n}).db`);
  fs.copyFileSync(db, target, fs.constants.COPYFILE_EXCL);
}

/** `meta.json` as it was, with the history unseen and a new mark for the change journal (`markDbSwap` of the app). */
function writeMetaMark(dataDir: string, swap: string): void {
  const file = path.join(dataDir, 'meta.json');
  let old: object = {};
  try {
    old = JSON.parse(fs.readFileSync(file, 'utf8')) as object;
  } catch {
    /* none yet, or broken: the app reads it as empty too */
  }
  writeDurable(file, JSON.stringify({ ...old, seenAudit: 0, dbSwap: swap }), 4);
}

function addAudits(store: Store, audits: Audit[]): void {
  for (const a of audits) {
    const line = { at: a.at, day: a.day, text: a.text, files: [], source: a.source as never, undoable: false };
    store.addAudit(line, null, false);
  }
}

/** Builds and saves the office in `tmp` (a fresh database first, as the app makes one), then moves it into place. */
async function writeOffice(input: SampleInput, tmp: string): Promise<World> {
  const dataDir = dataDirOf(input.dir);
  const org = loadOrg(dataDir);
  const swap = randomBytes(8).toString('hex');
  const store = new Store(tmp, input.wasm);
  await store.open();
  const w = await buildWorld(input, store.state, path.join(tmp, FORMS));
  // the journal is on for an office in a tree, as the app turns it on; the mark matches meta.json
  store.setJournal(journalCtxOf(org), { swap });
  store.commit(w.s);
  addAudits(store, w.audits);
  store.flush();
  store.close();
  keepOld(dataDir);
  const forms = path.join(tmp, FORMS);
  fs.mkdirSync(path.join(dataDir, FORMS), { recursive: true });
  for (const f of fs.readdirSync(forms)) fs.renameSync(path.join(forms, f), path.join(dataDir, FORMS, f));
  writeMetaMark(dataDir, swap);
  fs.renameSync(path.join(tmp, 'ilh.db'), path.join(dataDir, 'ilh.db'));
  return w;
}

async function sendPackageOf(input: SampleInput): Promise<void> {
  const dataDir = dataDirOf(input.dir);
  const org = loadOrg(dataDir);
  if (!org.parent || !org.folder) return;
  const store = new Store(dataDir, input.wasm);
  await store.open();
  try {
    store.setJournal(journalCtxOf(org), {
      swap: JSON.parse(fs.readFileSync(path.join(dataDir, 'meta.json'), 'utf8')).dbSwap,
    });
    const error = await sendUp(dataDir, org, store, input.wasm, input.appVersion);
    if (error) throw new Error('Το πακέτο προς το γραφείο από πάνω δεν στάλθηκε: ' + error);
  } finally {
    store.close();
  }
}

/** Makes the sample data of one office. Throws when the office already has data. */
export async function makeSample(input: SampleInput): Promise<SampleReport> {
  const dataDir = dataDirOf(input.dir);
  const full = () => new Error('Το γραφείο έχει ήδη δεδομένα.');
  if (!(await isEmptyData(dataDir, input.wasm))) throw full();
  fs.mkdirSync(dataDir, { recursive: true });
  const stale = fs.readdirSync(dataDir).filter((f) => f.startsWith('.sample-'));
  for (const f of stale) fs.rmSync(path.join(dataDir, f), { recursive: true, force: true });
  const tmp = fs.mkdtempSync(path.join(dataDir, '.sample-'));
  try {
    const w = await writeOffice(input, tmp);
    await sendPackageOf(input);
    const today = w.s.guards[input.today] ?? {};
    return {
      soldiers: w.s.people.length,
      cadre: w.s.cadreList.length,
      skipped: w.skipped,
      emptyToday: postsOf(w.s.settings)
        .map((p) => p.k)
        .filter((k) => today[k] == null),
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

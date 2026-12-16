// Read-only copies of the databases of the offices below this one.
//
// Purpose: `loadMirror` (a copy as an `AppState`), `officeRowsOf`, `mergedOf`; run by the worker (`mirrorState`,
//   `officeRows`, `mergedState`).
// Does NOT: write the copy file (`officeRowsOf` reads the facts copy first: shared/facts). It reads the bytes, puts them in a TEMP folder and opens that with `Store`
//   (migrations and the flushes of `open` write only there); the temp folder is removed at once.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: a copy of another office must never change (CLAUDE.md levels brief): the next package is compared with it, and
//   a migration written back would make it look like a different file. `Store` is not changed for this.
// Covering test: test/levels-pack.test.ts.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { asmClashes, freshness, mergeStates, officeRow, type AsmClash, type ChildOffice, type ClashOffice } from '../../../core/org';
import { inStrength } from '../../../core/cadre/calDuty';
import type { Settings } from '../../../core/model/settings';
import type { AppState } from '../../../shared/domain';
import type { ISODate } from '../../../shared/dates';
import type { OrgRowLine } from '../../../shared/ipc/org';
import { readFacts } from '../facts/facts';
import { seriesRow } from '../../../core/facts';
import { Store } from './store';

const copyFile = (dataDir: string, id: string): string => path.join(dataDir, 'orgs', id, 'ilh.db');

/** The state of the copy of office `id`, or null when there is no copy (or the id is not a plain folder name). */
export async function loadMirror(dataDir: string, wasm: string, id: string): Promise<AppState | null> {
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  const src = copyFile(dataDir, id);
  if (!fs.existsSync(src)) return null;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-mirror-'));
  try {
    fs.writeFileSync(path.join(tmp, 'ilh.db'), fs.readFileSync(src));
    const st = new Store(tmp, wasm);
    await st.open();
    const state = st.state;
    st.close();
    return state;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** One line per child for a day: its numbers (null = no copy), its newest package and whether that is late. */
export async function officeRowsOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  date: ISODate,
  remindDays: number,
): Promise<OrgRowLine[]> {
  const lines: OrgRowLine[] = [];
  for (const office of children) {
    // the facts copy (shared/facts) holds the same numbers as `officeRow`; no database is opened when it covers the day
    const fact = readFacts(dataDir, office.id);
    const quick = fact ? seriesRow(fact.series, date) : null;
    const state = quick ? null : await loadMirror(dataDir, wasm, office.id);
    lines.push({
      office,
      row: quick ?? (state ? officeRow(state, date) : null),
      last: office.last,
      fresh: freshness(office.last?.at, date, remindDays),
    });
  }
  return lines;
}

/** `mergeStates` of every child that has a copy, with the own settings. */
export async function mergedOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  own: Settings,
): Promise<AppState> {
  const offices: { office: ChildOffice; state: AppState }[] = [];
  for (const office of children) {
    const state = await loadMirror(dataDir, wasm, office.id);
    if (state) offices.push({ office, state });
  }
  return mergeStates(offices, own);
}

/**
 * L3.6: the ΑΣΜ that is in the strength of two offices below (`asmClashes`). Each copy is read once; only its people in the
 * strength today are kept, so the state is dropped before the next copy is opened (30 copies never sit in memory together).
 */
export async function clashesOf(dataDir: string, wasm: string, children: ChildOffice[], today: ISODate): Promise<AsmClash[]> {
  const offices: ClashOffice[] = [];
  for (const office of children) {
    const state = await loadMirror(dataDir, wasm, office.id);
    if (!state) continue;
    const people = state.people.filter((p) => p.asm && inStrength(state, p, today));
    const at = office.last?.at?.slice(0, 10);
    offices.push({ id: office.id, name: office.name, people, ...(at ? { at } : {}) });
  }
  return asmClashes(offices, today);
}

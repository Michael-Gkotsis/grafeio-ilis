// Read-only copies of the databases of the offices below this one.
//
// Purpose: `loadMirror` (a copy as an `AppState`), `officeRowsOf`, `mergedOf`; run by the worker (`mirrorState`,
//   `officeRows`, `mergedState`).
// Does NOT: write the copy file (`officeRowsOf` reads the facts copy first: shared/facts). It reads the bytes, puts them in a TEMP folder, opens that with `Store` and removes
//   the folder at once. That `open` writes nothing back (`TempStore`): no fsync for a file that is deleted.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: a copy of another office must never change (CLAUDE.md levels brief): the next package is compared with it, and
//   a migration written back would make it look like a different file. `Store` is not changed for this.
// Covering test: test/levels-pack.test.ts.
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  asmClashes,
  freshness,
  createJoin,
  joinSlots,
  officeRow,
  treeLines,
  type AsmClash,
  type BelowOffice,
  type OrgFile,
  type ChildOffice,
  type ClashOffice,
  type TreeLine,
} from '../../../core/org';
import { inStrength } from '../../../core/cadre/calDuty';
import { listPeople } from '../../../core/org/listState';
import type { Settings } from '../../../core/model/settings';
import type { AppState } from '../../../shared/domain';
import { nowHM, today, type ISODate } from '../../../shared/dates';
import type { OrgRowLine } from '../../../shared/ipc/org';
import { readFacts } from '../facts/facts';
import { readPeopleList } from '../facts/peopleList';
import { sumsRow } from '../facts/sums';
import { seriesRow } from '../../../core/facts';
import { Store } from './store';

/** The store of a temporary copy: what `open` would write (an upgrade, its backup) is deleted at once, so nothing is written. */
class TempStore extends Store {
  override flush(): void {}
  override backup(): string {
    return '';
  }
}

const copyFile = (dataDir: string, id: string): string => path.join(dataDir, 'orgs', id, 'ilh.db');

/** The state of the copy of office `id`, or null when there is no copy (or the id is not a plain folder name). */
export async function loadMirror(dataDir: string, wasm: string, id: string): Promise<AppState | null> {
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  const src = copyFile(dataDir, id);
  if (!fs.existsSync(src)) return null;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gil-mirror-'));
  try {
    fs.writeFileSync(path.join(tmp, 'ilh.db'), fs.readFileSync(src));
    const st = new TempStore(tmp, wasm);
    await st.open();
    const state = st.state;
    st.close();
    return state;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * One line per child for a day: its numbers (null = no copy), its newest package and whether that is late.
 * L5.4: with `below` (the offices two or more steps down) a child that has offices under it gets `own` (its own row), `row` =
 * the sum over its whole subtree and `sub` (its offices one step down, recursive); a child with none is the same line as
 * before. Each copy is read once and one at a time, so the memory is as before.
 */
export async function officeRowsOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  date: ISODate,
  remindDays: number,
  below: BelowOffice[] = [],
): Promise<OrgRowLine[]> {
  const info = new Map<string, OrgRowLine>();
  for (const office of [...children, ...below]) {
    // the facts copy (shared/facts) holds the same numbers as `officeRow`; no database is opened when it covers the day
    // L6.3: an office with no app has no copy; its numbers are the days kept from its Excel form (a missing day = no row)
    if (office.noApp) {
      info.set(office.id, {
        office,
        row: sumsRow(dataDir, office.id, date),
        last: office.last,
        fresh: freshness(office.last?.at, date, remindDays),
      });
      continue;
    }
    const fact = readFacts(dataDir, office.id);
    const quick = fact ? seriesRow(fact.series, date) : null;
    const state = quick ? null : await loadMirror(dataDir, wasm, office.id);
    info.set(office.id, {
      office,
      row: quick ?? (state ? officeRow(state, date) : null),
      last: office.last,
      fresh: freshness(office.last?.at, date, remindDays),
    });
  }
  const lineOf = (t: TreeLine): OrgRowLine => {
    const base = info.get(t.office.id) as OrgRowLine;
    return t.sub.length ? { ...base, row: t.row, own: t.own, sub: t.sub.map(lineOf) } : base;
  };
  return treeLines({ children, below }, (id) => info.get(id)?.row ?? null).map(lineOf);
}

/** What `mergedOf` needs of the own office. */
export interface MergedOwn {
  /** `org.json`: the own office and the stable slots. */
  org: OrgFile;
  /** The own state, when the own office is one of the joined offices (scope `ALL` and it has people). */
  state?: AppState;
  rules?: AppState['rules'];
  /** The own fields of the own office, also when it is not one of the joined offices. */
  ownFields?: AppState['ownFields'];
}

/**
 * The joined state of the own office (when given) and every child that has a copy. One copy at a time: each state is
 * dropped before the next is read, so 30 copies never sit in memory together. With no `mine` the offices take their place
 * in `children` as slot.
 */
export async function mergedOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  own: Settings,
  mine?: MergedOwn,
): Promise<AppState> {
  const slots =
    mine &&
    joinSlots(
      mine.org,
      children.map((c) => c.id),
    );
  const join = createJoin(own, {
    counted: !!mine?.state,
    self: mine?.org.self.id,
    rules: mine?.rules,
    today: today(),
    hm: nowHM(),
    ownFields: mine?.ownFields,
  });
  if (mine?.state) join.add({ office: mine.org.self, state: mine.state, own: true });
  let at = -1;
  for (const office of children) {
    at++;
    if (office.noApp) continue; // L6.4: no copy to join
    const state = await loadMirror(dataDir, wasm, office.id);
    if (state) join.add({ office, state, ...(slots && { slot: slots[at] }) });
  }
  return join.done();
}

/**
 * L3.6: the ΑΣΜ that is in the strength of two offices below (`asmClashes`). Each copy is read once; only its people in the
 * strength today are kept, so the state is dropped before the next copy is opened (30 copies never sit in memory together).
 */
export async function clashesOf(
  dataDir: string,
  wasm: string,
  children: ChildOffice[],
  today: ISODate,
  below: BelowOffice[] = [],
  own?: ClashOffice,
): Promise<AsmClash[]> {
  // the own office comes from main (its state is loaded there): the db file is never read again for it
  const offices: ClashOffice[] = own ? [own] : [];
  // L5.4: the offices two or more steps down are read too; `via` = the direct child that carries them (the one to ask)
  const viaOf = (o: ChildOffice | BelowOffice): ClashOffice['via'] => {
    if (!('via' in o)) return undefined;
    const direct = children.find((c) => c.id === o.via);
    return direct ? { id: direct.id, name: direct.name } : undefined;
  };
  for (const office of [...children, ...below]) {
    if (office.noApp) {
      // L6.6: an office with no app that sent a list (only the office right above keeps it) takes part with those soldiers
      const kept = 'via' in office ? null : readPeopleList(dataDir, office.id);
      if (kept)
        offices.push({ id: office.id, name: office.name, people: listPeople(kept.rows), at: kept.day, noApp: true });
      continue;
    }
    const state = await loadMirror(dataDir, wasm, office.id);
    if (!state) continue;
    const people = state.people.filter((p) => p.asm && inStrength(state, p, today));
    const at = office.last?.at?.slice(0, 10);
    const via = viaOf(office);
    offices.push({ id: office.id, name: office.name, people, ...(at ? { at } : {}), ...(via ? { via } : {}) });
  }
  return asmClashes(offices, today);
}

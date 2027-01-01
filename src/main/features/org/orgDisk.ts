// `data/org.json` on disk, and the changes the user makes to it.
//
// Purpose: `loadOrg`, `saveOrg`, `patchOrg`, `safeId`.
// Does NOT: send or read packages (packs.ts), open dialogs (ipc.ts) or know about Electron.
// Owner layer: main (architecture), `features/org`. Takes the data folder as an argument so a test can use a temp one.
// Why: a missing file means «company» and is NOT created until the user changes something (so an office that never
//   uses levels has no new file). A broken file reads as a company too (`readOrg` never throws). Saved with
//   `writeDurable` (tmp file, then rename).
// Covering test: test/levels-org.test.ts.
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { levelOfTier, mainOnly, withSlots, tierOf, tierRefusal, tierRow, nameProblem, readOrg, type OrgFile } from '../../../core/org';
import type { OrgPatch } from '../../../shared/ipc/org';
import { writeJson } from '../../files';

/** The file name inside the data folder. */
export const ORG_FILE = 'org.json';

/** The org file; a company with a new id when the file is missing or broken. Writes nothing. */
export function loadOrg(dataDir: string): OrgFile {
  let json: unknown = null;
  try {
    json = JSON.parse(fs.readFileSync(path.join(dataDir, ORG_FILE), 'utf8'));
  } catch {
    /* missing or broken: a company */
  }
  return readOrg(json, randomUUID);
}

/** Writes the org file atomically. L5.6: every `below` office gets its slot first (`withSlots`; the same object for an office with no `below`). */
export const saveOrg = (dataDir: string, org: OrgFile): void => writeJson(path.join(dataDir, ORG_FILE), withSlots(org));

/** An office id is a folder name in `data/orgs`: letters, digits, `-` and `_` only (an id comes from another PC). */
export const safeId = (id: string): boolean => /^[\w-]{1,64}$/.test(id);

/** The org file with the user's changes, or the Greek reason it cannot change. Does not save. */
export function patchOrg(org: OrgFile, p: OrgPatch): { ok: true; org: OrgFile } | { ok: false; error: string } {
  const days = p.remindDays;
  if (days !== undefined && !(Number.isInteger(days) && days >= 1 && days <= 30)) {
    return { ok: false, error: 'Οι μέρες υπενθύμισης είναι από 1 ως 30.' };
  }
  const bad = p.name === undefined ? null : nameProblem(p.name);
  if (bad) return { ok: false, error: bad };
  // L3.1a: the level and the name belong to the office, so only its main desk changes them (the others keep the folder and the days)
  const wanted = p.tier ?? (p.level ? tierRow(p.level).tier : undefined);
  if (wanted !== undefined && levelOfTier(wanted) === null) return { ok: false, error: 'Αυτό το επίπεδο δεν υπάρχει.' };
  const gate = wanted !== undefined || p.name !== undefined ? mainOnly(org, 'αλλάζει το επίπεδο και το όνομα του γραφείου') : null;
  if (gate) return { ok: false, error: gate };
  // the same level and tier is no change, so it is never refused (an office that already is a tier keeps it)
  const why = wanted !== undefined && wanted !== tierOf(org.self) ? tierRefusal(org, wanted) : null;
  if (why) return { ok: false, error: why };
  const next: OrgFile = { ...org, self: { ...org.self } };
  if (wanted !== undefined) {
    // `level` stays one of the three old values; the tier is stored only when it is not the default of that level (L5.1)
    const level = levelOfTier(wanted) ?? org.self.level;
    const { tier: _old, ...rest } = next.self;
    next.self = p.tier !== undefined && tierRow(level).tier !== wanted ? { ...rest, level, tier: wanted } : { ...rest, level };
  }
  if (p.name !== undefined) next.self.name = p.name.trim();
  if (days !== undefined) next.remindDays = days;
  if (p.folder !== undefined) {
    if (p.folder) next.folder = p.folder;
    else delete next.folder;
  }
  if (p.autoSend !== undefined) {
    const no = mainOnly(org, 'στέλνει πακέτα');
    if (no) return { ok: false, error: no };
    if (p.autoSend) next.autoSend = true;
    else delete next.autoSend;
  }
  return { ok: true, org: next };
}

/**
 * Saves the org file a take made (`after`, from `before`). Taking can wait for the worker, so the file may have changed
 * meanwhile (the user edited the tree): then only the children that `after` changed are put into the file as it is now.
 * @returns the org file that was written.
 */
export function saveTaken(dataDir: string, before: OrgFile, after: OrgFile): OrgFile {
  const now = loadOrg(dataDir);
  let out = after;
  if (JSON.stringify(now) !== JSON.stringify(before)) {
    const changed = new Map(after.children.filter((c, i) => c !== before.children[i]).map((c) => [c.id, c]));
    out = { ...now, children: now.children.map((c) => changed.get(c.id) ?? c) };
    // L5.3: the entries below and the relay marks that this take changed go in as they are
    for (const key of ['below', 'relay', 'relayOn'] as const) {
      if (JSON.stringify(after[key]) === JSON.stringify(before[key])) continue;
      const { [key]: _old, ...rest } = out;
      out = after[key] === undefined ? rest : ({ ...rest, [key]: after[key] } as OrgFile);
    }
  }
  out = withSlots(out); // L5.6
  saveOrg(dataDir, out);
  return out;
}

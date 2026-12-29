// The offices of the development build: folders on disk and the rules about them.
//
// Purpose: `listOffices`, `createOffice`, `makeTree`, `removeOffice`, `isOpen`, `officeDir`, `takeSlot`. An office is a
//   folder of ROOT with `office.json` ({ name, sample? }); under it the app keeps its usual `Γραφείο Ίλης` profile and `Έγγραφα`.
// Does NOT: know Electron, open windows or start processes (main.ts does), and writes no second copy of the level
//   rules: invitations and org.json go through the app's own functions.
// Owner layer: scripts (dev tool only, never part of the normal app).
// Why: ROOT is passed in, so a test can use a temp folder.
// Covering test: test/dev-offices.test.ts.
import fs from 'fs';
import path from 'path';
import { levelOfTier, nameProblem, tierOf, tierRow, type OrgFile, type Tier } from '../../src/core/org';
import { makeInvite, openInvite } from '../../src/main/features/org/invite';
import { fileSafe } from '../../src/main/features/org/names';
import { loadOrg, patchOrg, saveOrg } from '../../src/main/features/org/orgDisk';

/** The app's profile folder inside an office (the app itself makes this name under `appData`). */
export const PROFILE = 'Γραφείο Ίλης';
const OFFICE_FILE = 'office.json';
const SHARED = 'Κοινός φάκελος ';

/** One office as the start window shows it. `folder` is its name inside ROOT. */
export interface OfficeInfo {
  folder: string;
  name: string;
  dir: string;
  tier: Tier;
  word: string;
  /** Folder of the office above, or null. */
  parent: string | null;
  /** The shared folder of its tree, or null. */
  shared: string | null;
  open: boolean;
  /** The sample slot, when sample data was asked for this office. */
  sample?: number;
}

export interface NewOffice {
  name: string;
  tier: number;
  /** Folder of the office above; none = own data only. */
  parent?: string;
}

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const dataDir = (dir: string): string => path.join(dir, PROFILE, 'data');

/** The folder of an office, or null when `folder` is not the name of an office of ROOT. */
export function officeDir(root: string, folder: string): string | null {
  if (!folder || folder !== path.basename(folder) || folder.startsWith('.')) return null;
  const dir = path.join(root, folder);
  return fs.existsSync(path.join(dir, OFFICE_FILE)) ? dir : null;
}

/**
 * Whether the app of this office runs now. Chromium's `SingletonLock` is a link `host-pid`; a lock left by a crash
 * points at no process, or at a process that is not this office.
 */
export function isOpen(dir: string): boolean {
  try {
    const link = fs.readlinkSync(path.join(dir, PROFILE, 'SingletonLock'));
    const pid = Number(link.slice(link.lastIndexOf('-') + 1));
    if (!Number.isInteger(pid) || pid <= 0) return false;
    // /proc of a dead process is gone, so this read is also the «alive» check
    const line = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8') + '\0';
    const arg = '--office=' + path.basename(dir);
    // Chromium may rewrite its command line with spaces in place of the zero bytes
    return line.includes(arg + '\0') || line.includes(arg + ' --');
  } catch {
    return false;
  }
}

function officeJson(dir: string): { name?: unknown; sample?: unknown } {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, OFFICE_FILE), 'utf8')) as { name?: unknown; sample?: unknown };
  } catch {
    return {};
  }
}

function officeName(dir: string): string {
  const { name } = officeJson(dir);
  // broken office.json: the folder name stands in
  return typeof name === 'string' && name ? name : path.basename(dir);
}

const sampleOf = (dir: string): number | undefined => {
  const { sample } = officeJson(dir);
  return typeof sample === 'number' && Number.isInteger(sample) && sample > 0 ? sample : undefined;
};

/** The sample slot of an office, written into its `office.json`: its own one, else 1 + the highest of ROOT. */
export function takeSlot(root: string, folder: string): number | null {
  const dir = officeDir(root, folder);
  if (!dir) return null;
  const own = sampleOf(dir);
  if (own) return own;
  const slot = 1 + Math.max(0, ...listOffices(root).map((o) => o.sample ?? 0));
  fs.writeFileSync(path.join(dir, OFFICE_FILE), JSON.stringify({ name: officeName(dir), sample: slot }));
  return slot;
}

/** The names of the offices above `folder`, top first, then its own. */
export function chainNames(root: string, folder: string): string[] {
  const all = listOffices(root);
  const up = (f: string | null, seen: Set<string>): string[] => {
    const o = all.find((x) => x.folder === f);
    if (!o || seen.has(o.folder)) return [];
    seen.add(o.folder);
    return [...up(o.parent, seen), o.name];
  };
  return up(folder, new Set());
}

/** All offices of ROOT, by name. An office with no org.json is a plain company. */
export function listOffices(root: string): OfficeInfo[] {
  if (!fs.existsSync(root)) return [];
  const found = fs.readdirSync(root).flatMap((folder) => {
    const dir = officeDir(root, folder);
    return dir ? [{ folder, dir, org: loadOrg(dataDir(dir)) }] : [];
  });
  const byId = new Map(found.map((o) => [o.org.self.id, o.folder]));
  return found
    .map(({ folder, dir, org }) => ({
      folder,
      dir,
      name: officeName(dir),
      tier: tierOf(org.self),
      word: tierRow(org.self).title,
      parent: (org.parent && byId.get(org.parent.id)) ?? null,
      shared: org.folder ?? null,
      open: isOpen(dir),
      sample: sampleOf(dir),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'el'));
}

/** The folder name for an office name, or the Greek reason the name cannot be used. */
function folderFor(root: string, name: string): Result<{ folder: string }> {
  if (!name) return { ok: false, error: 'Γράψε το όνομα του γραφείου.' };
  const bad = nameProblem(name);
  if (bad) return { ok: false, error: bad };
  const folder = fileSafe(name).replace(/^\./, '_');
  if (folder.startsWith(SHARED)) return { ok: false, error: 'Αυτό το όνομα το κρατά η εφαρμογή.' };
  const key = folder.toLocaleUpperCase('el');
  const taken = fs.existsSync(root) && fs.readdirSync(root).some((f) => f.toLocaleUpperCase('el') === key);
  return taken ? { ok: false, error: 'Υπάρχει ήδη γραφείο με αυτό το όνομα.' } : { ok: true, folder };
}

const closedProblem = (dir: string): string | null => (isOpen(dir) ? `Κλείσε πρώτα το «${officeName(dir)}».` : null);

/** Whether sample data is being made for an office (main.ts knows). */
export type Busy = (folder: string) => boolean;
const NOT_BUSY: Busy = () => false;
const busyProblem = (dir: string, busy: Busy): string | null =>
  busy(path.basename(dir)) ? `Περίμενε να τελειώσει το «${officeName(dir)}».` : null;

/** The org file of the new office with its name and tier (the app's own checks). */
function ownOrg(dir: string, name: string, tier: number): Result<{ org: OrgFile }> {
  return patchOrg(loadOrg(dataDir(dir)), { name, tier });
}

/** Invites the child from the parent and opens the invitation: both org files, with one shared folder. Writes nothing. */
function join(
  root: string,
  parentDir: string,
  child: OrgFile,
  name: string,
  tier: number,
): Result<{ parent: OrgFile; child: OrgFile; shared: string }> {
  const busy = closedProblem(parentDir);
  if (busy) return { ok: false, error: busy };
  const loaded = loadOrg(dataDir(parentDir));
  const named = loaded.self.name ? loaded : { ...loaded, self: { ...loaded.self, name: officeName(parentDir) } };
  const made = makeInvite(named, name, levelOfTier(tier) ?? 'company', tier);
  if (!made.ok) return made;
  const opened = openInvite(child, JSON.stringify(made.invite));
  if (!opened.ok) return opened;
  const shared = made.org.folder ?? path.join(root, SHARED + path.basename(parentDir));
  return { ok: true, shared, parent: { ...made.org, folder: shared }, child: { ...opened.org, folder: shared } };
}

/** Makes a new office. On an error nothing is left on disk. */
export function createOffice(root: string, input: NewOffice, busy: Busy = NOT_BUSY): Result<{ folder: string }> {
  const name = input.name.trim();
  const named = folderFor(root, name);
  if (!named.ok) return named;
  if (levelOfTier(input.tier) === null) return { ok: false, error: 'Αυτό το επίπεδο δεν υπάρχει.' };
  const dir = path.join(root, named.folder);
  const parentDir = input.parent ? officeDir(root, input.parent) : null;
  if (input.parent && !parentDir) return { ok: false, error: 'Το γραφείο από πάνω δεν υπάρχει πια.' };
  const waiting = parentDir && busyProblem(parentDir, busy);
  if (waiting) return { ok: false, error: waiting };

  // everything is decided in memory first; only then the disk changes
  let org: OrgFile | null = null;
  let above: { dir: string; org: OrgFile; shared: string } | null = null;
  if (input.tier !== 30 || parentDir) {
    const own = ownOrg(dir, name, input.tier);
    if (!own.ok) return own;
    org = own.org;
  }
  if (parentDir && org) {
    const joined = join(root, parentDir, org, name, input.tier);
    if (!joined.ok) return joined;
    org = joined.child;
    above = { dir: parentDir, org: joined.parent, shared: joined.shared };
  }
  try {
    writeOffice(dir, name, org);
    if (above) {
      fs.mkdirSync(above.shared, { recursive: true });
      saveOrg(dataDir(above.dir), above.org);
    }
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    return { ok: false, error: 'Το γραφείο δεν φτιάχτηκε: ' + (e as Error).message };
  }
  return { ok: true, folder: named.folder };
}

function writeOffice(dir: string, name: string, org: OrgFile | null): void {
  fs.mkdirSync(dataDir(dir), { recursive: true });
  fs.mkdirSync(path.join(dir, 'Έγγραφα'), { recursive: true });
  // a dev build never looks for updates
  fs.writeFileSync(path.join(dataDir(dir), 'update.json'), JSON.stringify({ auto: false }));
  if (org) saveOrg(dataDir(dir), org);
  // last: a folder without office.json is not an office
  fs.writeFileSync(path.join(dir, OFFICE_FILE), JSON.stringify({ name }));
}

/** Why the office cannot go to the trash now (Greek), or null. */
export function removeProblem(root: string, folder: string, busy: Busy = NOT_BUSY): string | null {
  const all = listOffices(root);
  const office = all.find((o) => o.folder === folder);
  if (!office) return 'Το γραφείο δεν υπάρχει πια.';
  if (all.some((o) => o.parent === folder)) return `Το «${office.name}» έχει γραφεία από κάτω. Βγάλε πρώτα εκείνα.`;
  const parent = all.find((o) => o.folder === office.parent);
  return (
    busyProblem(office.dir, busy) ??
    closedProblem(office.dir) ??
    (parent ? (busyProblem(parent.dir, busy) ?? closedProblem(parent.dir)) : null)
  );
}

/** Puts an office in the trash with `trash` and takes it out of the list of the office above. */
export async function removeOffice(
  root: string,
  folder: string,
  trash: (dir: string) => Promise<void>,
  busy: Busy = NOT_BUSY,
): Promise<Result> {
  const why = removeProblem(root, folder, busy);
  if (why) return { ok: false, error: why };
  const all = listOffices(root);
  const office = all.find((o) => o.folder === folder)!;
  const parent = all.find((o) => o.folder === office.parent);
  const own = loadOrg(dataDir(office.dir));
  try {
    await trash(office.dir);
  } catch (e) {
    return { ok: false, error: 'Δεν πήγε στον κάδο: ' + (e as Error).message };
  }
  if (parent) {
    const above = loadOrg(dataDir(parent.dir));
    // the office above knows it by the invitation id until the first package, then by its own id
    const ids = [own.self.id, own.inviteId];
    saveOrg(dataDir(parent.dir), { ...above, children: above.children.filter((c) => !ids.includes(c.id)) });
  }
  return { ok: true };
}

/** One office of the tree file. */
export interface TreeNode {
  name: string;
  tier: number;
  children?: TreeNode[];
}

/**
 * Makes the offices of `tree`, parents first. A bad node is skipped with its children and its reason returned;
 * the rest are made.
 */
export function makeTree(root: string, tree: unknown, parent?: string): string[] {
  if (!Array.isArray(tree)) return ['Το αρχείο με το δέντρο δεν διαβάζεται.'];
  return (tree as Partial<TreeNode>[]).flatMap((node) => {
    const made = createOffice(root, { name: String(node?.name ?? ''), tier: Number(node?.tier), parent });
    if (!made.ok) return [`${String(node?.name ?? '')}: ${made.error}`];
    return node?.children ? makeTree(root, node.children, made.folder) : [];
  });
}

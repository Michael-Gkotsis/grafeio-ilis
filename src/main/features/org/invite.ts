// Invitations: the higher office makes one, the lower office opens it once.
//
// Purpose: `inviteName`, `makeInvite` (adds the child, gives the invitation), `openInvite` (sets `parent`).
// Does NOT: write or read the files, or open dialogs (ipc.ts).
// Owner layer: main (architecture), `features/org`. Pure functions on `OrgFile`.
// Why: the new office does not know its id yet, so the invitation CARRIES it: the first time an office with no parent
//   opens one, its `self.id` becomes `to.id` (its level and name stay). After that an invitation for another office id,
//   or from another office than its parent, is refused.
// @decision not in the brief: an office that already has a parent never changes its id.
// Covering test: test/levels-org.test.ts.
import { randomUUID } from 'crypto';
import { addChild, readInvite, type Invite, type OrgFile, type OrgLevel } from '../../../core/org';
import { fileSafe } from './names';

/** The file name of an invitation. */
export const inviteName = (child: string, parent: string): string => fileSafe(`Πρόσκληση ${child} από ${parent}.gil`);

/** A new office below this one: the org file with it added, and the invitation to write. */
export function makeInvite(
  org: OrgFile,
  name: string,
  level: OrgLevel,
): { ok: true; org: OrgFile; invite: Invite } | { ok: false; error: string } {
  const child = { id: randomUUID(), level, name: name.trim() };
  if (!child.name) return { ok: false, error: 'Γράψε το όνομα του γραφείου.' };
  const added = addChild(org, child);
  if (!added.ok) return added;
  return { ok: true, org: added.org, invite: { v: 1, from: org.self, to: child } };
}

/** Opens the text of an invitation file: the org file with `parent` set (the caller saves it). */
export function openInvite(org: OrgFile, text: string): { ok: true; org: OrgFile } | { ok: false; error: string } {
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  const inv = readInvite(json);
  if (!inv) return { ok: false, error: 'Το αρχείο δεν είναι πρόσκληση του Γραφείου Λοχία.' };
  if (inv.from.id === org.self.id) return { ok: false, error: 'Αυτή η πρόσκληση είναι από το δικό σου γραφείο.' };
  if (org.parent) {
    if (inv.to.id !== org.self.id) return { ok: false, error: 'Αυτή η πρόσκληση είναι για άλλο γραφείο.' };
    if (inv.from.id !== org.parent.id) return { ok: false, error: 'Έχεις ήδη γραφείο πάνω από εσένα.' };
    return { ok: true, org: { ...org, parent: inv.from } };
  }
  if (org.children.some((c) => c.id === inv.from.id)) {
    return { ok: false, error: 'Αυτό το γραφείο είναι κάτω από εσένα.' };
  }
  return { ok: true, org: { ...org, self: { ...org.self, id: inv.to.id }, parent: inv.from } };
}

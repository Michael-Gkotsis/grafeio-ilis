// Invitations: the higher office makes one, the lower office opens it once.
//
// Purpose: `inviteName`, `makeInvite` (adds the child, gives the invitation), `makeNoApp` (L6.3: adds a child that has no app, no invitation),
//   `openInvite` (sets `parent`).
// Does NOT: write or read the files, or open dialogs (ipc.ts).
// Owner layer: main (architecture), `features/org`. Pure functions on `OrgFile`.
// Why: the id of an office (`self.id`) NEVER changes once org.json is saved: its own children address their packages to
//   it. The invitation carries the id the higher office gave the new office (`to.id`); opening it keeps `self.id`,
//   sets `parent` and stores `to.id` as `inviteId`. The packages then carry it (`meta.invite`) until the higher office
//   rebinds its child to the real id (packs.ts). With a parent already, an invitation for another id, or from another
//   office than the parent, is refused.
// Covering test: test/levels-org.test.ts.
import { randomUUID } from 'crypto';
import {
  MAX_NAME,
  NAME_FIRST,
  addChild,
  belowTier,
  belowTiers,
  isTier,
  levelOfTier,
  mainOnly,
  nameProblem,
  readInvite,
  tierOf,
  tierRow,
  type Invite,
  type Office,
  type OrgFile,
  type OrgLevel,
} from '../../../core/org';
import { fileSafe } from './names';

/** The file name of an invitation. */
export const inviteName = (child: string, parent: string): string => fileSafe(`Πρόσκληση ${child} από ${parent}.gil`);

/** The new office below this one (a new id, its level and tier, a good name), or the Greek reason. The gate and the own name are checked here. */
function newChild(
  org: OrgFile,
  name: string,
  level: OrgLevel,
  tier: number | undefined,
  gateWords: string,
): { ok: true; child: Office } | { ok: false; error: string } {
  const gate = mainOnly(org, gateWords); // L3.1a
  if (gate) return { ok: false, error: gate };
  if (!org.self.name) return { ok: false, error: NAME_FIRST };
  // L5.2: a tier must be one of the tiers under this office, and the stored level is the one that tier is written as
  if (tier !== undefined && !(isTier(tier) && belowTiers(tierOf(org.self)).includes(tier))) {
    const what = isTier(tier) ? 'Ένα γραφείο ' + tierRow(tier).title : 'Αυτό το επίπεδο';
    return { ok: false, error: what + ' δεν μπορεί να είναι κάτω από ' + tierRow(org.self).acc + '.' };
  }
  const child: Office = {
    id: randomUUID(),
    level: tier === undefined ? level : (levelOfTier(tier) ?? level),
    name: name.trim(),
    // the default tier of a level is not written (an invitation stays as before L5.2)
    ...(tier !== undefined && tierRow(levelOfTier(tier) ?? level).tier !== tier && { tier }),
  };
  if (!child.name) return { ok: false, error: 'Γράψε το όνομα του γραφείου.' };
  const tooLong = nameProblem(child.name); // only the length can fail here: the empty case was answered above
  return tooLong ? { ok: false, error: tooLong } : { ok: true, child };
}

/** A new office below this one: the org file with it added, and the invitation to write. */
export function makeInvite(
  org: OrgFile,
  name: string,
  level: OrgLevel,
  tier?: number,
): { ok: true; org: OrgFile; invite: Invite } | { ok: false; error: string } {
  const made = newChild(org, name, level, tier, 'καλεί γραφεία από κάτω');
  if (!made.ok) return made;
  const added = addChild(org, made.child);
  if (!added.ok) return added;
  return { ok: true, org: added.org, invite: { v: 1, from: org.self, to: made.child } };
}

/**
 * L6.3: a new office below this one that has NO app (`noApp`): the level an invitation starts on (the next tier down), no invitation
 * file. A name that another office below already has is refused (the clerk would not tell their forms apart).
 */
export function makeNoApp(org: OrgFile, name: string): { ok: true; org: OrgFile; office: Office } | { ok: false; error: string } {
  const tier = belowTier(tierOf(org.self));
  if (tier === null) return { ok: false, error: 'Αυτό το επίπεδο δεν έχει γραφεία από κάτω.' };
  const made = newChild(org, name, levelOfTier(tier) ?? 'company', tier, 'προσθέτει γραφεία από κάτω');
  if (!made.ok) return made;
  const key = made.child.name.toLocaleUpperCase('el');
  if (org.children.some((c) => c.name.trim().toLocaleUpperCase('el') === key))
    return { ok: false, error: 'Υπάρχει ήδη γραφείο με αυτό το όνομα.' };
  const office: Office = { ...made.child };
  const added = addChild(org, office);
  if (!added.ok) return added;
  const children = added.org.children.map((c) => (c.id === office.id ? { ...c, noApp: true as const } : c));
  return { ok: true, org: { ...added.org, children }, office };
}

/** Opens the text of an invitation file: the org file with `parent` set (the caller saves it). */
export function openInvite(org: OrgFile, text: string): { ok: true; org: OrgFile } | { ok: false; error: string } {
  const gate = mainOnly(org, 'ανοίγει πρόσκληση από γραφείο πάνω'); // L3.1a: a desk never changes the office above
  if (gate) return { ok: false, error: gate };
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
    if (inv.to.id !== (org.inviteId ?? org.self.id))
      return { ok: false, error: 'Αυτή η πρόσκληση είναι για άλλο γραφείο.' };
    if (inv.from.id !== org.parent.id) return { ok: false, error: 'Έχεις ήδη γραφείο πάνω από εσένα.' };
    return { ok: true, org: { ...org, parent: inv.from } };
  }
  if (org.children.some((c) => c.id === inv.from.id)) {
    return { ok: false, error: 'Αυτό το γραφείο είναι κάτω από εσένα.' };
  }
  // an office with no name takes the one the higher office gave it, else its packages carry an empty name and the higher
  // office would show «Γραφείο χωρίς όνομα» (found by bench/levels-e2e.mjs)
  // sliced to MAX_NAME: an old or hand-made file may carry a name that the own-name field could never save
  const named = org.self.name ? org.self : { ...org.self, name: inv.to.name.slice(0, MAX_NAME) };
  // L5.2: an invitation to a Διμοιρία or a Φυλάκιο carries its tier; an office with nothing below takes it, else it would
  // stay a Λόχος under a Λόχος. An invitation with no tier (every one before L5.2) changes the level as before: not at all.
  const adopt = inv.to.tier !== undefined && org.children.length === 0;
  const self = adopt ? { ...named, level: inv.to.level, tier: inv.to.tier } : named;
  return { ok: true, org: { ...org, self, parent: inv.from, inviteId: inv.to.id } };
}

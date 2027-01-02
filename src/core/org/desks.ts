// The desks of one office: who owns which area (L3.1a, pure).
//
// Purpose: `DESK_AREAS`, `MAIN_DESK`, `desksOf`, `selfDesk`, `isMainDesk`, `hasDesks`, `ownerOf`, `ownedBy`, `addDesk`,
//   `withBlocks`, `idBlockOf`, `setDeskAreas`, `renameDesk`, `removeDesk`, `mainOnly`.
// Does NOT: read or write org.json (orgFile.ts reads, main/features/org writes), draw a screen or send a package.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: card 2 of Phase 3 = one owner desk for each area, the others read only. The main desk owns every area that no other
//   desk lists, so every area has EXACTLY one owner by construction. Only the main desk exchanges with other offices.
//   The ops refuse on a PC that is not the main desk: the other desks never change the list of desks.
// Covering test: test/levels-desks.test.ts.
import { nameProblem } from './nameRule';
import type { Desk, DeskArea, OrgFile } from './types';

/** The id of the main desk. Every office has it; the journal rows of today carry it. */
export const MAIN_DESK = 'main';
/** The name the main desk has until the user gives it another (a screen word). */
export const MAIN_DESK_NAME = 'Κύριο γραφείο';
/** Most desks of one office, the main desk included. */
export const MAX_DESKS = 8;

/** The areas in the order of the screens, with their Greek names. */
export const DESK_AREAS: Record<DeskArea, string> = {
  people: 'Προσωπικό',
  status: 'Καταστάσεις',
  hkai: 'ΗΚΑΙ',
  duty: 'Υπηρεσίες',
  security: 'Ασφάλεια',
  assets: 'Υλικό',
  forms: 'Έντυπα και ρυθμίσεις',
};

/** The area ids in screen order. */
export const AREA_IDS = Object.keys(DESK_AREAS) as DeskArea[];

type Done = { ok: true; org: OrgFile };
type Refused = { ok: false; error: string };
const NOT_MAIN = 'Μόνο το κύριο γραφείο αλλάζει τα γραφεία.';

/** True when `v` is a desk area id. */
export const isDeskArea = (v: unknown): v is DeskArea => typeof v === 'string' && v in DESK_AREAS;

/** The last block of soldier numbers: a soldier id stays under 1 000 000 (core/org/pool.ts). */
const LAST_BLOCK = 9;

/**
 * The other desks, each with its own block of soldier numbers (core/people/personDelete.ts `nextPersonId`). A stored block
 * stays; a desk without one (an older list) gets the smallest free one in list order. The block is saved with the list,
 * so it does not move when another desk is removed.
 */
export function withBlocks(list: readonly Desk[]): Desk[] {
  const taken = new Set<number>();
  const kept = list.map((d) => {
    const n = d.block;
    const ok = !!n && Number.isInteger(n) && n >= 1 && n <= LAST_BLOCK && !taken.has(n);
    if (ok) taken.add(n);
    return ok;
  });
  return list.map((d, i) => {
    if (kept[i]) return d;
    let n = 1;
    while (taken.has(n)) n++;
    taken.add(n);
    return { ...d, block: n };
  });
}

/** The desks of the office: always one or more, the main desk first. No `desks` = just the main desk. */
export function desksOf(org: OrgFile): Desk[] {
  const list = org.desks ?? [];
  const main = list.find((d) => d.id === MAIN_DESK);
  const rest = withBlocks(list.filter((d) => d.id !== MAIN_DESK));
  return [{ id: MAIN_DESK, name: main?.name || MAIN_DESK_NAME }, ...rest];
}

/** The id of the desk of THIS PC (missing = the main desk). */
export const selfDesk = (org: OrgFile): string => org.desk ?? MAIN_DESK;

/** True on the main desk. A PC whose desk is not in the list is never the main desk. */
export const isMainDesk = (org: OrgFile): boolean => selfDesk(org) === MAIN_DESK;

/** True when the office has more than one desk. */
export const hasDesks = (org: OrgFile): boolean => desksOf(org).length > 1;

/** The block of soldier numbers of THIS PC: undefined with no desks (numbers as always), 0 on the main desk. */
export function idBlockOf(org: OrgFile): number | undefined {
  if (!hasDesks(org)) return undefined;
  return isMainDesk(org) ? 0 : desksOf(org).find((d) => d.id === selfDesk(org))?.block;
}

/** The desk that owns `area`: the first non-main desk that lists it, else the main desk. */
export const ownerOf = (org: OrgFile, area: DeskArea): string =>
  desksOf(org).find((d) => d.id !== MAIN_DESK && d.areas?.includes(area))?.id ?? MAIN_DESK;

/** The areas a desk owns, in screen order. */
export const ownedBy = (org: OrgFile, deskId: string): DeskArea[] => AREA_IDS.filter((a) => ownerOf(org, a) === deskId);

/** The Greek reason that this PC may not do a thing only the main desk does, or null. `what` = «στέλνει πακέτα στη Μονάδα». */
export const mainOnly = (org: OrgFile, what: string): string | null =>
  isMainDesk(org) ? null : `Μόνο το κύριο γραφείο ${what}.`;

/** The org file with a new list of the OTHER desks; the main desk entry (name only, never `areas`) stays first. */
const withDesks = (org: OrgFile, others: Desk[], main: Desk = desksOf(org)[0]): OrgFile => ({
  ...org,
  desks: [
    { id: MAIN_DESK, name: main.name },
    ...withBlocks(others.map((d) => ({ ...d, areas: [...(d.areas ?? [])] }))),
  ],
});

/** `others` with each area of `areas` taken from every desk except `keep`. */
const withoutAreas = (others: Desk[], areas: DeskArea[], keep: string): Desk[] =>
  others.map((d) => (d.id === keep ? d : { ...d, areas: (d.areas ?? []).filter((a) => !areas.includes(a)) }));

const cleanAreas = (areas: readonly DeskArea[]): DeskArea[] => AREA_IDS.filter((a) => areas.includes(a));

const others = (org: OrgFile): Desk[] => desksOf(org).filter((d) => d.id !== MAIN_DESK);

/** True when another desk already has this name (compared trimmed, any case). */
const nameUsed = (org: OrgFile, name: string, except?: string): boolean =>
  desksOf(org).some((d) => d.id !== except && d.name.trim().toLowerCase() === name.trim().toLowerCase());

/** A new desk with `areas` (taken from their owners). Refuses on a non-main PC, a bad or used name, and more than 8 desks. */
export function addDesk(
  org: OrgFile,
  name: string,
  areas: readonly DeskArea[],
  newId: string,
): { ok: true; org: OrgFile; desk: Desk } | Refused {
  if (!isMainDesk(org)) return { ok: false, error: NOT_MAIN };
  const bad = nameProblem(name);
  if (bad) return { ok: false, error: bad };
  if (nameUsed(org, name)) return { ok: false, error: 'Υπάρχει ήδη γραφείο με αυτό το όνομα.' };
  if (desksOf(org).length >= MAX_DESKS) return { ok: false, error: `Ένα γραφείο έχει ως ${MAX_DESKS} γραφεία.` };
  if (newId === MAIN_DESK || desksOf(org).some((d) => d.id === newId))
    return { ok: false, error: 'Αυτό το id υπάρχει ήδη.' };
  const mine: Desk = { id: newId, name: name.trim(), areas: cleanAreas(areas) };
  const next = withDesks(org, [...withoutAreas(others(org), mine.areas ?? [], newId), mine]);
  return { ok: true, org: next, desk: desksOf(next).find((d) => d.id === newId) as Desk };
}

/** Gives `areas` to the desk `id` (they move from their owners). The main desk keeps what no one lists, so it cannot be given areas. */
export function setDeskAreas(org: OrgFile, id: string, areas: readonly DeskArea[]): Done | Refused {
  if (!isMainDesk(org)) return { ok: false, error: NOT_MAIN };
  if (id === MAIN_DESK) return { ok: false, error: 'Το κύριο γραφείο έχει ό,τι δεν έχουν τα άλλα γραφεία.' };
  if (!others(org).some((d) => d.id === id)) return { ok: false, error: 'Δεν υπάρχει αυτό το γραφείο.' };
  const mine = cleanAreas(areas);
  const next = withoutAreas(others(org), mine, id).map((d) => (d.id === id ? { ...d, areas: mine } : d));
  return { ok: true, org: withDesks(org, next) };
}

/** Another name for a desk (the main desk too). Refuses a bad or used name. */
export function renameDesk(org: OrgFile, id: string, name: string): Done | Refused {
  if (!isMainDesk(org)) return { ok: false, error: NOT_MAIN };
  if (!desksOf(org).some((d) => d.id === id)) return { ok: false, error: 'Δεν υπάρχει αυτό το γραφείο.' };
  const bad = nameProblem(name);
  if (bad) return { ok: false, error: bad };
  if (nameUsed(org, name, id)) return { ok: false, error: 'Υπάρχει ήδη γραφείο με αυτό το όνομα.' };
  const main = id === MAIN_DESK ? { id, name: name.trim() } : desksOf(org)[0];
  const next = others(org).map((d) => (d.id === id ? { ...d, name: name.trim() } : d));
  return { ok: true, org: withDesks(org, next, main) };
}

/** Takes a desk away; its areas go back to the main desk. The main desk cannot be removed. */
export function removeDesk(org: OrgFile, id: string): Done | Refused {
  if (!isMainDesk(org)) return { ok: false, error: NOT_MAIN };
  if (id === MAIN_DESK) return { ok: false, error: 'Το κύριο γραφείο δεν φεύγει.' };
  if (!others(org).some((d) => d.id === id)) return { ok: false, error: 'Δεν υπάρχει αυτό το γραφείο.' };
  return {
    ok: true,
    org: withDesks(
      org,
      others(org).filter((d) => d.id !== id),
    ),
  };
}

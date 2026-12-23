// The saved views an office above shares with the offices below, as the office below keeps them (L3.9).
//
// Purpose: `sharedOf` (the entries that came from one office), `stampShared` (the entries as this office keeps them: ids
//   `<office>:<id>`, `from`), `sameShared` (deep equal, to skip a command with no change), the two fixed Greek texts and the
//   short marks `hashOf` / `sharedSig` (also used by the unit seats, extSeats.ts).
// Does NOT: judge desks or decide who sees what (core/tableview/viewShare.ts), or read files.
// Owner layer: core/org (pure). Why a file apart: the command handler needs only this part, and it must not pull more into
//   the first chunk of the renderer.
// Covering test: test/levels-share-views.test.ts.

/** What an entry needs to be shared. */
export interface Shared {
  id: string;
  share?: string;
  desk?: string;
  from?: { office: string; name: string };
  pin?: unknown;
}

/** The fixed Greek text of a `takeSharedViews` that changes nothing: main treats it as quiet. */
export const NO_NEW_VIEWS = 'Δεν άλλαξαν οι προβολές από το γραφείο πάνω από εσένα.';
/** The refusal of a change of a view that came from above. */
export const FROM_ABOVE = 'Αυτή η προβολή ήρθε από το γραφείο πάνω από εσένα: κάνε αντιγραφή στα δικά σου.';

/** The entries that came from `office` (`from.office`). */
export const sharedOf = <T extends Shared>(list: readonly T[], office: string): T[] =>
  list.filter((a) => a.from?.office === office);

/**
 * The list of an office above as this office keeps it: ids `<office>:<id>` (never clash with own ids), `from` set, no desk, no
 * pin, share 'mine' (it is not sent on).
 */
export const stampShared = <T extends Shared>(office: string, name: string, list: readonly T[]): T[] =>
  list.map((a) => {
    const { pin: _pin, desk: _desk, ...rest } = a;
    return { ...rest, id: office + ':' + a.id, share: 'mine', from: { office, name } } as unknown as T;
  });

/** JSON with the keys in order, so two equal objects give the same text whatever the order they were made in. */
export const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([p], [q]) => (p < q ? -1 : 1)))
      : x,
  );

/** Deep equal of two lists; used to skip a command when nothing changed. */
export const sameShared = (a: readonly Shared[], b: readonly Shared[]): boolean => canon(a) === canon(b);

/** FNV-1a of a text as 8 hex digits: the short mark of a list that goes in an answer (L3.9, L4.4). */
export function hashOf(text: string): string {
  let h = 0x811c9dc5;
  // hot path: one pass over the text, no array of codes
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

/**
 * A short mark of a shared list (FNV-1a of `canon`, 8 hex digits); '' for no list, so an answer mark with no `an` equals an
 * empty list. The office above keeps it in `answered.an` to know which office below still waits for the new list (L3.9).
 */
export const sharedSig = (list: readonly Shared[]): string => (list.length ? hashOf(canon(list)) : '');

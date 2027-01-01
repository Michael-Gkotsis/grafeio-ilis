// The nine input types of an own field and how each one is stored (pure).
//
// Purpose: `OwnType`, `typeOf` / `storeType` (the ONE table: type ↔ stored `kind` + `as`), `TYPE_WORD`, `canChangeType`,
//   `isListType` and the limits `OWN_MAX`.
// Does NOT: read or check values (ownValues.ts) or fields (ownFields.ts). Nobody else reads `OwnField.as`.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: an older reader drops a field with an unknown `kind`, so a new type is an old kind plus the optional `as`.
// Covering test: test/own-fields-types.test.ts.
import type { OwnField, OwnKind } from '../model/ownField';

/** What the user writes in a field. */
export type OwnType = 'text' | 'long' | 'num' | 'date' | 'time' | 'phone' | 'yes' | 'one' | 'many';

/** The limits of the fields. An older version cuts a list at 20 choices when it rewrites the field (accepted). */
export const OWN_MAX = { fields: 30, name: 40, items: 100, item: 40, text: 120, long: 1000, phone: 40 } as const;

interface Stored {
  kind: OwnKind;
  as?: string;
}

// the order of the tiles of the window
const STORED: Record<OwnType, Stored> = {
  text: { kind: 'text' },
  long: { kind: 'text', as: 'long' },
  num: { kind: 'text', as: 'num' },
  date: { kind: 'date' },
  time: { kind: 'text', as: 'time' },
  phone: { kind: 'text', as: 'phone' },
  yes: { kind: 'yes' },
  one: { kind: 'list' },
  many: { kind: 'text', as: 'many' },
};

/** Every type, in the order of the window. */
export const OWN_TYPES = Object.keys(STORED) as OwnType[];

/** The words of a type. */
export const TYPE_WORD: Record<OwnType, string> = {
  text: 'Κείμενο',
  long: 'Πολλές γραμμές',
  num: 'Αριθμός',
  date: 'Ημερομηνία',
  time: 'Ώρα',
  phone: 'Τηλέφωνο',
  yes: 'Ναι / Όχι',
  one: 'Μία από λίστα',
  many: 'Πολλές από λίστα',
};

const find = (kind: string, as: string | undefined): OwnType | undefined =>
  OWN_TYPES.find((t) => STORED[t].kind === kind && STORED[t].as === as);

/** How a type is stored. */
export const storeType = (t: OwnType): Stored => ({ ...STORED[t] });

/** True when the pair `kind` / `as` is one of the table. */
export const isKnownPair = (kind: string, as: string | undefined): boolean => !!find(kind, as);

/** The type of a field. An `as` this version does not know (a later one) behaves as its `kind`. */
export const typeOf = (f: Pick<OwnField, 'kind' | 'as'>): OwnType =>
  find(f.kind, f.as) ?? find(f.kind, undefined) ?? 'text';

/** True for the types with choices. */
export const isListType = (t: OwnType): boolean => t === 'one' || t === 'many';

/** Whether a field that already has values may change from one type to another: only when every value stays good. */
export const canChangeType = (from: OwnType, to: OwnType): boolean =>
  from === to || (from === 'text' && to === 'long') || (from === 'one' && to === 'many');

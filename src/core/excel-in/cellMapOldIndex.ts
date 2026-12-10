// The names and words a unit's form can hold from another day, and how to find them in a text.
//
// Purpose: `oldIndex` (the people, the penalty words and the cadre services of the state, built once), `oldPeople` (the
//   people a text names), `oldKey` / `oldTokens` (the form every comparison uses), `hasDate`, `HOUR`, and the shape of a
//   sheet the detection reads (`OldSheet`).
// Does NOT: look at a map or give a proposal (cellMapOld.ts, cellMapOldProp.ts) or read a file.
// Owner layer: core/excel-in (pure). Imports nothing from the other cellMapOld files, so there is no import cycle.
// Why: both files need the same names and the same normal form; one place keeps them equal.
// Covering test: test/cell-map-old.test.ts.
import { upperKey } from '../lib/text';
import { dutyCfgOf } from '../cadre/dutyCfg';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { listOf } from '../people/ranks';
import { personPart } from './cellMapSources';
import type { SeatPart } from './cellMapTypes';

/** What the detection reads of one sheet: the texts, the formula cells and the cells inside merges (not their first). */
export interface OldSheet {
  name: string;
  texts: Record<string, string>;
  fx: string[];
  kids?: string[];
}

/** A soldier or a cadre member found by the full name. */
export interface OldPerson {
  cadre?: Cadre;
  /** A soldier with a «Πόστο» (`Person.post`): a fixed seat of the unit, not a name of a day. */
  post?: boolean;
  /** PR 2.15: out of the strength (`active` false) or deleted, with the day he left when the record has it. */
  out?: { on?: string };
  /** The name as the warning writes it (only in the index of `goneTexts`). */
  label?: string;
}

/** The names and words of the unit, built once (`oldIndex`). */
export interface OldIndex {
  /** «ΕΠΩΝΥΜΟ ΟΝΟΜΑ» and «ΟΝΟΜΑ ΕΠΩΝΥΜΟ» in `oldKey` form → who. A cadre member wins over a soldier of the same name. */
  names: Map<string, OldPerson>;
  /** Penalty and leave kinds in `oldKey` form. */
  words: Set<string>;
  /** The cadre services: the id, the words of the name and the short code. */
  svcs: { id: string; tokens: string[]; short: string; name: string }[];
  /** The names typed in the signature settings, in `oldKey` form (the commander, the sergeant, the names of every form). */
  sigNames: Set<string>;
  /** The signers of the settings (P-213): a word of the map is proposed only for one that is not empty. */
  signers: { commander: string; sergeant: string };
  /** The titles of the signatures («ΔΙΟΙΚΗΤΗΣ»…) in `oldKey` form, without the article. */
  sigTitles: Set<string>;
  /** Cadre member id → cadre service id → how many times he had it (`state.cadreDuties`). */
  usual: Map<string, Map<string, number>>;
  /**
   * PR 2.15 «Μόνιμη θέση…»: a text that is the name of the permanent person of a post (`settings.fixed`), in `oldKey` form → the
   * seat key and the part of the person the text is. Only the parts a form writes for a person: `whoSpec`, `who`, `name`.
   */
  perms: Map<string, { k: string; part: SeatPart }>;
  /** The longest full name in words: the names are looked for in groups of up to this many words. */
  max: number;
}

/** Capitals with no accents, only letters and digits, single spaces: the form every comparison uses. */
export const oldKey = (text: string): string =>
  upperKey(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The words that say nothing about which cadre service a label is. */
const STOP = new Set(['ΥΠΗΡΕΣΙΑΣ', 'ΥΠΗΡΕΣΙΑ', 'ΤΗΣ', 'ΤΟΥ', 'ΗΜΕΡΑΣ', 'Ο', 'Η', 'ΟΙ', 'ΤΩΝ']);
/** The words of a label without the stop words. */
export const oldTokens = (text: string): string[] =>
  oldKey(text)
    .split(' ')
    .filter((w) => w && !STOP.has(w));

/** The permanent persons of the posts as texts: see `OldIndex.perms`. */
export function permsOf(s: Pick<AppState, 'people' | 'gone' | 'settings'>): OldIndex['perms'] {
  const perms: OldIndex['perms'] = new Map();
  for (const [k, pid] of Object.entries(s.settings.fixed || {})) {
    const person = pid == null ? undefined : [...s.people, ...(s.gone || [])].find((p) => p.id === pid);
    for (const part of ['whoSpec', 'who', 'name'] as const) {
      const key = person ? oldKey(personPart(person, part)) : '';
      if (key && !perms.has(key)) perms.set(key, { k, part });
    }
  }
  return perms;
}

/** The index of the people and words of the state `s`: soldiers, deleted soldiers, the cadre, their services. */
export function oldIndex(
  s: Pick<AppState, 'people' | 'gone' | 'cadreList' | 'settings'> & Partial<Pick<AppState, 'cadreDuties'>>,
): OldIndex {
  const names = new Map<string, OldPerson>();
  const add = (last: string, first: string, person: OldPerson) => {
    const a = oldKey(last + ' ' + first);
    const b = oldKey(first + ' ' + last);
    if (!last || !first) return;
    for (const key of [a, b]) if (!names.has(key) || person.cadre) names.set(key, person);
  };
  for (const p of [...s.people, ...(s.gone || [])]) add(p.last, p.first, p.post ? { post: true } : {});
  for (const c of s.cadreList || []) add(c.last, c.first, { cadre: c });
  const lists = s.settings.lists;
  const words = new Set([...listOf(lists, 'punKinds'), ...listOf(lists, 'leaveKinds')].map(oldKey).filter(Boolean));
  const svcs = dutyCfgOf(s.settings).groups.flatMap((group) =>
    group.services.map((svc) => ({
      id: svc.id,
      tokens: oldTokens(svc.name.replace(/\./g, '')),
      short: oldKey(svc.short.replace(/\./g, '')),
      name: oldKey(svc.name),
    })),
  );
  const sigs = [
    ...Object.values(s.settings.sigs || {}).flat(),
    ...(s.settings.reports || []).flatMap((r) => r.sigs || []),
  ];
  const signers = s.settings.signers;
  const sigNames = new Set(
    [signers?.sergeant, signers?.commander, ...sigs.map((sig) => sig.name)]
      .map((n) => oldKey(n || ''))
      .filter((n) => n.length >= 5),
  );
  const sigTitles = new Set(sigs.map((sig) => oldKey(sig.title)).filter(Boolean));
  const usual = new Map<string, Map<string, number>>();
  for (const duty of s.cadreDuties || []) {
    const mine = usual.get(duty.cid) || new Map<string, number>();
    mine.set(duty.svc, (mine.get(duty.svc) || 0) + 1);
    usual.set(duty.cid, mine);
  }
  const max = Math.max(2, ...[...names.keys()].map((key) => key.split(' ').length));
  return {
    names,
    words,
    svcs,
    sigNames,
    signers: { commander: signers?.commander || '', sergeant: signers?.sergeant || '' },
    sigTitles,
    usual,
    perms: permsOf(s),
    max: Math.min(max, 6),
  };
}

/**
 * The people a text names: a last and a first name next to each other, in either order (accents and case ignored). A
 * lone last name is not enough.
 */
export function oldPeople(text: string, index: Pick<OldIndex, 'names' | 'max'>): OldPerson[] {
  const words = oldKey(text).split(' ');
  const found: OldPerson[] = [];
  for (let i = 0; i < words.length - 1; i++) {
    for (let n = 2; n <= index.max && i + n <= words.length; n++) {
      const person = index.names.get(words.slice(i, i + n).join(' '));
      if (person) found.push(person);
    }
  }
  return found;
}

export const NUM_DATE = /(?<!\d)(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})(?!\d)/g;
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const HOUR = /(?<!\d)(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/;
export const BIG_NUMBER = /^\d{5,}$/;

/** True when `text` holds a date (day 1–31, month 1–12, in any of the shapes of the form). */
export function hasDate(text: string): boolean {
  return ISO_DATE.test(text) || [...text.matchAll(NUM_DATE)].some((m) => Number(m[1]) <= 31 && Number(m[2]) <= 12);
}

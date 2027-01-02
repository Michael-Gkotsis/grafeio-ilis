// «Δικά μου πεδία» (L3.8): the rows of the card, the draft of a field and the commands of the two windows (pure).
//
// Purpose: `valueRows`, `deskWord`, `fieldLines`, `emptyDraft` / `draftOf`, `typeAllowed`, `draftProblem`, `fieldCmd`,
//   `draftTab` and `valsCmd` (the rules of a value draft are entities/own-field).
// Does NOT: draw anything or run a command (ui/*.tsx do); the edits of the choice rows are choices.ts.
// Owner layer: renderer/features/own-fields. Why: a test can read the rules with no screen.
// Covering test: test/levels-own-fields-ui.test.ts, test/own-fields-types-ui.test.ts.
import type { Command } from '../../../../shared/commands';
import type { OwnField, OwnTab, OwnWho } from '../../../../core/model/ownField';
import { deskNoun } from '../../../../core/org/officeWord';
import type { AppState } from '../../../../core/model/state';
import { type Deleted, livingVals } from '../../../../core/people/ownFields';
import {
  TYPE_WORD,
  WHO_WORD,
  canChangeType,
  canEdit,
  cardTab,
  fieldProblem,
  fieldsFor,
  isListType,
  splitMany,
  storeType,
  typeOf,
  ownText,
  isWarnDays,
  type OwnType,
} from '../../../../core/people/ownFields';
import { changesOf, shownItems } from '../../../entities/own-field';
import { END_MAX, daysBefore } from '../../../../core/ends/endDays';

export { addChoice, choicesOf, shownItems } from '../../../entities/own-field';

/** One row of a card: the field, its words on the screen and whether this desk may change the value. */
export interface ValueRow {
  f: OwnField;
  text: string;
  mine: boolean;
}

/** A tab of a card. */
export type CardTab = 'info' | 'admin' | 'pers';

/**
 * The rows of the card of the person `who` ('p' / 'c') with the key `ref` ('p:12' / 'c:abc'), of one tab or (no `tab`) of
 * all: none when the office has no field for him.
 */
export const valueRows = (
  s: Pick<AppState, 'ownFields'>,
  who: 'p' | 'c',
  ref: string,
  desk: string,
  tab?: CardTab,
): ValueRow[] =>
  fieldsFor(s, who)
    .filter((f) => !tab || cardTab(f, who) === tab)
    .map((f) => ({ f, text: ownText(f, ref), mine: canEdit(f, desk) }));

/** «Το αλλάζει το 3ο Γραφείο», or '' for a field of this desk or an office with no desks. */
export const deskWord = (f: OwnField, desk: string, names: Readonly<Record<string, string>> | null): string =>
  names && f.desk !== desk ? `(το αλλάζει το ${deskNoun(names[f.desk] || f.desk)})` : '';

/** «ειδοποίηση 14 μέρες πριν» of a date field that warns, else ''. */
const warnWords = (f: OwnField): string =>
  typeOf(f) !== 'date' || f.warn === undefined
    ? ''
    : 'ειδοποίηση ' + (f.warn === 0 ? 'την ίδια μέρα' : daysBefore(f.warn));

/** The words of a field in the list: name, type, for whom, the choices, the warning of a date. */
export const fieldLines = (f: OwnField): { name: string; sub: string } => ({
  name: f.name,
  sub: [TYPE_WORD[typeOf(f)], WHO_WORD[f.who], shownItems(f).join(', '), warnWords(f)].filter(Boolean).join(' · '),
});

/** One choice row of the form. `was` = its saved name; `used` = somebody has it, so it can only be hidden. */
export interface ChoiceRow {
  key: number;
  name: string;
  was?: string;
  off: boolean;
  used: boolean;
}

/** What the user writes in the form of one field. */
export interface Draft {
  id?: string;
  name: string;
  type: OwnType;
  who: OwnWho;
  tab: CardTab;
  /** The saved tab; set only for a field that is not in «Στοιχεία». */
  was?: OwnTab;
  choices: ChoiceRow[];
  grow: boolean;
  inNew?: boolean;
  /** The saved «in the new form»: so that switching it off is sent. */
  wasNew?: true;
  /** A date field: the days of warning as written; null = no warning. */
  warn: string | null;
  /** The saved field warns: so that switching it off is sent. */
  wasWarn?: true;
}

/** The days a NEW date field starts with. */
export const WARN_START = 14;

/** The draft of a new field: a text for everyone. */
export const emptyDraft = (): Draft => ({
  name: '',
  type: 'text',
  who: 'pc',
  tab: 'info',
  choices: [{ key: 0, name: '', off: false, used: false }],
  grow: true,
  warn: String(WARN_START),
});

/** The draft of a field that exists. A choice that only deleted people hold is not «used» (`gone`: the state). */
export function draftOf(f: OwnField, gone: Deleted = {}): Draft {
  const used = new Set(Object.values(livingVals(f, gone)).flatMap((v) => (typeOf(f) === 'many' ? splitMany(v) : [v])));
  const choices = (f.items || []).map((name, key): ChoiceRow => {
    return { key, name, was: name, off: !!f.off?.includes(name), used: used.has(name) };
  });
  return {
    id: f.id,
    name: f.name,
    type: typeOf(f),
    who: f.who,
    tab: f.tab ?? 'info',
    ...(f.tab ? { was: f.tab } : {}),
    choices: choices.length ? choices : emptyDraft().choices,
    grow: f.grow !== false,
    ...(f.inNew ? { inNew: true, wasNew: true } : {}),
    // a field that is no date yet starts like a new date field; a date field shows what is stored
    warn: typeOf(f) !== 'date' ? String(WARN_START) : f.warn === undefined ? null : String(f.warn),
    ...(f.warn !== undefined ? { wasWarn: true } : {}),
  };
}

/** False for a type the field cannot take any more, because it has values. */
export const typeAllowed = (old: OwnField | undefined, t: OwnType): boolean =>
  !old || !Object.keys(old.vals).length || canChangeType(typeOf(old), t);

const named = (d: Draft): ChoiceRow[] => d.choices.filter((c) => c.name.trim());

/** The written days as a number, or null when they are not a whole number of days. */
const warnDays = (text: string): number | null => {
  const n = /^\s*\d+\s*$/.test(text) ? Number(text) : null;
  return isWarnDays(n) ? n : null;
};

/** The warning part of the command: only for a date. */
function warnPart(d: Draft) {
  if (d.type !== 'date') return {};
  if (d.warn === null) return d.wasWarn ? { warn: null } : {};
  return { warn: warnDays(d.warn) };
}

/** The Greek reason the draft cannot be saved, or ''. */
export function draftProblem(d: Draft, all: readonly OwnField[]): string {
  if (isListType(d.type) && d.choices.some((c) => c.used && !c.name.trim()))
    return 'Μια επιλογή που έχει κάποιος δεν μπορεί να μείνει κενή';
  if (d.type === 'date' && d.warn !== null && warnDays(d.warn) === null)
    return `Γράψε πόσες μέρες πριν, από 0 ως ${END_MAX}`;
  const items = named(d).map((c) => c.name.trim());
  return fieldProblem({ id: d.id || '', name: d.name, ...storeType(d.type), items }, all);
}

/** Choices, hidden ones, «may not add» and renames of a list draft. A new field sends only what differs from the default. */
function listPart(d: Draft) {
  if (!isListType(d.type)) return {};
  const rows = named(d);
  const off = rows.filter((c) => c.off).map((c) => c.name.trim());
  const renames = Object.fromEntries(
    rows.flatMap((c): [string, string][] => (c.was && c.was !== c.name.trim() ? [[c.was, c.name.trim()]] : [])),
  );
  return {
    items: rows.map((c) => c.name.trim()),
    ...(d.id || off.length ? { off } : {}),
    ...(d.id || !d.grow ? { grow: d.grow } : {}),
    ...(Object.keys(renames).length ? { renames } : {}),
  };
}

/** The tab the form shows and saves: a field of στελέχη only has no «Διοικητικά» (their card has no such tab). */
export const draftTab = (d: Pick<Draft, 'who' | 'tab'>): CardTab =>
  d.who === 'c' && d.tab === 'admin' ? 'info' : d.tab;

/** The command that saves the draft; `hidden` keeps the state of a field that exists. */
export function fieldCmd(d: Draft, desk: string, hidden?: boolean): Command {
  const tab = draftTab(d);
  return {
    t: 'saveOwnField',
    field: {
      ...(d.id ? { id: d.id } : {}),
      desk,
      name: d.name.trim(),
      ...storeType(d.type),
      who: d.who,
      ...(tab !== 'info' ? { tab } : d.was ? { tab: null } : {}),
      ...listPart(d),
      ...warnPart(d),
      ...(d.inNew ? { inNew: true } : d.wasNew ? { inNew: false } : {}),
      ...(hidden ? { hidden: true } : {}),
    },
  };
}

/** The command that writes only the values that changed ('' = cleared); null when nothing changed. */
export function valsCmd(
  rows: readonly ValueRow[],
  ref: string,
  draft: Readonly<Record<string, string>>,
): Command | null {
  const got = changesOf(
    rows.flatMap((r) => (r.mine ? [r.f] : [])),
    ref,
    draft,
  );
  return got && { t: 'setOwnVals', who: ref, ...got };
}

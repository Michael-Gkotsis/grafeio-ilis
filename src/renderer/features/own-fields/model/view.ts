// «Δικά μου πεδία» (L3.8): the rows of the card, the draft of a field and the commands of the two windows (pure).
//
// Purpose: `valueRows`, `deskWord`, `fieldLines`, `emptyDraft` / `draftOf`, `typeAllowed`, `draftProblem`, `fieldCmd`,
//   `draftTab`, `choicesOf`, `addChoice` and `valsCmd`.
// Does NOT: draw anything or run a command (ui/*.tsx do); the edits of the choice rows are choices.ts.
// Owner layer: renderer/features/own-fields. Why: a test can read the rules with no screen.
// Covering test: test/levels-own-fields-ui.test.ts, test/own-fields-types-ui.test.ts.
import type { Command } from '../../../../shared/commands';
import type { OwnField, OwnTab, OwnWho } from '../../../../core/model/ownField';
import { deskNoun } from '../../../../core/org/officeWord';
import type { AppState } from '../../../../core/model/state';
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
  storedVal,
  typeOf,
  ownText,
  type OwnType,
} from '../../../../core/people/ownFields';
import { upperKey } from '../../../../core/lib/text';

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

/** The choices a person may pick now (the hidden ones are left out). */
export const shownItems = (f: OwnField): string[] => (f.items || []).filter((i) => !f.off?.includes(i));

/** The words of a field in the list: name, type, for whom, the choices. */
export const fieldLines = (f: OwnField): { name: string; sub: string } => ({
  name: f.name,
  sub: [TYPE_WORD[typeOf(f)], WHO_WORD[f.who], shownItems(f).join(', ')].filter(Boolean).join(' · '),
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
}

/** The draft of a new field: a text for everyone. */
export const emptyDraft = (): Draft => ({
  name: '',
  type: 'text',
  who: 'pc',
  tab: 'info',
  choices: [{ key: 0, name: '', off: false, used: false }],
  grow: true,
});

/** The draft of a field that exists. */
export function draftOf(f: OwnField): Draft {
  const used = new Set(Object.values(f.vals).flatMap((v) => (typeOf(f) === 'many' ? splitMany(v) : [v])));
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
  };
}

/** False for a type the field cannot take any more, because it has values. */
export const typeAllowed = (old: OwnField | undefined, t: OwnType): boolean =>
  !old || !Object.keys(old.vals).length || canChangeType(typeOf(old), t);

const named = (d: Draft): ChoiceRow[] => d.choices.filter((c) => c.name.trim());

/** The Greek reason the draft cannot be saved, or ''. */
export function draftProblem(d: Draft, all: readonly OwnField[]): string {
  if (isListType(d.type) && d.choices.some((c) => c.used && !c.name.trim()))
    return 'Μια επιλογή που έχει κάποιος δεν μπορεί να μείνει κενή';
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
      ...(hidden ? { hidden: true } : {}),
    },
  };
}

/** The choice of the field with the same name, in any case. */
const listed = (f: OwnField, name: string): string | undefined =>
  (f.items || []).find((i) => upperKey(i) === upperKey(name));

/** The ticks a «many» field offers: the shown choices, then what he has or has just typed that is not among them. */
export function choicesOf(f: OwnField, stored: string, draft: string, extra: readonly string[]): string[] {
  const shown = shownItems(f);
  const more = [...splitMany(stored), ...extra, ...splitMany(draft)].filter((c) => !shown.includes(c));
  return [...shown, ...new Set(more)];
}

/** «+ Στη λίστα»: the value with the typed choice ticked, or the Greek reason it cannot be a choice. */
export function addChoice(
  f: OwnField,
  value: string,
  typed: string,
): { value: string; name: string } | { error: string } {
  const t = typed.trim();
  if (t.includes(',')) return { error: 'Μια επιλογή δεν μπορεί να έχει κόμμα' };
  const name = listed(f, t) ?? t;
  const parts = splitMany(value);
  return { value: (parts.includes(name) ? parts : [...parts, name]).join(', '), name };
}

/** The choices of the draft that are new for the list (they are added by the same command). */
function newNames(f: OwnField, now: string, before: string): string[] {
  const t = typeOf(f);
  if (!isListType(t) || f.grow === false) return [];
  const had = splitMany(before);
  const typed = t === 'many' ? splitMany(now) : [now].filter(Boolean);
  return typed.filter((c) => !f.items?.includes(c) && (t === 'many' ? !had.includes(c) : c !== before));
}

/** The command that writes only the values that changed ('' = cleared); null when nothing changed. */
export function valsCmd(
  rows: readonly ValueRow[],
  ref: string,
  draft: Readonly<Record<string, string>>,
): Command | null {
  const changes = rows.flatMap(({ f, mine }) => {
    if (!mine || !(f.id in draft)) return [];
    const before = f.vals[ref] || '';
    const now = storedVal(f, draft[f.id]);
    return now === before ? [] : [{ id: f.id, now: now || null, add: newNames(f, now, before) }];
  });
  if (!changes.length) return null;
  const add = Object.fromEntries(changes.filter((c) => c.add.length).map((c) => [c.id, c.add]));
  return {
    t: 'setOwnVals',
    who: ref,
    vals: Object.fromEntries(changes.map((c) => [c.id, c.now])),
    ...(Object.keys(add).length ? { add } : {}),
  };
}

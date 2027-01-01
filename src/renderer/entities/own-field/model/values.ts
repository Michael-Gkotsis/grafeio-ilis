// The value draft of own fields (pure): which choices to offer, what changed, and what a new person takes.
//
// Purpose: `shownItems`, `choicesOf`, `addChoice`, `withTyped`, `changesOf`, `newFields` and `newOwn`.
// Does NOT: draw anything or run a command.
// Owner layer: renderer/entities/own-field. Why: the card window, the new-person forms and the table share these rules.
// Covering test: test/own-fields-types-ui.test.ts, test/own-fields-new.test.ts.
import type { OwnNew } from '../../../../core/commands/ownFieldCmds';
import type { OwnField } from '../../../../core/model/ownField';
import type { AppState } from '../../../../core/model/state';
import { upperKey } from '../../../../core/lib/text';
import { canEdit, fieldsFor, isListType, splitMany, storedVal, typeOf } from '../../../../core/people/ownFields';

/** The choices a person may pick now (the hidden ones are left out). */
export const shownItems = (f: OwnField): string[] => (f.items || []).filter((i) => !f.off?.includes(i));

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

/** The draft with the choices still in the «new» boxes ticked: typed text is never dropped without a word. */
export function withTyped(
  fields: readonly OwnField[],
  draft: Readonly<Record<string, string>>,
  typed: Readonly<Record<string, string>>,
): { draft: Record<string, string> } | { error: string } {
  const next = { ...draft };
  for (const f of fields) {
    const text = typed[f.id]?.trim();
    if (!text) continue;
    const put = addChoice(f, next[f.id] || '', text);
    if ('error' in put) return put;
    next[f.id] = put.value;
  }
  return { draft: next };
}

/** The choices of the draft that are new for the list (they are added by the same command). */
function newNames(f: OwnField, now: string, before: string): string[] {
  const t = typeOf(f);
  if (!isListType(t) || f.grow === false) return [];
  const had = splitMany(before);
  const typed = t === 'many' ? splitMany(now) : [now].filter(Boolean);
  return typed.filter((c) => !f.items?.includes(c) && (t === 'many' ? !had.includes(c) : c !== before));
}

/** The values of `draft` that differ from what `ref` has ('' → null), with the new choices; null when nothing changed. */
export function changesOf(
  fields: readonly OwnField[],
  ref: string,
  draft: Readonly<Record<string, string>>,
): { vals: Record<string, string | null>; add?: Record<string, string[]> } | null {
  const changes = fields.flatMap((f) => {
    if (!(f.id in draft)) return [];
    const before = f.vals[ref] || '';
    const now = storedVal(f, draft[f.id]);
    return now === before ? [] : [{ id: f.id, now: now || null, add: newNames(f, now, before) }];
  });
  if (!changes.length) return null;
  const add = Object.fromEntries(changes.filter((c) => c.add.length).map((c) => [c.id, c.add]));
  return {
    vals: Object.fromEntries(changes.map((c) => [c.id, c.now])),
    ...(Object.keys(add).length ? { add } : {}),
  };
}

/** The fields the form of a new soldier ('p') or cadre member ('c') asks: «Να φαίνεται και στο «Νέος …»», of this desk. */
export const newFields = (s: Pick<AppState, 'ownFields'>, who: 'p' | 'c', desk: string): OwnField[] =>
  fieldsFor(s, who).filter((f) => f.inNew && canEdit(f, desk));

/** What the command of a new person carries; nothing when no field is filled. */
export function newOwn(
  fields: readonly OwnField[],
  draft: Readonly<Record<string, string>>,
  typed: Readonly<Record<string, string>>,
): { own?: OwnNew; error?: string } {
  const all = withTyped(fields, draft, typed);
  if ('error' in all) return all;
  // a new person has no value yet, so nothing is cleared: every change is a string
  const got = changesOf(fields, '', all.draft);
  return got ? { own: got as OwnNew } : {};
}

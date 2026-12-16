// «Δικά μου πεδία» (L3.8): the words and the rules of the card block and of the two windows (pure).
//
// Purpose: `valueRows` (the rows «Όνομα: τιμή» of a card), `fieldLines` (the list of the manage window), `emptyDraft`,
//   `draftOf`, `draftProblem`, `fieldCmd`, `valsCmd`, `deskWord`, `kindLocked`.
// Does NOT: draw anything or run a command (ui/*.tsx do).
// Owner layer: renderer/features/own-fields. Why: a test can read the rules with no screen.
// Covering test: test/levels-own-fields-ui.test.ts.
import type { Command } from '../../../../shared/commands';
import type { OwnField, OwnKind, OwnWho } from '../../../../core/model/ownField';
import type { AppState } from '../../../../core/model/state';
import { KIND_WORD, WHO_WORD, canEdit, fieldProblem, fieldsFor, ownText } from '../../../../core/people/ownFields';

/** One row of a card: the field, its words on the screen and whether this desk may change the value. */
export interface ValueRow {
  f: OwnField;
  text: string;
  mine: boolean;
}

/** The rows of the card of the person `who` ('p' / 'c') with the key `ref` ('p:12' / 'c:abc'): none when the office has no field for him. */
export const valueRows = (s: Pick<AppState, 'ownFields'>, who: 'p' | 'c', ref: string, desk: string): ValueRow[] =>
  fieldsFor(s, who).map((f) => ({ f, text: ownText(f, ref), mine: canEdit(f, desk) }));

/** «Το αλλάζει το 3ο Γραφείο», or '' for a field of this desk or an office with no desks. */
export const deskWord = (f: OwnField, desk: string, names: Readonly<Record<string, string>> | null): string =>
  names && f.desk !== desk ? `(το αλλάζει το ${names[f.desk] || f.desk})` : '';

/** The words of a field in the list: name, kind, for whom. */
export const fieldLines = (f: OwnField): { name: string; sub: string } => ({
  name: f.name,
  sub: [KIND_WORD[f.kind], WHO_WORD[f.who], f.kind === 'list' ? (f.items || []).join(', ') : '']
    .filter(Boolean)
    .join(' · '),
});

/** True when the kind of the field may not change any more: it has a value. */
export const kindLocked = (f: OwnField | undefined): boolean => !!f && Object.keys(f.vals).length > 0;

/** What the user writes in the form of one field. `items` is the text of the list, one line each. */
export interface Draft {
  id?: string;
  name: string;
  kind: OwnKind;
  who: OwnWho;
  items: string;
}

/** The draft of a new field: a text for everyone. */
export const emptyDraft = (): Draft => ({ name: '', kind: 'text', who: 'pc', items: '' });
/** The draft of a field that exists. */
export const draftOf = (f: OwnField): Draft => ({
  id: f.id,
  name: f.name,
  kind: f.kind,
  who: f.who,
  items: (f.items || []).join('\n'),
});
const itemsOf = (d: Draft): string[] =>
  d.items
    .split('\n')
    .map((i) => i.trim())
    .filter(Boolean);

/** The Greek reason the draft cannot be saved, or ''. */
export const draftProblem = (d: Draft, all: readonly OwnField[]): string =>
  fieldProblem({ id: d.id || '', name: d.name, kind: d.kind, items: itemsOf(d) }, all);

/** The command that saves the draft; `hidden` keeps the state of a field that exists. */
export function fieldCmd(d: Draft, desk: string, hidden?: boolean): Command {
  return {
    t: 'saveOwnField',
    field: {
      ...(d.id ? { id: d.id } : {}),
      desk,
      name: d.name.trim(),
      kind: d.kind,
      who: d.who,
      ...(d.kind === 'list' ? { items: itemsOf(d) } : {}),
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
  const vals: Record<string, string | null> = Object.fromEntries(
    rows.flatMap(({ f, mine }): [string, string | null][] => {
      if (!mine || !(f.id in draft)) return [];
      const now = draft[f.id].trim();
      return now !== (f.vals[ref] || '') ? [[f.id, now || null]] : [];
    }),
  );
  return Object.keys(vals).length ? { t: 'setOwnVals', who: ref, vals } : null;
}

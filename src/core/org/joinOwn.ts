// The own fields of a joined state: one definition for each common field, with the values of every office.
//
// Purpose: `joinOwnFields` (`commonFields` of the offices, each value under the joined soldier number or cadre id) and
//   `renumberOwn` (the fields of one office for the pages that read each office alone).
// Does NOT: decide which fields are the same (core/people/ownCommon.ts) or store anything.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: every office makes its own field ids and numbers its own soldiers, so its values cannot be read as they are.
// Covering test: test/own-fields-total.test.ts.
import type { OwnField } from '../model/ownField';
import { commonFields, commonValue } from '../people/ownCommon';

/** The fields of one office below and how its numbers and ids are written in the joined state. */
export interface OfficeFields {
  fields: readonly OwnField[];
  pid: (id: number) => number;
  prefix: string;
}

const joinedKey = (key: string, o: Numbering): string =>
  key.startsWith('p:') ? 'p:' + o.pid(Number(key.slice(2))) : 'c:' + o.prefix + key.slice(2);

type Numbering = Pick<OfficeFields, 'pid' | 'prefix'>;

/** The fields of one office as they are, with its values under the joined numbers and ids (`JoinedHome.ownFields`). */
export const renumberOwn = (fields: readonly OwnField[], o: Numbering): OwnField[] =>
  fields
    .filter((f) => !f.hidden)
    .map((f) => ({
      ...f,
      vals: Object.fromEntries(Object.entries(f.vals).map(([k, v]) => [joinedKey(k, o), v])),
    }));

/**
 * @param own the fields of the own office (its numbers and ids are not changed); `offices` = the offices below, in order
 * @returns undefined when no office has a field to show, so the joined state stays as it was
 */
export function joinOwnFields(
  own: readonly OwnField[] | undefined,
  offices: readonly OfficeFields[],
): OwnField[] | undefined {
  const out = commonFields(
    own,
    offices.map((o) => o.fields),
  ).map(({ field, from }): OwnField => {
    // the own field may be hidden or gone at this point: only a field of `own` with the same id gives own values
    const mine = own?.find((f) => f.id === field.id && !f.hidden);
    const vals: Record<string, string> = { ...mine?.vals };
    for (const [i, f] of from.entries())
      for (const [key, value] of Object.entries(f?.vals ?? {})) {
        const v = f && commonValue(field, f, value);
        if (v) vals[joinedKey(key, offices[i])] = v;
      }
    return { ...field, vals };
  });
  return out.length ? out : undefined;
}

const valuesAs = (field: OwnField, from: OwnField): Record<string, string> =>
  Object.fromEntries(
    Object.entries(from.vals).flatMap(([key, value]) => {
      const v = commonValue(field, from, value);
      return v ? [[key, v]] : [];
    }),
  );

/**
 * The fields of each office read as the total reads them, for a question that runs office by office («Αναλύσεις»): each
 * common field is there under the id of the total, with the office's own numbers; an office without it has it empty
 * (`lacks`). Fields of one office only stay as they are.
 * @returns null when no two offices share a field, so nothing has to change
 */
export function officeOwnViews(
  own: readonly OwnField[] | undefined,
  offices: readonly (readonly OwnField[] | undefined)[],
): { own: OwnField[]; offices: OwnField[][] } | null {
  const common = commonFields(own, offices).filter((c) => c.field.common);
  if (!common.length) return null;
  const ids = new Set(common.map((c) => c.field.id));
  const view = (list: readonly OwnField[] | undefined, fed: (OwnField | undefined)[]): OwnField[] => {
    const used = new Set(fed);
    return [
      ...(list ?? []).filter((f) => !ids.has(f.id) && !used.has(f)),
      ...common.map((c, i): OwnField => {
        const f = fed[i];
        return f ? { ...c.field, vals: valuesAs(c.field, f) } : { ...c.field, vals: {}, lacks: true };
      }),
    ];
  };
  const mine = common.map((c) => own?.find((f) => f.id === c.field.id && !f.hidden));
  return {
    own: view(own, mine),
    offices: offices.map((list, i) =>
      view(
        list,
        common.map((c) => c.from[i]),
      ),
    ),
  };
}

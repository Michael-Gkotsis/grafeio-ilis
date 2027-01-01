// «Λήξεις»: the days of the own date fields that warn («Δικά μου πεδία»).
//
// Purpose: `ownEnds` gives one candidate for each visible date field with `warn` and each active soldier or cadre member the
//   field is for who has a day in it, from `OWN_LATE_BACK` days ago up to `last`.
// Does NOT: apply the days of warning, group rows or sort (ends.ts). With no field with `warn` it reads nobody.
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: a day the user wrote on a card (a licence, a certificate) must be seen before it passes. Only the values that are set
//   are walked, not every person for every field.
// Covering test: test/own-fields-ends.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { OwnField } from '../model/ownField';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { fieldsFor, typeOf } from '../people/ownFields';
import { cadreWho, soldierWho, type EndCand } from './endsSources';
import type { EndWho } from './types';

/**
 * How many days a passed day stays as a late row. A new date on the card takes it away at once; with no new date a month is
 * enough to see it, and years of old certificates do not fill the page.
 */
export const OWN_LATE_BACK = 30;

/** The fields of one side that warn. */
const warning = (state: AppState, side: 'p' | 'c'): (OwnField & { warn: number })[] =>
  fieldsFor(state, side).filter((f): f is OwnField & { warn: number } => typeOf(f) === 'date' && f.warn !== undefined);

function candidates(
  fields: readonly (OwnField & { warn: number })[],
  side: 'p' | 'c',
  who: (id: string) => EndWho | null,
  today: ISODate,
  last: ISODate,
): EndCand[] {
  const since = addDays(today, -OWN_LATE_BACK);
  return fields.flatMap((f) =>
    Object.entries(f.vals).flatMap(([key, day]): EndCand[] => {
      // why the last test: «2027-02-30» passes the reader's pattern but is no day
      if (!key.startsWith(side + ':') || day < since || day > last || addDays(day, 0) !== day) return [];
      const w = who(key.slice(2));
      if (!w) return [];
      return [
        {
          day,
          kind: 'own',
          item: f.name,
          what: f.name,
          who: w,
          ref: { t: 'own', f: f.id },
          warn: f.warn,
          plain: true,
          ...(day < today ? { late: true } : {}),
        },
      ];
    }),
  );
}

/**
 * The candidates of the kind `own`.
 * @param pm - soldiers by id
 * @param today - ISODate, local app time
 * @param last - the last day to look at
 */
export function ownEnds(state: AppState, pm: ReadonlyMap<number, Person>, today: ISODate, last: ISODate): EndCand[] {
  const soldiers = warning(state, 'p');
  const cadre = warning(state, 'c');
  const members = cadre.length ? new Map((state.cadreList || []).map((c) => [c.id, c])) : null;
  return [
    ...candidates(
      soldiers,
      'p',
      (id) => {
        const p = pm.get(Number(id));
        return p?.active ? soldierWho(p) : null;
      },
      today,
      last,
    ),
    ...candidates(
      cadre,
      'c',
      (id) => {
        const c = members?.get(id);
        return c?.active ? cadreWho(c) : null;
      },
      today,
      last,
    ),
  ];
}

// State of the «Στοιχεία υπηρεσιών» dialog of a cadre member.
// Purpose: `useDutyPersonForm` holds the draft (group, own limit, light duties, no 24-hour duties, weekdays he does not
//   want) and saves it with the command `setCadreDutyOf`.
// Does NOT: draw anything (ui/DutyPersonDialog.tsx) or decide who may do a duty (core/cadre/dutyEligible.ts).
// Owner layer: renderer/features/cadre-edit. Why: ported from main (screens/cadreDuty.ts DutyPersonDialog, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { useState } from 'react';
import { catOf, dutyCfgOf, personOf } from '../../../../shared/cadreDuty';
import { rankTxt } from '../../../../shared/ranks';
import type { Cadre, CadreDutyPerson } from '../../../../shared/domain';
import { useStore } from '../../../shared/model';
import { useDirty, useToast } from '../../../shared/ui';

/** The draft. Dates are '' while empty; `limit` stays text until it is saved. */
export interface DutyPersonDraft {
  group: string;
  /** The other groups of a member in many groups (PR 2.35); edited in Στελέχη › Υπηρεσίες › Ομάδες, kept here. */
  more: string[];
  own: boolean;
  limit: string;
  none: boolean;
  noneUntil: string;
  only: boolean;
  onlySvc: string[];
  onlyUntil: string;
  no24: boolean;
  no24Until: string;
  no24Why: string;
  noDow: number[];
}

/** The draft the dialog opens with, from what is saved for the member. */
export function draftOf(p: CadreDutyPerson, groupIds: string[]): DutyPersonDraft {
  return {
    group: p.group && groupIds.includes(p.group) ? p.group : '',
    more: (p.more || []).filter((g) => groupIds.includes(g)),
    own: p.limit != null,
    limit: p.limit != null ? String(p.limit) : '',
    none: !!p.none,
    noneUntil: p.none?.until || '',
    only: !!p.only,
    onlySvc: p.only?.services || [],
    onlyUntil: p.only?.until || '',
    no24: !!p.no24,
    no24Until: p.no24?.until || '',
    no24Why: p.no24?.why || '',
    noDow: p.noDow || [],
  };
}

/** The options to save, without the empty parts. */
export function personOfDraft(f: DutyPersonDraft): CadreDutyPerson {
  const limit = Number(f.limit);
  return {
    ...(f.group ? { group: f.group } : {}),
    ...(f.group && f.more.some((g) => g !== f.group) ? { more: f.more.filter((g) => g !== f.group) } : {}),
    ...(f.own ? { limit: Math.floor(limit) } : {}),
    ...(f.none ? { none: f.noneUntil ? { until: f.noneUntil } : {} } : {}),
    ...(f.only ? { only: { services: f.onlySvc, ...(f.onlyUntil ? { until: f.onlyUntil } : {}) } } : {}),
    ...(f.no24
      ? {
          no24: {
            ...(f.no24Until ? { until: f.no24Until } : {}),
            ...(f.no24Why.trim() ? { why: f.no24Why.trim() } : {}),
          },
        }
      : {}),
    ...(f.noDow.length ? { noDow: f.noDow } : {}),
  };
}

/**
 * Everything the dialog reads and calls.
 * @returns `f` and `set` (the draft), `dirty`, `bad` (the own limit is wrong, or «only» has no service), `cfg`, `lim` (the
 *   limit of the category of the member), `save`
 */
export function useDutyPersonForm(c: Cadre, onClose: () => void) {
  const { state, run } = useStore();
  const toast = useToast();
  const cfg = dutyCfgOf(state.settings);
  const [f, setF] = useState(() =>
    draftOf(
      personOf(state, c.id),
      cfg.groups.map((g) => g.id),
    ),
  );
  const dirty = useDirty(f);
  const lim = cfg.limits[catOf(state, c)];
  const limN = Number(f.limit);
  const bad = (f.own && (f.limit.trim() === '' || !Number.isFinite(limN) || limN < 0)) || (f.only && !f.onlySvc.length);
  const set = <K extends keyof DutyPersonDraft>(k: K, v: DutyPersonDraft[K]) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    // the own measures of the unit (PA.4) are edited in Στελέχη › Ευεργετικά Μέτρα: saving this card keeps them
    const keep = personOf(state, c.id);
    const person = {
      ...personOfDraft(f),
      ...(keep.measures?.length ? { measures: keep.measures } : {}),
      ...(keep.skip?.length ? { skip: keep.skip } : {}), // PA.5: «Ποιος κάνει τι» is edited in Στελέχη › Υπηρεσίες
    };
    if (await run({ t: 'setCadreDutyOf', cid: c.id, person: Object.keys(person).length ? person : null }, false)) {
      onClose();
      toast({ text: rankTxt(c) + ' ' + c.last + ': αποθηκεύτηκαν τα στοιχεία υπηρεσιών' });
    }
  };
  return { f, set, dirty, bad, cfg, lim, save };
}

// State of the «Υπηρεσίες στελεχών» settings card.
// Purpose: `useCadreDuty` holds the unsaved form of the groups, the services, the limits, the rest and the carry, and saves
//   it as the `cadreDuty` setting.
// Does NOT: draw anything (ui/sections/CadreDutyCard.tsx) or count duties (core/cadre/dutyCount.ts).
// Owner layer: renderer/features/cadre-duty-set. Why: ported from main (screens/cadreDutySet.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { useMemo, useState } from 'react';
import { needText } from '../../../../core/duty/needRule';
import { colShort } from '../../../../shared/cadre';
import { dutyCfgOf, inGroup } from '../../../../shared/cadreDuty';
import { OWN_COL_TAG, cadreAbsKinds, hkColShortOf, hkColsOf } from '../../../../shared/ranks';
import type { CadreDutyCfg, CadreDutyGroup, CadreService } from '../../../../shared/domain';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { needWhyOf, wrongNames } from './cadreDutyView';
import { fnShown, sideShown } from '../../../shared/lib/functions';

/** The form: the numbers of the limits stay as typed text until they are saved. */
export interface DutyForm {
  groups: CadreDutyGroup[];
  offBase: string;
  offExtra: string;
  ncoBase: string;
  ncoExtra: string;
  rest: string;
  carry: boolean;
  fairHol: boolean;
}

const formOf = (c: CadreDutyCfg): DutyForm => ({
  groups: c.groups.map((g) => ({
    ...g,
    services: g.services.map((v) => ({ ...v, ...(v.days ? { days: [...v.days] } : {}) })),
  })),
  offBase: String(c.limits.off.base),
  offExtra: String(c.limits.off.extra),
  ncoBase: String(c.limits.nco.base),
  ncoExtra: String(c.limits.nco.extra),
  rest: String(c.rest),
  carry: c.carry,
  fairHol: c.fairHol,
});
const num = (v: string): number => Number(String(v).replace(',', '.'));
/** A typed whole number, 0 or more; `d` when it is wrong. */
export const nz = (v: string, d: number): number => {
  const x = num(v);
  return Number.isFinite(x) && x >= 0 ? Math.floor(x) : d;
};

/** The settings the form stores: names trimmed, codes in capitals, a wrong number replaced by the default. */
const cfgOfForm = (f: DutyForm): CadreDutyCfg => ({
  groups: f.groups.map((g) => ({
    ...g,
    name: g.name.trim(),
    services: g.services.map((v) => ({ ...v, name: v.name.trim(), short: v.short.trim().toUpperCase() })),
  })),
  limits: {
    off: { base: nz(f.offBase, 3), extra: nz(f.offExtra, 1) },
    nco: { base: nz(f.ncoBase, 4), extra: nz(f.ncoExtra, 1) },
  },
  rest: nz(f.rest, 1),
  carry: f.carry,
  fairHol: f.fairHol,
});

/**
 * Everything the card reads and calls.
 * @returns `f` and `setF` (the form), `dirty`, `bad` (something closes «Αποθήκευση»: `wrong` = a name, a code or a number, `needBad` = a rule of own fields that is not ready), `planned` (duties of the given services already in the schedule), `cols` (the «ΗΚΑΙ» columns the
 *   statuses of the cadre use: [id, short name]), `members` (how many members a group has), `ids` (the ids in use),
 *   `setG` and `setS` (change a group or a service), `save`
 */
export function useCadreDuty() {
  const { state, run } = useStore();
  const toast = useToast();
  const [f, setF] = useState(() => formOf(dutyCfgOf(state.settings)));
  const dirty = JSON.stringify(f) !== JSON.stringify(formOf(dutyCfgOf(state.settings)));
  // the «ΗΚΑΙ» columns the statuses of the cadre use (each column once)
  const cols = useMemo(() => {
    const seen = new Map<string, string>();
    for (const k of cadreAbsKinds(state.settings.lists))
      if (k[2] && !seen.has(k[2])) seen.set(k[2], colShort(k[2], state.settings.lists) || k[1]);
    // the user's own columns are always available (Michael 17/11)
    for (const o of hkColsOf(state.settings.lists))
      if (!seen.has(o.key)) seen.set(o.key, hkColShortOf(o.key, state.settings.lists) + OWN_COL_TAG);
    return [...seen];
  }, [state.settings.lists]);
  const members = (id: string) => Object.values(state.cadreDutyOf || {}).filter((p) => inGroup(p, id)).length;
  // how many duties of these services are already in the schedule (a delete hides them, it does not remove them)
  const planned = (sids: string[]) => (state.cadreDuties || []).filter((x) => sids.includes(x.svc)).length;
  const ids = (k: 'g' | 's') => f.groups.flatMap((g) => (k === 'g' ? [g.id] : g.services.map((v) => v.id)));
  const needBad = needWhyOf(state.ownFields, f.groups);
  const wrong =
    wrongNames(f.groups) ||
    [f.offBase, f.offExtra, f.ncoBase, f.ncoExtra, f.rest].some((v) => Number.isNaN(num(v)) || num(v) < 0);
  const bad = wrong || !!needBad;
  const words = (v: CadreService) => needText(state, v.need);
  const setG = (id: string, patch: Partial<CadreDutyGroup>) =>
    setF({ ...f, groups: f.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  const setS = (gid: string, sid: string, patch: Partial<CadreService>) =>
    setG(gid, {
      services: (f.groups.find((g) => g.id === gid)?.services || []).map((v) =>
        v.id === sid ? { ...v, ...patch } : v,
      ),
    });
  const save = async () => {
    if (bad) return false;
    const cfg = cfgOfForm(f);
    const ok = await run(
      {
        t: 'setSettings',
        settings: { cadreDuty: cfg },
        text: 'υπηρεσίες στελεχών (' + (cfg.groups.map((g) => g.name).join(', ') || 'χωρίς ομάδες') + ')',
      },
      false,
    );
    // The form shows what was stored (capitals, trimmed), or the «Δεν αποθηκεύτηκαν» bar stays.
    if (ok) {
      setF(formOf(dutyCfgOf(ok.settings)));
      toast({ text: 'Αποθηκεύτηκαν οι υπηρεσίες των στελεχών' });
    }
    return ok;
  };
  usePending(dirty, { label: 'Υπηρεσίες στελεχών', save, discard: () => setF(formOf(dutyCfgOf(state.settings))) });
  // a closed function is not named (Ρυθμίσεις › Λειτουργίες); the stored values stay
  const hkai = fnShown(state.settings, 'hkai');
  const soldiers = fnShown(state.settings, 'guard') && sideShown(state.settings, 'p');
  return {
    f,
    setF,
    dirty,
    bad,
    wrong,
    needBad,
    cols,
    members,
    planned,
    ids,
    setG,
    setS,
    save,
    hkai,
    soldiers,
    needText: words,
  };
}

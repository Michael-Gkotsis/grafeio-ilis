// State and actions of the cadre dialog.
// Purpose: `useCadreForm` holds the option lists, the form fields, the touched-row flag and the save, for `CadreDialog`.
// Does NOT: draw anything. Every hook of the dialog is called here, in the order the dialog had them.
// Owner layer: renderer/features/cadre-edit. Why: moved verbatim from CadreDialog's body (Phase 5.3c).
// Covering test: test/cadre.test.ts, test/dialog-cases.test.ts.
import { useMemo, useState } from 'react';
import { EPOP_ROWS, isEpop } from '../../../../shared/rules';
import { listOf, optionsOf, rankTxt } from '../../../../shared/ranks';
import type { Cadre, CadreSex } from '../../../../shared/domain';
import { fieldOptions } from '../../../../core/people/fieldLists';
import { upper } from '../../../../core/lib/text';
import { listSpelling, rankGroups } from '../../../../core/people/rankGroups';
import { useNewOwn } from '../../../entities/own-field';
import { useStore } from '../../../shared/model';
import { useDirty, useToast } from '../../../shared/ui';

/** The state of the dialog and its actions. */
export function useCadreForm(c: Partial<Cadre>, onClose: () => void) {
  const { run, state } = useStore();
  const toast = useToast();
  const lists = state.settings.lists;
  const ranks = useMemo(
    () =>
      optionsOf(
        listOf(lists, 'cadreRanks'),
        state.cadreList.map((x) => listSpelling(lists, x.rank)),
      ),
    [state.cadreList, lists],
  );
  const groups = useMemo(() => rankGroups(ranks), [ranks]);
  const specs = useMemo(
    () =>
      optionsOf(
        listOf(lists, 'specs'),
        state.cadreList.map((x) => x.spec || ''),
      ),
    [state.cadreList, lists],
  );
  // specialty: only from Settings › Λίστες › Ειδικότητες (Michael 24/11)
  const eids = useMemo(() => listOf(lists, 'eids'), [lists]);
  // PF.2: the list «Θέσεις στελεχών» and the positions the cadre already have
  const roles = useMemo(() => fieldOptions(state, 'cadreRoles', lists), [state.cadreList, lists]);
  const wtypes = useMemo(() => optionsOf(listOf(lists, 'weaponTypes'), [c.wtype || '']), [lists, c.wtype]);
  const origins = useMemo(
    () =>
      optionsOf(listOf(lists, 'origins'), [
        ...state.cadreList.map((x) => x.origin),
        ...state.people.map((p) => p.origin),
      ]),
    [state.cadreList, state.people, lists],
  );
  const [f, setF] = useState({
    rank: listSpelling(lists, c.rank || ''),
    origin: c.origin || '',
    hk: c.hk || 'Λοχίες',
    spec: c.spec || '',
    eid: c.eid || '',
    last: c.last || '',
    first: c.first || '',
    am: c.am || '',
    phone: c.phone || '',
    role: c.role || '',
    active: c.active ?? true,
    monthMax: c.monthMax as number | undefined,
    wtype: c.wtype || '',
    weapon: c.weapon || '',
    rack: c.rack || '',
    wpos: c.wpos || '',
    sex: (c.sex || '') as CadreSex | '',
    si: c.si || '',
  });
  // ΕΠΟΠ/ΟΒΑ (Michael, 21/10): πόσες υπηρεσίες τον μήνα· με όριο μπαίνει στις θέσεις των Υπηρεσιών, μόνο με το χέρι
  const duty = isEpop({ rank: f.rank, origin: f.origin }, lists) || EPOP_ROWS.includes(f.hk) || !!c.monthMax;
  const [hkTouched, setHkTouched] = useState(!!c.id);
  const own = useNewOwn('c', !c.id);
  const changed = useDirty(f);
  const dirty = changed || own.dirty;
  const save = async () => {
    const got = own.take();
    if (got.error) return toast({ text: got.error, tone: 'bad' });
    if (await run({ t: 'saveCadre', cadre: { ...f, id: c.id }, ...(got.own ? { own: got.own } : {}) }, false)) {
      onClose();
      toast({
        text:
          (c.id ? 'Αποθηκεύτηκε: ' : 'Προστέθηκε: ') +
          upper(rankTxt({ rank: f.rank, origin: f.origin })) +
          ' ' +
          upper(f.last) +
          (c.id && c.active !== f.active ? (f.active ? ', σε δύναμη' : ', εκτός δύναμης') : ''),
      });
    }
  };
  return { ownNode: own.node, settings: state.settings, lists, ranks, groups, specs, eids, roles, wtypes, origins, f, setF, duty, hkTouched, setHkTouched, dirty, save };
}

/** What `useCadreForm` returns. */
export type CadreFormModel = ReturnType<typeof useCadreForm>;

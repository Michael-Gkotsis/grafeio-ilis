// Saving a cadre status: asks first when it falls on his duties, then sends `addCadreAbs` and shows the toast.
// Purpose: `useStatusSave` holds the duties he would keep (`cadreDutiesIn`), the question state and `save(free)`.
// Does NOT: draw the dialog (ui/StatusDialog.tsx, ui/FreeDialog.tsx) or empty the duties (the command with `free` does).
// Owner layer: renderer/features/cadre-edit. Why: Michael 4/12 (Q1); keeps `StatusDialog` under the function size limit.
// Covering test: test/cadre-abs-free.test.ts.
import { useMemo, useState } from 'react';
import { cadreDutiesIn } from '../../../../core/cadre/dutyIn';
import { inText } from '../../../../core/lib/text';
import { dm } from '../../../../shared/dates';
import type { CadrePun } from '../../../../core/model/cadreRecord';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { fnShown } from '../../../shared/lib/functions';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { findFill } from '../ui/FreeDialog';

/** What `useStatusSave` needs from the dialog. */
export interface StatusSaveIn {
  c: Cadre;
  abs?: CadreAbs;
  f: { kind: string; from: string; to: string; note: string; free?: number };
  label: string;
  replace: boolean;
  bad: boolean;
  /** The penalty fields; undefined = none. */
  pun?: CadrePun;
  /** «Επίπληξη»: only a record, he keeps his duties. */
  record: boolean;
  onClose: () => void;
}

/** The duties inside the new status, the question flag and `save(free)` (`free` = «Βγάλ' τον από αυτές»). */
export function useStatusSave({ c, abs, f, label, replace, bad, pun, record, onClose }: StatusSaveIn) {
  const { run, today, state } = useStore();
  const toast = useToast();
  const nav = useNav();
  const [freeAsk, setFreeAsk] = useState(false);
  const duties = useMemo(
    () => (bad || record ? [] : cadreDutiesIn(state, c.id, f.kind, f.from, f.to, today)),
    [state, c.id, f.kind, f.from, f.to, bad, record, today],
  );
  const save = async (free = false) => {
    const abs0 = { id: abs?.id, cid: c.id, ...f, note: f.note.trim() || undefined, ...(pun ? { pun } : {}) };
    if (!(await run({ t: 'addCadreAbs', abs: abs0, replace, ...(free ? { free: true } : {}) }, false))) return;
    onClose();
    // «Βρες αντικαταστάτη» leads to a screen: only for a duty of an open function
    const found = duties.find((x) => fnShown(state.settings, x.kind === 'duty' ? 'cadre.duty' : 'guard'));
    const when = dm(f.from) + (f.to !== f.from ? '–' + dm(f.to) : '');
    toast({
      text: rankTxt(c) + ' ' + c.last + ': ' + inText(label) + ' ' + when,
      ...(free && found ? { actions: [findFill(found, nav)] } : {}),
    });
  };
  return { duties, freeAsk, setFreeAsk, save };
}

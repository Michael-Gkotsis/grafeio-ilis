// State and save of the table «Νέα όπλα».
// Purpose: `useWeaponEntry`: the typed lines, the one type for all, the search, the plan (`entryPlan`) and `save` = ONE
//   `setWeapons` command (one undo) with its toast.
// Does NOT: draw anything (ui/WeaponEntryDialog.tsx) or decide what a problem is (core/weapons/weaponEntry.ts).
// Owner layer: renderer/features/weapon-entry. Why: P-050 / P-253 b: one window for number + type + rack, many soldiers.
// Covering test: test/pr222-weapons.test.ts.
import { useMemo, useState } from 'react';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { Person } from '../../../../shared/domain';
import { normGreek } from '../../../../shared/text';
import { listOf } from '../../../../shared/ranks';
import { weaponKey } from '../../../../shared/weapons';
import { entryPlan, type EntryRow } from '../../../../core/weapons/weaponEntry';

/** The most lines drawn at once (the search narrows the rest): the Atom PC draws a long table slowly. */
export const MAX_LINES = 60;

/** Props of the dialog. */
export interface WeaponEntryProps {
  /** Soldiers to show first (the card opens the table with one soldier); empty = every soldier without a number. */
  pids?: number[];
  onClose: () => void;
}

/** The soldiers who can get a new number: in the strength, with no number yet. */
export const wanting = (people: Person[]): Person[] => people.filter((p) => p.active && !weaponKey(p.weapon));

/** State of the table. */
export function useWeaponEntry({ pids, onClose }: WeaponEntryProps) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const types = useMemo(() => listOf(state.settings.lists, 'weaponTypes'), [state.settings.lists]);
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [vals, setVals] = useState<Record<number, Omit<EntryRow, 'pid'>>>({});
  const all = useMemo(() => wanting(state.people), [state.people]);
  const only = pids?.length ? new Set(pids) : null;
  const shown = useMemo(() => {
    const t = normGreek(q.trim());
    const base = only ? all.filter((p) => only.has(p.id)) : all;
    return (t ? base.filter((p) => normGreek(p.last + ' ' + p.first + ' ' + (p.asm || '')).includes(t)) : base).slice(
      0,
      MAX_LINES,
    );
  }, [all, q, pids]);
  const rows: EntryRow[] = useMemo(() => Object.entries(vals).map(([pid, v]) => ({ pid: +pid, ...v })), [vals]);
  const plan = useMemo(() => entryPlan(rows, type, state.people), [rows, type, state.people]);
  const set = (pid: number, k: 'no' | 'rack' | 'wpos', v: string) =>
    setVals((o) => ({ ...o, [pid]: { ...(o[pid] ?? { no: '' }), [k]: v } }));
  const ok = plan.changes.length > 0 && plan.problems.length === 0;
  const save = async () => {
    if (!ok) return;
    const n = plan.changes.length;
    if (!(await run({ t: 'setWeapons', changes: plan.changes, what: 'νέα όπλα' }, false))) return;
    toast({ text: n + (n === 1 ? ' νέο όπλο' : ' νέα όπλα') + (type ? ' (' + type + ')' : ''), actions: [undoMark()] });
    onClose();
  };
  return {
    types,
    type,
    setType,
    q,
    setQ,
    vals,
    set,
    shown,
    more: Math.max(0, all.length - shown.length),
    plan,
    ok,
    save,
  };
}

/** What `useWeaponEntry` returns. */
export type WeaponEntry = ReturnType<typeof useWeaponEntry>;

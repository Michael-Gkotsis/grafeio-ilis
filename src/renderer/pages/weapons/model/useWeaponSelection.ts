// Second part of the state of the «Οπλισμός» screen: the ticked people and the dialogs of the bulk bar.
// Purpose: `useWeaponSelection`: `sel`, the exit / entry dialogs, `onlySel`, the write-in-table switch, the pick message,
//   the last reason, `exit` and `toggle` (Shift-click ticks everything in between, as shown).
// Does NOT: build the rows (`rowsRef` is filled by useWeaponList) or write a command.
// Owner layer: renderer/pages/weapons. Why: moved verbatim from screens/weapons.ts (Phase 6).
// Covering test: test/screens-main.test.ts, test/weapons.test.ts.
import { useCallback, useMemo, useRef, useState } from 'react';
import { listOf } from '../../../../shared/ranks';
import type { Person } from '../../../../shared/domain';
import { idRange } from '../../../../shared/weapons';
import { pickTab } from '../../../shared/lib/shown';
import type { WeaponBase } from './useWeaponBase';

/** The message under the pick bar: green when it worked, yellow or red when somebody was left out. */
export interface PickMsg {
  tone: string;
  text: string;
}

/** The ticked people, the bulk dialogs and the pick message. */
export function useWeaponSelection({ lists, nav, state }: WeaponBase) {
  // Ticked for exit / entry together; the dialogs: exit (pids) and entry (ids of moves).
  const [sel, setSel] = useState(() => new Set<number>());
  const [outFor, setOutFor] = useState<number[] | null>(null);
  const [outReason, setOutReason] = useState('');
  const [outHint, setOutHint] = useState(''); // a line for the exit window (set by «Από υπηρεσία»)
  const outReasons = useMemo(() => listOf(lists, 'weaponOut'), [lists]);
  const [inFor, setInFor] = useState<string[] | null>(null);
  // a hidden tab (Ρυθμίσεις › Λειτουργίες) opens the first shown one
  const tab: string = pickTab(state.settings, 'weapons', nav.params.wtab || 'weapons');
  const [onlySel, setOnlySel] = useState(false); // «Επιλεγμένοι»: only the ticked, whatever the filters say
  const [write, setWrite] = useState(false); // «Γράψε στον πίνακα»: every cell is a field (screen state only)
  const [pickMsg, setPickMsg] = useState<PickMsg | null>(null);
  // The last exit reason: «Ώρα…» opens with it, so Enter confirms.
  const [lastReason, setLastReason] = useState('');
  const rowsRef = useRef<Person[]>([]);
  const anchorRef = useRef<number | null>(null);
  // Shift-click: everything in between (as shown) takes the value of the last click.
  const toggle = useCallback((id: number, shift?: boolean) => {
    const a = anchorRef.current;
    anchorRef.current = id;
    setSel((s) => {
      const on = !s.has(id);
      const r =
        shift && a != null
          ? idRange(
              rowsRef.current.map((p) => p.id),
              a,
              id,
            )
          : [];
      const ids = r.length ? r : [id];
      return on ? new Set([...s, ...ids]) : new Set([...s].filter((x) => !ids.includes(x)));
    });
  }, []);
  // «Έξοδος» of one row: ticks that person, the bar at the bottom asks for the reason.
  const exit = useCallback((id: number) => setSel((s) => new Set([...s, id])), []);
  return {
    sel,
    setSel,
    outFor,
    setOutFor,
    outReason,
    setOutReason,
    outHint,
    setOutHint,
    outReasons,
    inFor,
    setInFor,
    tab,
    onlySel,
    setOnlySel,
    write,
    setWrite,
    exit,
    pickMsg,
    setPickMsg,
    lastReason,
    setLastReason,
    rowsRef,
    toggle,
  };
}

/** Everything `useWeaponSelection` returns. */
export type WeaponSelection = ReturnType<typeof useWeaponSelection>;

// Sixth part of the state of the «Οπλισμός» screen: ticking people by group, by scan, by last exit and by duty.
// Purpose: `useWeaponPick`: `tick` (tick those who can go out of a group and say how many and why not), `byIds`, `doScan`
//   (Enter in the search box: a seat, a weapon number or an ΑΣΜ), the focus the Ctrl+K «Έξοδος όπλων…» asks for, and the two
//   pick menus' lists `redo` («Ξανά οι ίδιοι») and `duties` («Από υπηρεσία»).
// Does NOT: draw the menus (ui/PickMenu.tsx) or write a command.
// Owner layer: renderer/pages/weapons. Why: moved verbatim from screens/weapons.ts (Phase 6).
// Covering test: test/screens-main.test.ts, test/weapons.test.ts.
import { useEffect, useMemo, useRef } from 'react';
import { upper } from '../../../../shared/text';
import { rkShort } from '../../../entities/person';
import { type Person, shortName } from '../../../../shared/domain';
import { dutyPicks, outSplit, redoGroups, scanFind, skipTxt } from '../../../../shared/weapons';
import type { WeaponBase } from './useWeaponBase';
import type { WeaponSelection } from './useWeaponSelection';

/** Said in the exit window opened by «Από υπηρεσία»: the armed duties go out alone at their hours. */
const DUTY_HINT = 'Οι ένοπλες υπηρεσίες βγαίνουν και μόνες τους στις ώρες τους. Γράψε εδώ ώρα μόνο αν βγαίνουν αλλιώς.';

/** The pick bar. */
export function useWeaponPick(base: WeaponBase, selection: WeaponSelection) {
  const { state, nav, info, date, q, setQ } = base;
  const { sel, setSel, setPickMsg, tab, setOutFor, setOutReason, setOutHint } = selection;
  // Ticks those of a group who can go out, and says how many and why not the rest.
  const tick = (ps: Person[], label: string) => {
    const x = outSplit(ps, info);
    const have = x.go.filter((p) => sel.has(p.id)).length;
    setSel((s) => new Set([...s, ...x.go.map((p) => p.id)]));
    setPickMsg({
      tone: x.go.length ? 'ok' : 'warn',
      text:
        label +
        ': τσεκαρίστηκαν ' +
        x.go.length +
        ' από ' +
        ps.length +
        (have ? ' (' + have + ' ήδη επιλεγμένοι)' : '') +
        (skipTxt(x) ? ' · ' + skipTxt(x) : ''),
    });
  };
  // «Από υπηρεσία» (P-110): ticks the people, then ASKS (the exit window: who, reason, hour) before anything is written.
  const dutyOut = (ps: Person[], label: string) => {
    tick(ps, label);
    const go = outSplit(ps, info).go;
    if (!go.length) return;
    setOutReason(upper(label));
    setOutHint(DUTY_HINT);
    setOutFor(go.map((p) => p.id));
  };
  const byIds = (ids: number[]) => {
    const byId = new Map(state.people.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter(Boolean) as Person[];
  };
  // Enter in the search box: a seat (Ε 23), a weapon number or an ΑΣΜ ticks that man, from everybody in strength.
  // A text that is a name only filters; it says «Δεν βρέθηκε» when no row is left.
  const doScan = (none: boolean) => {
    const t = q.trim();
    if (!t) return;
    const { hits } = scanFind(t, state.people);
    if (!hits.length) {
      if (none) setPickMsg({ tone: 'bad', text: 'Δεν βρέθηκε: ' + t });
      return;
    }
    const x = outSplit(hits, info);
    const add = x.go.filter((p) => !sel.has(p.id));
    const again = x.go.filter((p) => sel.has(p.id));
    const nm = (l: Person[]) => l.map(shortName).join(', ');
    setSel((s) => new Set([...s, ...x.go.map((p) => p.id)]));
    setPickMsg({
      tone: add.length ? 'ok' : 'warn',
      text: [
        add.length > 0 && '✓ ' + add.map((p) => rkShort(p) + ' · ' + p.weapon).join(', '),
        again.length > 0 && nm(again) + ': ήδη επιλεγμένος',
        x.already.length > 0 && nm(x.already) + ': ήδη εκτός',
        x.noW.length > 0 && nm(x.noW) + ': χωρίς αριθμό όπλου',
      ]
        .filter(Boolean)
        .join(' · '),
    });
    setQ('');
  };
  const scanRef = useRef<HTMLInputElement>(null);
  // Ctrl+K «Έξοδος όπλων…» brings you here with the cursor in the search box.
  useEffect(() => {
    if (nav.params.wfocus === 'scan' && tab === 'weapons') {
      scanRef.current?.focus();
      nav.set({ wfocus: null });
    }
  }, [nav.params.wfocus, tab]);
  const redo = useMemo(() => redoGroups(state.weaponLog), [state.weaponLog]);
  const duties = useMemo(() => dutyPicks(state, date), [state.guards, state.dutyLog, state.settings, date]);
  return { tick, dutyOut, byIds, doScan, scanRef, redo, duties };
}

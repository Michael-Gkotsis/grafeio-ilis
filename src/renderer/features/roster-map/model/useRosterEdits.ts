// The choices of the user in the screen «Αντιστοίχιση…» of the roster of another unit.
//
// Purpose: `useRosterEdits` holds the draft profile (`ros`), the things to create (a new Λόχος / Ίλα or status) and the
//   «dirty» flag, and returns one function per kind of choice. Every choice clears the trial.
// Does NOT: build the model, run the trial or save (useRosterMap does).
// Owner layer: renderer/features/roster-map. Imports core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts); split from the dialog for the size limit of rule 6.
// Covering test: test/roster-unit.test.ts.
import { useState } from 'react';
import { emptyRos, type ColView, type WordView } from '../../../../core/excel-in/rosterUnit';
import type { TplCreate } from '../../../../core/excel-in/tplMap';
import type { RosterProfile, RosterRole } from '../../../../core/model/tplStore';

/** The draft profile and the functions that change it. `onEdit` runs after each change (the dialog clears the trial). */
export function useRosterEdits(saved: RosterProfile | undefined, sheet: string, onEdit: () => void) {
  const [ros, setRos] = useState<RosterProfile>(() => saved ?? emptyRos(sheet));
  const [creates, setCreates] = useState<Record<string, TplCreate>>({});
  const [dirty, setDirty] = useState(false);
  const edit = (f: (r: RosterProfile) => RosterProfile) => {
    setDirty(true);
    onEdit();
    setRos(f);
  };
  const setRole = (name: string, role: string) =>
    edit((r) => {
      if (role === 'master') return { ...r, sheet: name };
      return {
        ...r,
        roles: { ...r.roles, [name]: role as RosterRole },
        ...(r.sheet === name ? { sheet: '' } : {}),
        refill: role === 'abs' || role === 'pres' ? r.refill : r.refill.filter((x) => x !== name),
      };
    });
  const setRefill = (name: string, on: boolean) =>
    edit((r) => ({ ...r, refill: on ? [...new Set([...r.refill, name])] : r.refill.filter((x) => x !== name) }));
  const setPick = (c: ColView, role: string) =>
    edit((r) => {
      const cols = { ...r.cols };
      for (const k of Object.keys(cols)) if (cols[k] === c.text || k === role) delete cols[k];
      const ignore = r.ignore.filter((x) => x !== c.text);
      if (role) cols[role] = c.text;
      else ignore.push(c.text);
      return { ...r, cols, ignore };
    });
  const setOrder = (order: 'last-first' | 'first-last') => edit((r) => ({ ...r, order }));
  const setStatus = (w: WordView, v: string) => edit((r) => ({ ...r, status: { ...r.status, [w.key]: v } }));
  const setSub = (w: WordView, v: string) => edit((r) => ({ ...r, subs: { ...r.subs, [w.key]: v } }));
  const createStatus = (w: WordView, name: string) => {
    setCreates((c) => ({ ...c, ['s:' + w.key]: { k: 'leaveKind', name, col: '' } }));
    setStatus(w, 'own:' + name);
  };
  const createSub = (w: WordView, name: string) => {
    setCreates((c) => ({ ...c, ['b:' + w.key]: { k: 'subUnit', name } }));
    setSub(w, name);
  };
  const setAsk = (key: string, v: string) =>
    edit((r) => {
      const ranks = { ...r.ranks };
      if (v) ranks[key] = v as 'cadre' | 'soldier';
      else delete ranks[key];
      return { ...r, ranks };
    });
  return {
    ros,
    creates,
    dirty,
    setDirty,
    setRole,
    setRefill,
    setPick,
    setOrder,
    setStatus,
    setSub,
    createStatus,
    createSub,
    setAsk,
  };
}

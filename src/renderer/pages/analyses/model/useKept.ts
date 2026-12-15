// The kept analyses of the screen: the list, and «Αποθήκευση», «Μετονομασία», «Διαγραφή…», «Αντιγραφή».
//
// Purpose: `useKept(model)` reads `state.analyses`, tells when the question in the sentence differs from the kept one,
//   and runs the four commands (`saveAnalysis`, `renameAnalysis`, `deleteAnalysis`, `copyAnalysis`), each one ONE undo.
//   It also holds which dialog is open (a name, or the question before a delete).
// Does NOT: draw the dialogs (ui/NameDialog.tsx) or run the question (useAnalysis.ts).
// Owner layer: renderer/pages/analyses. Why: in a read-only scope (another office, «Όλη η Μονάδα») the list is shown and
//   opened, but the screen never offers a command (the guard of the preload blocks them as well).
// Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { NAME_MAX } from '../../../../core/analytics/saved';
import type { SavedAnalysis } from '../../../../core/analytics/types';
import { useReadOnly, useStore } from '../../../shared/model';
import type { AnalysisModel } from './useAnalysis';
import { titleOf } from './view';

/** The dialog that is open. */
export type KeptAsk = 'save' | 'rename' | 'copy' | 'delete' | null;

/** What `useKept()` gives. */
export interface KeptModel {
  kept: SavedAnalysis[];
  /** The kept analysis in the sentence, or null for a new one. */
  current: SavedAnalysis | null;
  /** The question or the chart is not the kept one. */
  changed: boolean;
  readOnly: boolean;
  ask: KeptAsk;
  setAsk: (a: KeptAsk) => void;
  /** The name the dialog starts with. */
  nameStart: string;
  /** «Αποθήκευση»: a new analysis asks the name first; a kept one is written at once. */
  save: () => Promise<void>;
  /** Runs the dialog that is open with `name`. */
  confirm: (name: string) => Promise<void>;
  remove: () => Promise<void>;
}

const newId = (): string => 'an' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The kept list and its actions for the question of `m`. */
export function useKept(m: AnalysisModel): KeptModel {
  const { state, run, today } = useStore();
  const readOnly = useReadOnly();
  const [ask, setAsk] = useState<KeptAsk>(null);
  const kept = state.analyses ?? [];
  const current = kept.find((a) => a.id === m.openId) ?? null;
  const changed = !current || !same(current.query, m.q) || current.chart !== m.chart;
  const nameStart =
    ask === 'rename' && current
      ? current.name
      : ask === 'copy' && current
        ? current.name + ' (αντίγραφο)'
        : titleOf(m.q).slice(0, NAME_MAX);
  const write = async (name: string) => {
    const a: SavedAnalysis = {
      ...(current ?? { share: 'mine' as const }),
      id: current?.id ?? newId(),
      name,
      query: m.q,
      chart: m.chart,
      made: current?.made ?? today,
    };
    const next = await run({ t: 'saveAnalysis', a });
    if (next) m.setOpenId(a.id);
  };
  const save = async () => {
    if (readOnly) return;
    if (current) await write(current.name);
    else setAsk('save');
  };
  const confirm = async (name: string) => {
    const was = ask;
    setAsk(null);
    if (readOnly || !was) return;
    if (was === 'save') return write(name);
    if (!current) return;
    if (was === 'rename') {
      await run({ t: 'renameAnalysis', id: current.id, name });
      return;
    }
    const before = new Set(kept.map((a) => a.id));
    const next = await run({ t: 'copyAnalysis', from: current, name });
    const added = next?.analyses?.find((a) => !before.has(a.id));
    if (added) m.open(added);
  };
  const remove = async () => {
    setAsk(null);
    if (readOnly || !current) return;
    const next = await run({ t: 'deleteAnalysis', id: current.id });
    if (next) m.fresh();
  };
  return { kept, current, changed, readOnly, ask, setAsk, nameStart, save, confirm, remove };
}

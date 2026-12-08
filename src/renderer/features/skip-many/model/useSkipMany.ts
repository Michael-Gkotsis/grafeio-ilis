// The state of the window «Χωρίς υπηρεσία ως…» and its save (PR 2.4).
// Purpose: `useSkipMany`: the kind, the date, the reason and `save` (ONE command `skipMany` = one undo).
// Does NOT: draw anything (ui/SkipManyDialog.tsx) or decide the texts (model/skipManyView.ts).
// Owner layer: renderer/features/skip-many. Why: keeps the dialog short.
// Covering test: test/pr24-no-duty-until.test.ts.
import { useState } from 'react';
import type { ISODate } from '../../../../shared/dates';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { skipManyMiss, skipManyNote, skipManyToast, type SkipKind } from './skipManyView';

/**
 * @param pids the soldiers (the ones ticked, or the ones in the room now)
 * @param start the choice the window opens with
 * @param onDone runs after a saved exception
 */
export function useSkipMany(pids: number[], start: SkipKind, onClose: () => void, onDone?: () => void) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const [kind, setKind] = useState<SkipKind>(start);
  const [to, setTo] = useState<ISODate | ''>('');
  const [why, setWhy] = useState('');
  const miss = skipManyMiss(to, today, pids.length);
  const save = async () => {
    const cmd = {
      t: 'skipMany',
      pids,
      to: to as ISODate,
      armed: kind === 'armed',
      ...(why.trim() ? { why } : {}),
    } as const;
    if (!(await run(cmd, false))) return;
    toast({ text: skipManyToast(kind, to as ISODate, pids.length), actions: [undoMark()] });
    onDone?.();
    onClose();
  };
  return {
    kind,
    setKind,
    to,
    setTo,
    why,
    setWhy,
    today,
    miss,
    note: skipManyNote(kind, to, !!state.rules.newAvg),
    save,
  };
}

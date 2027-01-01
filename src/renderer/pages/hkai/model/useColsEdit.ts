// The state of the panel of one column of «Στήσιμο › Στήλες»: the draft and the actions.
// Purpose: `useColsEdit` keeps the draft of the open column (the panel starts from the saved settings and follows them after an
//   undo), registers it as unsaved work, and runs the commands of `colsDraft.ts`: save, move, new column, drop. Each is ONE command.
// Does NOT: build a command (colsDraft.ts) or draw (ui/setup/ColsPanel.tsx).
// Owner layer: renderer/pages/hkai. Why: PC.6b (Michael 15/12, mockup C13): «Αποθήκευση» = one command, one undo.
// Covering test: test/pc6b-cols-screen.test.ts.
import { useEffect, useState } from 'react';
import type { Command } from '../../../../shared/commands';
import { HK } from '../../../../shared/unit';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import {
  type ColDraft,
  canMove,
  draftDirty,
  draftOf,
  draftWhy,
  dropCmd,
  moveCmd,
  newCmd,
  newWhy,
  saveCmd,
} from './colsDraft';
import type { PicCol } from './colsView';

/** What the panel can do. */
export interface ColsEdit {
  draft: ColDraft;
  patch: (p: Partial<ColDraft>) => void;
  dirty: boolean;
  /** Why «Αποθήκευση» is closed, or ''. */
  why: string;
  save: () => Promise<boolean>;
  move: (dir: -1 | 1) => Promise<boolean>;
  canMove: (dir: -1 | 1) => boolean;
  add: () => Promise<boolean>;
  addWhy: string | null;
  drop: () => Promise<boolean>;
}

/** The hook; `onOpen(key)` selects the column that was just made, `onGone` closes the panel after a drop. */
export function useColsEdit(col: PicCol, onOpen: (key: string) => void, onGone: () => void): ColsEdit {
  const { state, run } = useStore();
  const toast = useToast();
  const st = state.settings;
  const saved = draftOf(st, col.key);
  const sig = JSON.stringify(saved);
  const [draft, setDraft] = useState(saved);
  // why: the draft follows the saved settings when they change elsewhere (undo, import)
  useEffect(() => setDraft(saved), [sig]);
  const dirty = draftDirty(draft, saved);
  const exec = async (cmd: Command | null, text: string): Promise<boolean> => {
    if (!cmd) return false;
    const ok = await run(cmd, false);
    if (ok) toast({ text });
    return !!ok;
  };
  const why = draftWhy(state, draft);
  const save = async (): Promise<boolean> => {
    // also «Αποθήκευση» of the question about unsaved work: a value with no answer is never stored
    if (why) {
      toast({ text: why });
      return false;
    }
    return exec(saveCmd(st, col.key, draft), 'Η στήλη της ' + HK() + ' αποθηκεύτηκε.');
  };
  usePending(dirty, { label: 'Στήλη της ' + HK(), save, discard: () => setDraft(saved) });
  return {
    draft,
    patch: (p) => setDraft({ ...draft, ...p }),
    dirty,
    why,
    save,
    canMove: (dir) => canMove(st, col.key, dir),
    move: (dir) => exec(moveCmd(st, col.key, dir), 'Η στήλη μετακινήθηκε.'),
    addWhy: newWhy(st, col),
    add: async () => {
      const n = newCmd(st, col);
      const ok = await exec(n?.cmd ?? null, 'Η νέα στήλη μπήκε στην ' + HK() + '.');
      if (ok && n) onOpen(n.key);
      return ok;
    },
    drop: async () => {
      const ok = await exec(dropCmd(st, col.key), 'Η στήλη βγήκε από την ' + HK() + '.');
      if (ok) onGone();
      return ok;
    },
  };
}

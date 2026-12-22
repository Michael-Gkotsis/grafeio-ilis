// State of the window «Νέοι βαθμοί 2027»: the start day, the choices of each line, save and «Δεν το χρειάζομαι».
//
// Purpose: `useNewRanks`. The list of people is taken once, when the window opens, so a line does not leave under the
//   user's hands.
// Does NOT: draw (ui/) or hold the rules (model/view.ts).
// Owner layer: renderer/features/new-ranks. Covering test: test/ranks-next-screen.test.ts.
import { useState } from 'react';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { rankCommand, rankList, rankRows, RANKS_FROM, saveWhy, type RankDraft } from './view';

/** What the window draws and calls. */
export function useNewRanks(onClose: () => void) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const [people] = useState(() => rankList(state));
  const [drafts, setDrafts] = useState<Record<string, RankDraft>>({});
  const [from, setFrom] = useState(RANKS_FROM);
  const rows = rankRows(state, people, drafts);
  const why = saveWhy(from, rows);
  const change = (key: string, patch: RankDraft) => setDrafts((d) => ({ ...d, [key]: { ...d[key], ...patch } }));
  const done = (text: string) => {
    toast({ text, actions: [undoMark()] });
    onClose();
  };
  const save = async () => {
    if (await run(rankCommand(rows, from), false)) done('Οι νέοι βαθμοί αποθηκεύτηκαν');
  };
  const switchOff = async () => {
    if (await run({ t: 'setNewRanks', from: '', rows: [], off: true }, false)) done('Η εφαρμογή δεν θα ρωτά πια');
  };
  return { state, today, rows, from, setFrom, change, why, save, switchOff, dirty: Object.keys(drafts).length > 0 };
}

// The state of the drawing mode: the draft, what is selected, and saving it.
//
// Purpose: `useDraw` holds the draft of one room and asks before it is lost.
// Does NOT: draw (ui/DrawView.tsx).
// Owner layer: renderer/pages/rooms. Why: one «Αποθήκευση» = one `saveRoomPlan`, so one undo.
// Covering test: test/rooms-screen.test.ts.
import { useMemo, useState } from 'react';
import type { RoomPlan } from '../../../../core/model/roomPlan';
import { noProblem, renumber } from '../../../../core/rooms/numbers';
import { planOfRoom } from '../../../../core/rooms/plans';
import type { AppState } from '../../../../core/model/state';
import { useNav, useStore } from '../../../shared/model';
import { requestLeave, usePending } from '../../../shared/lib/pending';
import { useToast } from '../../../shared/ui';
import { usePlanDraft } from '../../../shared/ui/plan';
import { whoName } from '../../../../core/rooms/places';
import { clashIds, lostBeds, makeItem, newRoomPlan, withNumbers } from './draw';
import { lostText, nameProblem, type RoomRow } from './view';

const newId = (): string => crypto.randomUUID();
const make = makeItem(newId);

const LEAVE = {
  title: 'Δεν αποθηκεύτηκε η κάτοψη',
  text: 'Οι αλλαγές στο σχέδιο δεν έχουν αποθηκευτεί.',
  save: 'Αποθήκευση',
  discard: 'Χωρίς αποθήκευση',
  stay: 'Μένω εδώ',
};

const storedPlan = (s: AppState, row: RoomRow): RoomPlan | undefined =>
  row.kind === 's' ? planOfRoom(s, row.room!) : s.roomPlans?.find((p) => p.id === row.key);

/** The drawing mode of one θάλαμος. */
export function useDraw(row: RoomRow) {
  const { state, run } = useStore();
  const nav = useNav();
  const toast = useToast();
  // a θάλαμος of στελέχη is stored from the start, so only a soldiers' one can be new
  const [start] = useState(() => storedPlan(state, row) ?? newRoomPlan(row.room!, newId));
  const draft = usePlanDraft(start);
  const stored = storedPlan(state, row);
  const plan = draft.plan as RoomPlan;
  const [selected, setSelected] = useState<string | null>(null);
  const problem = (plan.kind === 'c' && nameProblem(state, plan.name, plan.id)) || noProblem(plan);
  const save = async (): Promise<boolean> => {
    if (problem) {
      toast({ tone: 'bad', text: problem });
      return false;
    }
    const named = plan.kind === 'c' ? { ...plan, name: plan.name.trim() } : plan;
    if (!(await run({ t: 'saveRoomPlan', plan: named }))) return false;
    draft.reset(plan);
    return true;
  };
  // «N άτομα μένουν χωρίς κρεβάτι: …», '' when nobody does
  const lost = useMemo(
    () => (draft.dirty ? lostText(lostBeds(state, plan).map((w) => whoName(state, w))) : ''),
    [state, plan, draft.dirty],
  );
  const words = lost ? { ...LEAVE, text: `${LEAVE.text} ${lost}` } : LEAVE;
  usePending(draft.dirty, { label: 'Κάτοψη', words, save, discard: () => draft.reset(), bar: false });
  const close = () => nav.set({ rmDraw: undefined, ...(!storedPlan(state, row) && { rmId: undefined }) });
  return {
    plan,
    stored,
    dirty: draft.dirty,
    canUndo: draft.canUndo,
    undo: draft.undo,
    selected,
    setSelected,
    make,
    newId,
    problem,
    lost,
    bad: clashIds(plan.items),
    /** Nothing to save: a stored drawing with no change. */
    idle: !draft.dirty && !!stored,
    change: (next: RoomPlan | string) => {
      if (typeof next === 'string') toast({ tone: 'warn', text: next });
      else draft.set(withNumbers(next));
    },
    rename: (name: string) => draft.set({ ...plan, name }),
    renumber: () => draft.set({ ...plan, items: renumber(plan.items) }),
    save,
    saveAndClose: async () => {
      if (await save()) nav.set({ rmDraw: undefined });
    },
    cancel: () => requestLeave(close),
  };
}

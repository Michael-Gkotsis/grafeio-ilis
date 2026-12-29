// The state of the guide «Νέα προβολή»: the draft table, the step, the own calculation, the chart and the save.
//
// Purpose: `useGuide(views, hasOffices)`.
// Does NOT: draw (ui/Guide.tsx) or keep anything after the page: nothing is stored until «Αποθήκευση».
// Owner layer: renderer/pages/tableview.
// Why: the guide asks and draws the draft with the hooks of the page, so there is no second engine.
// Covering test: test/tableview-guide.test.ts.
import { useState } from 'react';
import { isSub, subOf } from '../../../../core/org';
import type { PeriodSpec, RowSpec, TableDef } from '../../../../core/tableview';
import { viewNameProblem, type ViewShare } from '../../../../core/tableview/savedView';
import type { ViewLook } from '../../../../core/tableview/chartLook';
import { usePending, requestLeave } from '../../../shared/lib/pending';
import { useNav, useScope, useStore } from '../../../shared/model';
import { freeViewName, type GuideDraft, guideName, pickRow, START_DRAFT } from './guideDraft';
import type { Hand } from './hand';
import type { Live } from './ownLive';
import { useOfficeWords } from './officeWords';
import { periodText } from './period';
import { fitSteps } from './timeSplit';
import { useChart } from './useChart';
import type { Change } from './useSetup';
import { useTable } from './useTable';
import { type OwnHost, type Panel, useOpenLines } from './useTableview';
import { useListActions } from './useViewActions';
import type { Views } from './useViews';
import { askScopeOf } from './views';

/** The step that asks for the name. */
export const LAST_STEP = 3;

/** The draft of the table and the ways the parts change it. */
function useDraft(allShown: boolean, hasOffices: boolean) {
  const { state, today } = useStore();
  const [kept, setKept] = useState<GuideDraft>(START_DRAFT);
  const def = fitSteps(state, kept.def, today);
  /** A table of offices is over every office below, as the view it makes. */
  const everyFor = (row: RowSpec) => allShown || (hasOffices && row.by === 'office');
  return {
    ...kept,
    def,
    everyFor,
    change: (fn: Change, hand = false) =>
      setKept((was) => ({ ...was, def: fn(was.def), touched: was.touched || hand })),
    setRow: (row: RowSpec) => setKept((was) => pickRow(state, was, row, everyFor(row))),
    setPeriod: (spec: PeriodSpec) => setKept((was) => ({ ...was, timed: true, def: { ...was.def, period: spec } })),
  };
}

/** Whose numbers the draft asks. */
function useGuideScope(hasOffices: boolean) {
  const { office, all, root } = useScope();
  const base = office ? office.id : all ? (root ? subOf(root) : 'ALL') : 'own';
  return { base, scopeFor: (every: boolean) => (hasOffices ? askScopeOf({ every }, base) : base) };
}

/** The own calculation window, in place of the four questions. */
function useOwnWindow(p: { def: TableDef; allOffices: boolean; scope: string; change: OwnHost['setup']['change'] }) {
  const [own, setOwn] = useState<{ id?: string; from?: string } | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const host: OwnHost = {
    def: p.def,
    allOffices: p.allOffices,
    scope: p.scope,
    setLive,
    setup: { change: p.change },
    open: (next: Panel) => setOwn(next.k === 'own' ? { id: next.id, from: next.from } : null),
  };
  return { own, live: own ? live : null, host, openOwn: (id?: string) => setOwn({ id }) };
}

/** What the save needs from the guide. */
interface SaveInput {
  views: Views;
  hasOffices: boolean;
  allShown: boolean;
  picked: boolean;
  def: TableDef;
  allOffices: boolean;
  every: boolean;
  /** Shows the step with the name. */
  toName: () => void;
}

/** The name, who sees the view, «Αποθήκευση» and the question before the draft is lost. */
function useGuideSave(p: SaveInput) {
  const { state } = useStore();
  const nav = useNav();
  const office = useOfficeWords();
  const [typed, setTyped] = useState<string | null>(null);
  const [share, setShare] = useState<ViewShare>('mine');
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);
  const { views, def } = p;
  const name = typed ?? freeViewName(guideName(state, def, p.allOffices, office), views.mine, views.desk);
  const problem = viewNameProblem(name, views.mine, views.desk);
  const close = () => nav.set({ tvnew: undefined });
  const actions = useListActions({
    views,
    hasOffices: p.hasOffices,
    allShown: p.allShown,
    show: (id) => nav.set({ tvnew: undefined, tvw: id, tvp: undefined }),
  });
  /** `look` = how the view opens: with the chart, what it shows now. */
  const save = async (look?: ViewLook): Promise<boolean> => {
    if (!p.picked) return false;
    if (problem) {
      p.toName();
      setTried(true);
      return false;
    }
    setSaved(true);
    const done = await actions.create(name.trim(), def, p.every, { share, look });
    if (!done) setSaved(false);
    return done;
  };
  usePending(p.picked && !saved, {
    label: 'νέα προβολή',
    words: {
      title: 'Η προβολή δεν αποθηκεύτηκε',
      text: 'Αν συνεχίσεις χωρίς αποθήκευση, η νέα προβολή χάνεται.',
      save: 'Αποθήκευση και συνέχεια',
      discard: 'Χωρίς αποθήκευση',
      stay: 'Μένω εδώ',
    },
    bar: false,
    save: () => save(),
    discard: () => undefined,
  });
  return {
    name,
    setName: setTyped,
    nameError: tried ? problem : '',
    share,
    setShare,
    choices: views.choices,
    save,
    cancel: () => (p.picked ? requestLeave(close) : close()),
  };
}

/** The guide. */
export function useGuide(views: Views, hasOffices: boolean) {
  const { base, scopeFor } = useGuideScope(hasOffices);
  const draft = useDraft(base === 'ALL', hasOffices);
  const { def, picked } = draft;
  const every = draft.everyFor(def.row);
  const scope = scopeFor(every);
  const allOffices = scope === 'ALL' || isSub(scope);
  const owns = useOwnWindow({ def, allOffices, scope, change: (fn: Change) => draft.change(fn, true) });
  const [step, setStep] = useState(0);
  const chart = useChart('guide');
  const lines = useOpenLines('guide');
  const key = 'guide|' + periodText(def.period);
  const t = useTable(owns.live?.def ?? def, key, scope, !picked, owns.live?.extra);
  const toName = () => setStep(LAST_STEP);
  const saving = useGuideSave({
    views,
    hasOffices,
    allShown: base === 'ALL',
    picked,
    def,
    allOffices,
    every,
    toName,
  });
  const hand: Hand = {
    def,
    allOffices,
    shown: t.shown,
    views: views.list,
    change: draft.change,
    setRow: draft.setRow,
    setPeriod: draft.setPeriod,
    unset: !picked,
    offices: hasOffices,
    guide: true,
  };
  return {
    hand,
    t,
    chart,
    lines,
    picked,
    def,
    step,
    /** A step is open when the first has its answer. */
    go: (to: number) => (picked || to === 0) && setStep(to),
    ...owns,
    ...saving,
  };
}

/** What `useGuide` returns. */
export type GuideModel = ReturnType<typeof useGuide>;

// The body of the dialog «Αντιστοίχιση…» of the lists of another unit: the summary, the tabs and the step.
//
// Purpose: `ListMapBody` shows the steps Θέσεις · Στήλες · Θαλαμιζόμενοι · Δοκιμή of the model; every block of the file shows what
//   the app thinks: Σίγουρο (green) · Πρόταση (one click «Σωστό») · Δεν το ξέρω (pick from a list, «Δημιουργία» of a new
//   service, or «Αγνόησε»).
// Does NOT: hold state or save (ListMapDialog and useListMap do). What stays unknown is never written into the file.
// Owner layer: renderer/features/list-map. Imports shared/ui and core only.
// Why: ported from main (#371, src/renderer/screens/listMap.ts); the body renders without a dialog, for tests.
// Covering test: test/unit-lists.test.ts.
import type { ListModel, ListTryRes, SvcBlockView } from '../../../../core/excel-in/listMap';
import type { ListAdd } from '../../../../core/model/tplStore';
import { Alert, Badge, Tabs } from '../../../shared/ui';
import { nowOf, type Edits, type Step } from '../model/listNow';
import { ColsStep } from './ColsStep';
import { ListTrialStep } from './ListTrialStep';
import { PostsStep } from './PostsStep';
import { RoomsStep } from './RoomsStep';

/** Props of `ListMapBody`. */
export interface BodyProps {
  model: ListModel;
  step: Step;
  e: Edits;
  trial: ListTryRes | null;
  onStep(s: Step): void;
  setPost(b: SvcBlockView, v: string): void;
  setCreate(b: SvcBlockView, name: string): void;
  setShow(b: SvcBlockView, v: '' | 'keep' | 'remove'): void;
  addSvc(a: ListAdd): void;
  dropAdd(value: string): void;
  skipSvc(value: string): void;
  setCol(k: string, v: number | null): void;
  setName(v: '' | 'short'): void;
  setFit(v: boolean): void;
  setRoom(sheet: string, v: { on: boolean; who: string }): void;
}

/** The tabs of the model: «Θέσεις» only for a service list, «Θαλαμιζόμενοι» only when a sheet has VLOOKUP keys. */
function tabsOf(model: ListModel, e: Edits) {
  const blocks = model.svc?.blocks ?? [];
  const look = blocks.filter((b) => ['suggest', 'unknown'].includes(nowOf(b, e).state)).length;
  return [
    ...(model.svc
      ? [{ value: 'posts', label: '1. Θέσεις (' + blocks.length + ')' + (look ? ' · ' + look + ' να δεις' : '') }]
      : []),
    { value: 'cols', label: (model.svc ? '2' : '1') + '. Στήλες' },
    ...(model.rooms.length ? [{ value: 'rooms', label: 'Θαλαμιζόμενοι (' + model.rooms.length + ')' }] : []),
    { value: 'try', label: 'Δοκιμή' },
  ];
}

/** The body. */
export function ListMapBody(p: BodyProps) {
  const { model, step } = p;
  if (!model.found)
    return (
      <Alert tone="bad">
        <span>
          {model.kind === 'services'
            ? 'Στο φύλλο δεν βρέθηκε λίστα υπηρεσιών (γραμμή με ΒΑΘΜΟΣ και ΟΝΟΜΑΤΕΠΩΝΥΜΟ και από κάτω οι θέσεις).'
            : 'Στο φύλλο δεν βρέθηκαν οι λίστες ΕΞΟΔΟΥΧΟΙ / ΑΔΕΙΟΥΧΟΙ.'}{' '}
          Διάλεξε άλλο φύλλο.
        </span>
      </Alert>
    );
  const st = (model.svc?.blocks ?? []).map((b) => nowOf(b, p.e).state);
  const n = (s: string) => st.filter((x) => x === s).length;
  return (
    <div className="tm">
      {model.svc && (
        <div className="tm__sum">
          <Badge tone="ok">{n('sure')} σίγουρες</Badge>
          <Badge tone="warn">{n('suggest')} προτάσεις</Badge>
          <Badge tone="bad">{n('unknown')} δεν τις ξέρω</Badge>
          {n('mine') > 0 && <Badge tone="info">{n('mine')} τις όρισες εσύ</Badge>}
        </div>
      )}
      <Tabs value={step} onChange={(v: string) => p.onStep(v as Step)} items={tabsOf(model, p.e)} />
      {step === 'posts' && model.svc && (
        <PostsStep
          model={model}
          e={p.e}
          setPost={p.setPost}
          setCreate={p.setCreate}
          setShow={p.setShow}
          addSvc={p.addSvc}
          dropAdd={p.dropAdd}
          skipSvc={p.skipSvc}
        />
      )}
      {step === 'cols' && <ColsStep model={model} e={p.e} setCol={p.setCol} setName={p.setName} setFit={p.setFit} />}
      {step === 'rooms' && <RoomsStep model={model} e={p.e} setRoom={p.setRoom} />}
      {step === 'try' && <ListTrialStep trial={p.trial} />}
    </div>
  );
}

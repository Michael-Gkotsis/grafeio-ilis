// The soldier's side card.
// Purpose: `PersonSheet` is the card that opens over every screen for a soldier: data, duties, history, notes and «Προσωπικά»,
//   with Up/Down/PageUp/PageDown through the list it was opened from.
// Does NOT: hold the state (model/usePersonSheet.ts) or derive the texts (model/view.ts); the «Σημειώσεις» and
//   «Προσωπικά» tabs and the dialogs come from features.
// Owner layer: renderer/widgets/person-sheet. Why: moved verbatim from screens/people.ts (Phase 5.3c); `app/Overlays.tsx` drops it in.
// Covering test: test/people.test.ts, test/sheet-nav.test.ts, test/dialog-cases.test.ts.
import { Writable } from '../../../shared/model';
import { fnShown } from '../../../shared/lib/functions';
import { dmy } from '../../../../shared/dates';
import { plainName, unitOf, type Person, type Settings } from '../../../../shared/domain';
import { isUnit } from '../../../../shared/mode';
import { rankTxt } from '../../../../shared/ranks';
import { noteTxt } from '../../../../shared/rules';
import { RkName, StatusBadge, rkOn, rkShort } from '../../../entities/person';
import { TodayAlert, notesTabLabel } from '../../../entities/note';
import { CardExportButton, cardName } from '../../../features/card-export';
import { StatusFixDialog } from '../../../features/fix-status';
import { LeaveEndDialog, LeaveTimesDialog } from '../../../features/leave-end';
import { NotesTab } from '../../../features/note-compose';
import { OwnBlock } from '../../../features/own-fields';
import { EditPersonDialog } from '../../../features/person-edit';
import { DeletePersonDialog } from '../../../features/person-delete';
import { LeaveDialog } from '../../../features/leave-strength';
import { outLine } from '../../../../core/people/leaveGroup';
import { PersonalTab } from '../../../features/personal-data';
import { MoveDialog, MovesHistory } from '../../../features/unit-moves';
import { Badge, Button, Sheet, SheetNav, Tabs } from '../../../shared/ui';
import { type PersonSheetModel, type PersonSheetProps, usePersonSheet } from '../model/usePersonSheet';
import { useCardSize } from '../model/useCardSize';
import { personSheetView } from '../model/view';
import { AdminTab } from './AdminTab';
import { CardReturns } from './CardReturns';
import { CardGrip } from './CardGrip';
import { OfficeMoveButton } from './OfficeMoveButton';
import { dutyTab } from './DutyTab';
import { histTab } from './HistTab';
import { infoTab } from './InfoTab';

/** The tabs of the card; `fn` = the function a tab needs («Ρυθμίσεις › Λειτουργίες»). */
const SHEET_TABS = [
  { value: 'info', label: 'Στοιχεία' },
  { value: 'admin', label: 'Διοικητικά' },
  { value: 'pers', label: 'Προσωπικά' },
  { value: 'duty', label: 'Υπηρεσίες', fn: 'guard' },
  { value: 'hist', label: 'Ιστορικό' },
  { value: 'notes', label: 'Σημειώσεις', fn: 'notes' },
];

/** The tabs that show, and the one drawn: a tab of a closed function opens «Στοιχεία». */
function sheetTabs(st: Settings, asked: string) {
  const items = SHEET_TABS.filter((t) => !t.fn || fnShown(st, t.fn));
  return { items, tab: items.some((t) => t.value === asked) ? asked : 'info' };
}

/** Unit mode: « · λόχος · ΕΣΣΟ … · ήρθε dd/mm/yyyy από …» after the platoon; else ''. */
const unitTxt = (st: Settings, p: Person) =>
  isUnit(st)
    ? (p.sub ? ' · ' + p.sub : '') +
      (p.essos ? ' · ΕΣΣΟ ' + p.essos : '') +
      (p.inOn ? ' · ήρθε ' + dmy(p.inOn) + (p.came ? ' από ' + p.came : '') : '')
    : '';

/** «Δήλωσε κατάσταση» needs at least one kind of status that may be declared. */
const DECLARE_FNS = ['records.med', 'records.pun', 'records.leave', 'records.kin', 'outs', 'strength'];

/** The buttons under the title: «Δήλωσε κατάσταση», «Άλλαξε», «Κίνηση…» (unit mode), «Διαγραφή…». All write: none in a read-only office. */
function actionRow(m: PersonSheetModel, pid: number) {
  const { state, nav, setEdit, setMv } = m;
  return (
    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
      {/* L3.5c: «Δήλωσε κατάσταση» and «Άλλαξε» only run a command: an order in the view of one office */}
      <Writable order>
        {DECLARE_FNS.some((f) => fnShown(state.settings, f)) && (
          <Button onClick={() => nav.declare({ pids: [pid] })}>Δήλωσε κατάσταση</Button>
        )}
      </Writable>
      {/* L3.7: calls `orgOrder` itself (not a `store.run`), so it is not a <Writable order> button */}
      {m.p && <OfficeMoveButton p={m.p} />}
      <Writable>
        <CardReturns pid={pid} />
      </Writable>
      <Writable order>
        <Button variant="outline" onClick={() => setEdit(true)}>
          Άλλαξε
        </Button>
      </Writable>
      <Writable>{m.p && <CardExportButton key={pid} who={{ k: 'p', id: pid }} name={cardName(m.p)} />}</Writable>
      <Writable>
        {isUnit(state.settings) && fnShown(state.settings, 'records.kin') && (
          <Button variant="outline" onClick={() => setMv(true)}>
            Κίνηση…
          </Button>
        )}
        {m.p?.active && (
          <Button
            variant="outline"
            onClick={() => m.setLeave(true)}
            data-tip="Φεύγει από τη δύναμη: ημερομηνία, ώρα, λόγος, νέα μονάδα"
          >
            Εκτός δύναμης…
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={() => m.setDelP(true)}
          data-tip="Φεύγει από την εφαρμογή (όχι «Εκτός δύναμης»)"
        >
          Διαγραφή…
        </Button>
      </Writable>
    </div>
  );
}

/** «Διαγραφή…» (features/person-delete): the card closes and a toast offers undo. */
function deleteDialog(m: PersonSheetModel, p: Person, pid: number, onClose: () => void) {
  return (
    <DeletePersonDialog
      who={{ pid }}
      last={p.last}
      onClose={() => m.setDelP(false)}
      onDone={() => {
        onClose();
        m.toast({ text: 'Διαγράφηκε: ' + rkShort(p), actions: [m.undoMark()] });
      }}
    />
  );
}

// list: η λίστα από την οποία άνοιξε η καρτέλα (Δυναμολόγιο με τα φίλτρα του, Οπλισμός, Εξοδούχοι…)· αλλιώς όλοι σε δύναμη αλφαβητικά
export function PersonSheet(props: PersonSheetProps) {
  const { pid, onClose } = props;
  const m = usePersonSheet(props);
  const card = useCardSize();
  const { state, today, nav, p, setTab, edit, setEdit, mv, setMv, fix, setFix, times, setTimes, end, setEnd } = m;
  const { nowM, at, total, move } = m;
  if (!p) return null;
  const view = personSheetView(state, p, pid, today, nowM);
  const { ng, rem, hist, dd, hn, lists, rules } = view;
  const { items, tab } = sheetTabs(state.settings, m.tab);
  // Η καρτέλα (Michael, 17/10): ό,τι έχει το Δυναμολόγιο για τον στρατιώτη, οι υπηρεσίες του (σύνολο, με τις αργίες/ΣΚ από κάτω),
  // το ημερολόγιο υπηρεσιών και το ιστορικό καταστάσεων. Το «Τι κάνει» είναι πλέον στις Υπηρεσίες, η ΕΣΣΟ πάνω δεξιά.
  return (
    <Sheet
      onClose={onClose}
      actions={<SheetNav at={at} n={total} move={move} />}
      title={
        <h2 style={{ fontSize: '18px' }}>
          <RkName p={p} fn={plainName} keep={true} />
        </h2>
      }
      subtitle={
        <>
          <div className="muted" style={{ fontSize: '13px' }}>
            του {p.father || '—'} · {rkOn() ? '' : rankTxt(p) + ' · '}
            {unitOf(p, state.settings)}
            {unitTxt(state.settings, p)}
            {p.active ? '' : ' · ΕΚΤΟΣ ΔΥΝΑΜΗΣ'}
          </div>
          <div style={{ marginTop: '6px' }}>
            {p.active ? (
              <StatusBadge statuses={state.statuses} pid={pid} date={today} lists={state.settings.lists} />
            ) : (
              <Badge tone="warn">{outLine(p)}</Badge>
            )}
          </div>
        </>
      }
    >
      <CardGrip size={card} />
      <TodayAlert rules={rules} rem={fnShown(state.settings, 'notes') ? rem : ''} onRem={() => setTab('notes')} />
      {hn.length > 0 && (
        <div className="healthnote">
          <b>Σημειώσεις υγείας:</b> {hn.map((x) => noteTxt(x, lists)).join(' · ')}
        </div>
      )}
      {actionRow(m, pid)}
      <Tabs
        value={tab}
        onChange={(t: string) => nav.guard(() => setTab(t))}
        items={items.map((t) => ({
          value: t.value,
          label:
            t.value === 'duty'
              ? t.label + ' (' + dd.total + ')'
              : t.value === 'hist'
                ? t.label + ' (' + hist.length + ')'
                : t.value === 'notes'
                  ? notesTabLabel(ng)
                  : t.label,
        }))}
      />
      {tab === 'info' && infoTab(m, view, onClose)}
      {tab === 'info' && isUnit(state.settings) && fnShown(state.settings, 'records.kin') && <MovesHistory p={p} />}
      {tab === 'admin' && <AdminTab p={p} settings={state.settings} />}
      {tab === 'duty' && dutyTab(m, view, pid)}
      {tab === 'hist' && histTab(m, view)}
      {tab === 'notes' && <NotesTab key={pid} who={{ pid }} />}
      {tab === 'pers' && <PersonalTab key={pid} who={{ pid }} rec={p} part="personal" />}
      {tab === 'pers' && <OwnBlock key={'own' + pid} who="p" tab="pers" personKey={'p:' + pid} title={rkShort(p)} />}
      {edit && <EditPersonDialog p={p} onClose={() => setEdit(false)} />}
      {mv && <MoveDialog p={p} onClose={() => setMv(false)} />}
      {m.delP && deleteDialog(m, p, pid, onClose)}
      {m.leave && <LeaveDialog pids={[pid]} onClose={() => m.setLeave(false)} />}
      {times && <LeaveTimesDialog st={times} onClose={() => setTimes(null)} />}
      {end && <LeaveEndDialog st={end} onClose={() => setEnd(null)} />}
      {fix && <StatusFixDialog st={fix} onClose={() => setFix(null)} />}
    </Sheet>
  );
}

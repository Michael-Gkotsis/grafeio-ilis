// The cadre member's side card.
// Purpose: `CadreSheet` is the card that opens over every screen for a cadre member: statuses, data (+ delete), notes and
//   «Προσωπικά», with Up/Down/PageUp/PageDown through the list it was opened from.
// Does NOT: hold the state (model/useCadreSheet.ts) or derive the texts (model/view.ts); the «Σημειώσεις» and «Προσωπικά»
//   tabs and the edit dialogs come from features.
// Owner layer: renderer/widgets/cadre-sheet. Why: moved verbatim from screens/cadre.ts (Phase 5.3c); `app/Overlays.tsx` drops it in.
// Covering test: test/cadre.test.ts, test/sheet-nav.test.ts, test/dialog-cases.test.ts.
import { Writable } from '../../../shared/model';
import { fnShown } from '../../../shared/lib/functions';
import { useState } from 'react';
import type { Cadre, Settings } from '../../../../shared/domain';
import { HK, hkRowLabel } from '../../../../shared/unit';
import { rankTxt } from '../../../../shared/ranks';
import { CardExportButton, cardName } from '../../../features/card-export';
import { OwnBlock } from '../../../features/own-fields';
import { CadreDialog, DutyPersonDialog, StatusDialog } from '../../../features/cadre-edit';
import { NotesTab } from '../../../features/note-compose';
import { PersonalTab } from '../../../features/personal-data';
import { DeletePersonDialog } from '../../../features/person-delete';
import { CadreLeaveDialog } from '../../../features/leave-strength';
import { TodayAlert, notesTabLabel } from '../../../entities/note';
import { Button, Sheet, SheetNav, Tabs } from '../../../shared/ui';
import { memberDeleted } from '../model/actions';
import { type CadreSheetModel, type CadreSheetProps, useCadreSheet } from '../model/useCadreSheet';
import { cadreSheetView } from '../model/view';
import { absTab } from './AbsTab';
import { infoTab } from './InfoTab';
import { LeaveTab } from './LeaveTab';

const CADRE_TABS = [
  { value: 'abs', label: 'Καταστάσεις' },
  { value: 'leave', label: 'Άδειες και απαλλαγές' },
  { value: 'info', label: 'Στοιχεία' },
  { value: 'notes', label: 'Σημειώσεις' },
  { value: 'pers', label: 'Προσωπικά' },
];

/** The tabs of the open functions, and the one drawn: a closed tab opens «Στοιχεία». */
function cadreTabs(st: Settings, asked: string) {
  const shows: Record<string, boolean> = {
    leave: fnShown(st, 'records.leave') || fnShown(st, 'cadre.plan'),
    notes: fnShown(st, 'notes'),
  };
  const items = CADRE_TABS.filter((t) => shows[t.value] ?? true);
  return { items, tab: items.some((t) => t.value === asked) ? asked : 'info' };
}

/** «Δήλωσε κατάσταση» needs at least one status page. */
const canDeclare = (st: Settings) =>
  ['records.med', 'records.pun', 'records.leave', 'records.kin'].some((f) => fnShown(st, f));

/** The «Διαγραφή…» dialog (features/person-delete): the card closes and a toast offers undo. */
function deleteDialog(m: CadreSheetModel, c: Cadre, onClose: () => void) {
  return (
    <DeletePersonDialog
      who={{ cid: c.id }}
      last={c.last}
      onClose={() => m.setDel(false)}
      onDone={() => memberDeleted(m, c, onClose)}
    />
  );
}

/** The buttons under the title. All write: none in a read-only office (1.7); L3.5c: «Δήλωσε κατάσταση» and «Άλλαξε» are an order in one office. */
function actionRow(st: Settings, c: Cadre, cid: string, onStatus: () => void, onEdit: () => void, onLeave: () => void) {
  return (
    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
      <Writable order>
        {c.active && canDeclare(st) && <Button onClick={onStatus}>Δήλωσε κατάσταση</Button>}
        <Button variant="outline" onClick={onEdit}>
          Άλλαξε
        </Button>
      </Writable>
      <Writable>
        <CardExportButton key={cid} who={{ k: 'c', id: cid }} name={cardName(c)} />
        {c.active && (
          <Button variant="outline" onClick={onLeave} data-tip="Φεύγει από τη δύναμη: ημερομηνία, λόγος, νέα μονάδα">
            Εκτός δύναμης…
          </Button>
        )}
      </Writable>
    </div>
  );
}

/** «Προσωπικά»: the personal data, then the own fields of that tab. */
function persTab(c: Cadre) {
  const name = [c.last, c.first].filter(Boolean).join(' ');
  return (
    <>
      <PersonalTab key={c.id} who={{ cid: c.id }} rec={c} />
      <OwnBlock key={'own' + c.id} who="c" tab="pers" personKey={'c:' + c.id} title={name} />
    </>
  );
}

/** The line under the name: origin, specialty, role, ΗΚΑΙ row and, out of the strength, since when and why. */
function subtitleText(st: Settings, c: Cadre) {
  const why = c.outWhy ? ' · ' + c.outWhy + (c.outTo ? ': ' + c.outTo : '') : '';
  return [
    c.origin && 'Προέλευση ' + c.origin,
    c.spec,
    c.role,
    fnShown(st, 'hkai') && HK() + ': ' + hkRowLabel(c.hk),
    !c.active && 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ' + (c.outOn ? ' από ' + c.outOn.split('-').reverse().join('/') + why : ''),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function CadreSheet(props: CadreSheetProps) {
  const { cid, onClose } = props;
  const m = useCadreSheet(props);
  const [leave, setLeave] = useState(false);
  const { c, setTab, edit, setEdit, stFor, setStFor, del, nav, state, today, at, total, move } = m;
  if (!c) return null;
  const view = cadreSheetView(state, c, today, m.lvYear);
  const { ng, rem, wtxt } = view;
  const { items, tab } = cadreTabs(state.settings, m.tab);
  return (
    <Sheet
      onClose={onClose}
      wide={true}
      actions={<SheetNav at={at} n={total} move={move} />}
      title={
        <h2 style={{ fontSize: '18px' }}>
          {rankTxt(c)} {c.last} {c.first}
        </h2>
      }
      subtitle={
        <div className="muted" style={{ fontSize: '13px' }}>
          {subtitleText(state.settings, c)}
        </div>
      }
    >
      <TodayAlert rules={[]} rem={fnShown(state.settings, 'notes') ? rem : ''} onRem={() => setTab('notes')} />
      {actionRow(
        state.settings,
        c,
        cid,
        () => setStFor({}),
        () => setEdit(true),
        () => setLeave(true),
      )}
      <Tabs
        value={tab}
        onChange={(t: string) => nav.guard(() => setTab(t))}
        items={items.map((t) => (t.value === 'notes' ? { ...t, label: notesTabLabel(ng) } : t))}
      />
      {tab === 'abs' && absTab(m, c, view)}
      {tab === 'leave' && (
        <LeaveTab
          key={cid}
          c={c}
          year={m.lvYear}
          setYear={m.setLvYear}
          years={view.leaveYears}
          onApal={() => setStFor({ apal: true })}
        />
      )}
      {tab === 'info' &&
        infoTab(
          c,
          wtxt,
          () => m.setDel(true),
          view.dutyOfText,
          () => m.setDutyDlg(true),
          view.lim,
          today,
          state.settings,
          onClose,
        )}
      {tab === 'notes' && <NotesTab key={cid} who={{ cid }} />}
      {tab === 'pers' && persTab(c)}
      {edit && <CadreDialog c={c} onClose={() => setEdit(false)} />}
      {m.dutyDlg && fnShown(state.settings, 'cadre.duty') && (
        <DutyPersonDialog c={c} onClose={() => m.setDutyDlg(false)} />
      )}
      {stFor && <StatusDialog c={c} abs={stFor.abs} apal={stFor.apal} onClose={() => setStFor(null)} />}
      {del && deleteDialog(m, c, onClose)}
      {leave && <CadreLeaveDialog cid={cid} name={rankTxt(c) + ' ' + c.last} onClose={() => setLeave(false)} />}
    </Sheet>
  );
}

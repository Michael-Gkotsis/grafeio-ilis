// The tab «Στρατόπεδο» of Υπηρεσίες: no drawing yet, a locked one, or the sketch of the camp.
//
// Purpose: `CampTab` = the four states of the locked file, the head buttons of the sketch and its windows.
// Does NOT: draw (ui/CampDraw.tsx) or say who is at a place (ui/CampDay.tsx).
// Owner layer: renderer/widgets/camp. Why: the day shown here is the duty day that runs now, so it is kept apart from
//   the day of the page until the user goes to a seat.
// Covering test: test/camp-screen.test.ts.
import { useState } from 'react';
import { CampPrint } from '../../../features/camp-print';
import type { CampChoice } from '../../../../core/camp/links';
import type { CampPlan } from '../../../../core/camp/types';
import type { ISODate } from '../../../../core/lib/dates';
import { dutyStartOf } from '../../../../core/model/settingsAccess';
import { useNav, useStore } from '../../../shared/model';
import { Button, Dialog, MoreMenu, Select, useToast } from '../../../shared/ui';
import { useMedia } from '../../../shared/ui/useMedia';
import { campDayNow } from '../model/draw';
import { useCamp } from '../model/useCamp';
import { paperSvg } from '../model/paperSvg';
import { CampDay } from './CampDay';
import { ChangeCodeDialog, FirstDialog, LockForm } from './CodeDialogs';
import { OpenFileDialog } from './OpenFileDialog';

export interface CampTabProps {
  /** False = the seats of that day cannot change here (a past day that is not unlocked). */
  canPick: (day: ISODate) => boolean;
  /** Opens the seat window of that day. */
  onPick: (day: ISODate, seat: string) => void;
  /** Goes to «Θέσεις» of that day. */
  onSeats: (day: ISODate) => void;
}

function Empty({ onDraw, onFile }: { onDraw: () => void; onFile: () => void }) {
  return (
    <div className="camp__empty">
      <p className="camp__text">Το στρατόπεδο δεν έχει σχέδιο ακόμα.</p>
      <div className="camp__links">
        <Button onClick={onDraw}>Σχεδίασέ το…</Button>
        <Button variant="ghost" onClick={onFile}>
          Άνοιξε από αρχείο…
        </Button>
      </div>
    </div>
  );
}

function DeleteDialog({ name, onClose, onDelete }: { name: string; onClose: () => void; onDelete: () => void }) {
  return (
    <Dialog
      role="alertdialog"
      title={`Διαγραφή του σχεδίου «${name}»`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={onDelete}>
            Διαγραφή
          </Button>
        </>
      }
    >
      <p className="camp__text">Το σχέδιο σβήνεται και δεν γυρίζει πίσω.</p>
    </Dialog>
  );
}

interface HeadProps {
  plan: CampPlan;
  plans: CampPlan[];
  onPlan: (id: string) => void;
  onDraw: (id: string) => void;
  onLock: () => void;
  onPrint: () => void;
  onAsk: (what: 'delete' | 'code' | 'file') => void;
}

// The buttons of the head row of the sketch.
function Actions({ plan, plans, onPlan, onDraw, onLock, onPrint, onAsk }: HeadProps) {
  const saveFile = useSaveFile();
  // why: the head row stays one line, so the picture keeps its height; the rarer buttons go into the menu first
  const lockInMenu = useMedia('(max-width: 1299px)');
  const drawInMenu = useMedia('(max-width: 1199px)');
  const printInMenu = useMedia('(max-width: 1099px)');
  const draw = () => onDraw(plan.id);
  const moved = [
    ...(lockInMenu ? [{ key: 'lock', label: 'Κλείδωσε', onClick: onLock }] : []),
    ...(drawInMenu ? [{ key: 'edit', label: 'Σχεδίαση', onClick: draw }] : []),
    ...(printInMenu ? [{ key: 'print', label: 'Εκτύπωση…', onClick: onPrint }] : []),
  ];
  return (
    <>
      {plans.length > 1 && (
        <Select aria-label="Σχέδιο" value={plan.id} onChange={(e) => onPlan(e.target.value)}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      )}
      {!printInMenu && (
        <Button variant="outline" onClick={onPrint}>
          Εκτύπωση…
        </Button>
      )}
      {!drawInMenu && (
        <Button variant="outline" onClick={draw}>
          Σχεδίαση
        </Button>
      )}
      {!lockInMenu && (
        <Button variant="outline" onClick={onLock}>
          Κλείδωσε
        </Button>
      )}
      <MoreMenu
        sections={[
          ...(moved.length ? [{ key: 'moved', rows: moved }] : []),
          { key: 'draw', rows: [{ key: 'new', label: 'Νέο σχέδιο', onClick: () => onDraw('new') }] },
          {
            key: 'file',
            rows: [
              { key: 'save', label: 'Αποθήκευση σε αρχείο…', onClick: () => void saveFile() },
              { key: 'load', label: 'Άνοιξε από αρχείο…', onClick: () => onAsk('file') },
            ],
          },
          {
            key: 'code',
            rows: [{ key: 'code', label: 'Άλλαξε κωδικό…', onClick: () => onAsk('code') }],
          },
          {
            key: 'delete',
            rows: [{ key: 'delete', label: 'Διαγραφή του σχεδίου…', danger: true, onClick: () => onAsk('delete') }],
          },
        ]}
      />
    </>
  );
}

// «Αποθήκευση σε αρχείο…»: one toast, with no folder and no name; nothing when the file dialog was closed.
function useSaveFile() {
  const toast = useToast();
  return async () => {
    const r = await window.api.campExport();
    if (!r) return;
    if (r.ok) toast({ text: 'Το σχέδιο αποθηκεύτηκε σε αρχείο. Ανοίγει με τον κωδικό του.' });
    else toast({ text: r.error, tone: 'bad' });
  };
}

// The day shown: at the start the duty day that runs now.
function useRunningDay() {
  const { state, today } = useStore();
  return useState(() => {
    const now = new Date();
    return campDayNow(today, now.getHours() * 60 + now.getMinutes(), dutyStartOf(state.settings));
  });
}

/** The part of Υπηρεσίες under the tab «Στρατόπεδο». */
export function CampTab({ canPick, onPick, onSeats }: CampTabProps) {
  const nav = useNav();
  const { camp, error, reload, save, lock } = useCamp();
  const [day, setDay] = useRunningDay();
  const [ask, setAsk] = useState<'first' | 'delete' | 'code' | 'print' | 'file' | null>(null);
  const draw = (planId: string, choice?: CampChoice) =>
    nav.set({ campDraw: planId, ...(choice && { campPlace: `${choice.t}:${choice.id}` }) });
  if (camp.state === 'loading') return null;
  const problem = error && (
    <p className="camp__error" role="alert">
      {error}
    </p>
  );
  const fromFile = ask === 'file' && (
    <OpenFileDialog
      onClose={() => setAsk(null)}
      onDone={async (id) => {
        setAsk(null);
        nav.set({ campPlan: id });
        await reload();
      }}
    />
  );
  const plan =
    camp.state === 'open' ? (camp.plans.find((p) => p.id === nav.params.campPlan) ?? camp.plans[0]) : undefined;
  if (camp.state !== 'open' || !plan)
    return (
      <div className="camp">
        {problem}
        {camp.state === 'locked' ? (
          <LockForm onOpen={reload} onFile={() => setAsk('file')} />
        ) : (
          <Empty onDraw={() => (camp.state === 'none' ? setAsk('first') : draw('new'))} onFile={() => setAsk('file')} />
        )}
        {ask === 'first' && <FirstDialog onClose={() => setAsk(null)} onMade={() => draw('new')} />}
        {fromFile}
      </div>
    );
  const drop = async () => {
    setAsk(null);
    if (await save(camp.plans.filter((p) => p.id !== plan.id))) nav.set({ campPlan: undefined });
  };
  return (
    <div className="camp camp--open">
      {problem}
      <CampDay
        plan={plan}
        plans={camp.plans}
        date={day}
        onDate={setDay}
        actions={
          <Actions
            plan={plan}
            plans={camp.plans}
            onPlan={(id) => nav.set({ campPlan: id })}
            onDraw={draw}
            onLock={() => void lock()}
            onPrint={() => setAsk('print')}
            onAsk={setAsk}
          />
        }
        onPick={canPick(day) ? (seat) => onPick(day, seat) : undefined}
        onSeats={() => onSeats(day)}
        onPlace={(choice) => draw(plan.id, choice)}
      />
      {ask === 'delete' && <DeleteDialog name={plan.name} onClose={() => setAsk(null)} onDelete={() => void drop()} />}
      {ask === 'code' && <ChangeCodeDialog onClose={() => setAsk(null)} />}
      {fromFile}
      <CampPrint
        open={ask === 'print'}
        draw={paperSvg}
        plans={camp.plans}
        planId={plan.id}
        day={day}
        onClose={() => setAsk(null)}
      />
    </div>
  );
}

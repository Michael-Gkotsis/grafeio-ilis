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
import { Button, Dialog, MoreMenu, Select } from '../../../shared/ui';
import { useMedia } from '../../../shared/ui/useMedia';
import { campDayNow } from '../model/draw';
import { useCamp } from '../model/useCamp';
import { paperSvg } from '../model/paperSvg';
import { CampDay } from './CampDay';
import { ChangeCodeDialog, FirstDialog, LockForm } from './CodeDialogs';

export interface CampTabProps {
  /** False = the seats of that day cannot change here (a past day that is not unlocked). */
  canPick: (day: ISODate) => boolean;
  /** Opens the seat window of that day. */
  onPick: (day: ISODate, seat: string) => void;
  /** Goes to «Θέσεις» of that day. */
  onSeats: (day: ISODate) => void;
}

function Empty({ onDraw }: { onDraw: () => void }) {
  return (
    <div className="camp__empty">
      <p className="camp__text">Το στρατόπεδο δεν έχει σχέδιο ακόμα.</p>
      <Button onClick={onDraw}>Σχεδίασέ το…</Button>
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
  onAsk: (what: 'delete' | 'code') => void;
}

// The buttons of the head row of the sketch.
function Actions({ plan, plans, onPlan, onDraw, onLock, onPrint, onAsk }: HeadProps) {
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

/** The part of Υπηρεσίες under the tab «Στρατόπεδο». */
export function CampTab({ canPick, onPick, onSeats }: CampTabProps) {
  const { state, today } = useStore();
  const nav = useNav();
  const { camp, error, reload, save, lock } = useCamp();
  const [day, setDay] = useState(() => {
    const now = new Date();
    return campDayNow(today, now.getHours() * 60 + now.getMinutes(), dutyStartOf(state.settings));
  });
  const [ask, setAsk] = useState<'first' | 'delete' | 'code' | 'print' | null>(null);
  const draw = (planId: string, choice?: CampChoice) =>
    nav.set({ campDraw: planId, ...(choice && { campPlace: `${choice.t}:${choice.id}` }) });
  if (camp.state === 'loading') return null;
  const problem = error && (
    <p className="camp__error" role="alert">
      {error}
    </p>
  );
  if (camp.state === 'none')
    return (
      <div className="camp">
        {problem}
        <Empty onDraw={() => setAsk('first')} />
        {ask === 'first' && <FirstDialog onClose={() => setAsk(null)} onMade={() => draw('new')} />}
      </div>
    );
  if (camp.state === 'locked')
    return (
      <div className="camp">
        {problem}
        <LockForm onOpen={reload} />
      </div>
    );
  const plan = camp.plans.find((p) => p.id === nav.params.campPlan) ?? camp.plans[0];
  if (!plan)
    return (
      <div className="camp">
        {problem}
        <Empty onDraw={() => draw('new')} />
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

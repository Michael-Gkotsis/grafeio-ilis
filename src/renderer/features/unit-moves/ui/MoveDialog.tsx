// The «Κίνηση δύναμης» dialog of the soldier card (unit mode).
// Purpose: `MoveDialog`: a soldier leaves the strength (μετάθεση, απόσπαση, απόλυση, other) or comes back, today or on
//   a later day, with an optional return day.
// Does NOT: apply the move (the `addMove` command does, and `applyMoves` on the day it falls due).
// Owner layer: renderer/features/unit-moves. Why: a unit has soldiers that come and go every week.
// Covering test: test/unit-moves.test.ts.
import { useMemo, useState } from 'react';
import { heldOf, itemsTxt } from '../../../../core/assets/assets';
import { addDays, dm, dow, type ISODate } from '../../../../shared/dates';
import type { Move, Person } from '../../../../shared/domain';
import { openStay } from '../../../../core/people/unitMode';
import { RkName, rkShort } from '../../../entities/person';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Alert, Button, DateField, Dialog, Segmented, Why, useToast, type ValueEvent } from '../../../shared/ui';
import { WHY_LBL, moveNote, moveToast, moveTxt } from '../model/moveText';
import { rememberWhy, useMoveWhy, whyStays } from '../model/useMoveWhy';
import { useMoveSeats } from '../model/useMoveSeats';
import type { MoveSeat } from '../../../../core/people/moveSeats';
import { MovesHistory } from './MovesHistory';
import { useAwayLine } from './useAwayLine';

/** Props of `MoveDialog`. */
export interface MoveDialogProps {
  p: Person;
  onClose: () => void;
  /** From the «Ημερολόγιο μήνα» (main #463): the days of the span and the reason to pick first (`calMoveInit`). */
  init?: { on: ISODate; back: ISODate; why?: string };
}

const DIRS = [
  { value: 'out' as const, label: 'Φεύγει από τη δύναμη' },
  { value: 'in' as const, label: 'Ξαναμπαίνει στη δύναμη' },
];

/** The «Λόγος» buttons, with a text box for «Άλλο…». */
function WhyField({ w }: { w: ReturnType<typeof useMoveWhy> }) {
  return (
    <div className="field">
      <span className="field__label">Λόγος</span>
      <Segmented value={w.why} onChange={w.setWhy} items={w.whys.map((x) => ({ value: x, label: WHY_LBL[x] || x }))} />
      {w.why === 'ΑΛΛΟ' && (
        <>
          <input
            className="ui-input"
            aria-label="Λόγος"
            data-autofocus=""
            placeholder="π.χ. ΝΟΣΟΚΟΜΕΙΟ"
            value={w.other}
            onChange={(e) => w.setOther(e.target.value)}
          />
          <label className="ui-checkrow">
            <input
              type="checkbox"
              className="ui-check"
              checked={w.remember}
              disabled={w.known}
              onChange={(e) => w.setRemember(e.target.checked)}
            />{' '}
            {w.known ? 'Υπάρχει ήδη στη λίστα «Λόγοι κίνησης»' : 'Πρόσθεσέ το στη λίστα «Λόγοι κίνησης»'}
          </label>
        </>
      )}
    </div>
  );
}

/** Where, from when and (for a move out) the return day. */
function WhenFields(a: {
  dir: 'out' | 'in';
  today: ISODate;
  where: string;
  setWhere: (v: string) => void;
  on: ISODate;
  setOn: (v: ISODate) => void;
  back: string;
  setBack: (v: string) => void;
}) {
  return (
    <div className="field-row">
      <div className="field">
        <label className="field__label" htmlFor="mv-wh">
          Πού
        </label>
        <input
          id="mv-wh"
          className="ui-input"
          placeholder={a.dir === 'out' ? 'π.χ. ΣΣΕ' : 'π.χ. από πού'}
          value={a.where}
          onChange={(e) => a.setWhere(e.target.value)}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="mv-on">
          Από
        </label>
        <DateField
          id="mv-on"
          className="ui-input"
          max={addDays(a.today, 366)}
          value={a.on}
          onChange={(e: ValueEvent) => e.target.value && a.setOn(e.target.value)}
        />
      </div>
      {a.dir === 'out' && (
        <div className="field">
          <label className="field__label" htmlFor="mv-bk">
            Επιστρέφει (αν ξέρεις)
          </label>
          <DateField
            id="mv-bk"
            className="ui-input"
            min={addDays(a.on, 1)}
            max={addDays(a.today, 730)}
            value={a.back}
            onChange={(e: ValueEvent) => a.setBack(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}

/** The ⚠ that lists the duty seats the move empties (Michael 4/12, Q3). */
function SeatsAlert({ seats }: { seats: MoveSeat[] }) {
  return (
    <Alert tone="warn">
      <div>
        Θα αδειάσουν {seats.length} {seats.length === 1 ? 'θέση' : 'θέσεις'} υπηρεσίας:{' '}
        {seats.map((x) => dow(x.date) + ' ' + dm(x.date) + ' · ' + x.label).join(', ')}. Μετά την αποθήκευση θα σου
        προταθεί αντικαταστάτης στις Υπηρεσίες.
      </div>
    </Alert>
  );
}

/** Items charged to him stay charged when he goes out of the strength. */
function heldWarn(items: string) {
  return (
    <Alert tone="warn">
      <span>
        Έχει χρεωμένα στο Μητρώο: <b>{items}</b>. Αν βγει εκτός δύναμης θα μείνουν χρεωμένα σε άτομο εκτός δύναμης (δεν
        ξεχρεώνονται μόνα τους).
      </span>
    </Alert>
  );
}

/**
 * Adds a move of strength for one soldier.
 * @decision Michael 13/11: a move on a later day waits and applies by itself on that day.
 */
export function MoveDialog({ p, onClose, init }: MoveDialogProps) {
  const { state, run, today } = useStore();
  const toast = useToast();
  const w = useMoveWhy(state, init?.why);
  const { reason } = w;
  const pend = (p.moves || []).filter((m: Move) => !m.done);
  // a move reason kept him in the strength (main #428): the dialog opens on the return, which closes his status
  const stay = openStay(state, p);
  const [dir, setDir] = useState<'out' | 'in'>(p.active && !stay ? 'out' : 'in');
  const [where, setWhere] = useState('');
  const [on, setOn] = useState<ISODate>(init?.on || today);
  const [back, setBack] = useState<string>(init?.back || '');
  // a secondment stays in the strength as absent (status «Σε απόσπαση»)
  const aps = dir === 'out' && reason.toUpperCase() === 'ΑΠΟΣΠΑΣΗ';
  // a reason that keeps him in the strength (Ρυθμίσεις › Λίστες › Λόγοι κίνησης, main #428)
  const stays = dir === 'out' && !aps && whyStays(state, w);
  // what is charged to the person in the register and stays charged to a person out of the strength (not handed in by itself)
  const held = useMemo(
    () => (dir === 'out' && !aps && !stays ? heldOf(state, [p.id]) : []),
    [state.people, state.assets, state.cadreList, state.settings, p.id, dir, aps, stays],
  );
  const away = useAwayLine({ state, pid: p.id, reason, stays: aps || stays, on, back });
  const fresh = w.why === 'ΑΛΛΟ' && !w.known;
  const shown = (fn: string) => fnShown(state.settings, fn);
  const open = { hkai: shown('hkai'), guard: shown('guard'), outs: shown('outs') };
  const note = { dir, on, back, today, aps, stays, reason, fresh, lists: state.settings.lists, stay: stay?.m };
  const info = moveNote({ ...note, open });
  const miss =
    dir === 'out' && !reason
      ? 'Λείπει: Λόγος'
      : back && back <= on
        ? 'Η επιστροφή πρέπει να είναι μετά την ημέρα που φεύγει'
        : '';
  const { seats, actions } = useMoveSeats(state, { pid: p.id, dir, why: reason, where, on, back }, miss, today);
  const save = async () => {
    const out = dir === 'out';
    // a new «Άλλο…» reason that the list keeps goes into «Λόγοι κίνησης» first, so the move counts as it says (main #428)
    if (out && w.why === 'ΑΛΛΟ' && w.remember && reason && !w.known && !(await run(rememberWhy(state, reason), false)))
      return;
    const move = { pid: p.id, dir, why: out ? reason : undefined, where: where.trim() || undefined, on };
    const cmd = { t: 'addMove' as const, ...move, ...away.mark, back: out && back ? back : undefined };
    if (!(await run(cmd, false))) return;
    toast({
      text: rkShort(p) + moveToast(dir, on, today, aps, stays ? reason : ''),
      // «Βρες αντικαταστάτη» leads to «Υπηρεσίες»
      ...(open.guard && actions.length ? { actions } : {}),
    });
    onClose();
  };
  const footer = (
    <>
      <Why text={miss} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button disabled={!!miss} why={miss} onClick={save}>
        Αποθήκευση κίνησης
      </Button>
    </>
  );
  return (
    <Dialog title="Κίνηση δύναμης" description={<RkName p={p} />} onClose={onClose} footer={footer}>
      <div className="field">
        <Segmented value={dir} onChange={setDir} items={DIRS} />
      </div>
      {dir === 'out' && <WhyField w={w} />}
      <WhenFields {...{ dir, today, where, setWhere, on, setOn, back, setBack }} />
      <div className="note">{info}</div>
      {away.line}
      {open.guard && seats.length > 0 && <SeatsAlert seats={seats} />}
      {shown('weapons') && held.length > 0 && heldWarn(itemsTxt(held[0].rows, 8))}
      {pend.length > 0 && (
        <Alert tone="warn">
          <span>Έχει ήδη προγραμματισμένη κίνηση: {pend.map(moveTxt).join(' · ')}</span>
        </Alert>
      )}
      <MovesHistory p={p} />
    </Dialog>
  );
}

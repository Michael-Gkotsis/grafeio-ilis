// The «Κίνηση δύναμης» dialog of the soldier card (unit mode).
// Purpose: `MoveDialog`: a soldier leaves the strength (μετάθεση, απόσπαση, απόλυση, other) or comes back, today or on
//   a later day, with an optional return day.
// Does NOT: apply the move (the `addMove` command does, and `applyMoves` on the day it falls due).
// Owner layer: renderer/features/unit-moves. Why: a unit has soldiers that come and go every week.
// Covering test: test/unit-moves.test.ts.
import { useState } from 'react';
import { addDays, type ISODate } from '../../../../shared/dates';
import type { Move, Person } from '../../../../shared/domain';
import { RkName, rkShort } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Alert, Button, DateField, Dialog, Segmented, Why, useToast, type ValueEvent } from '../../../shared/ui';
import { WHYS, WHY_LBL, moveInfo, moveToast, moveTxt } from '../model/moveText';
import { MovesHistory } from './MovesHistory';

/** Props of `MoveDialog`. */
export interface MoveDialogProps {
  p: Person;
  onClose: () => void;
}

const DIRS = [
  { value: 'out' as const, label: 'Φεύγει από τη δύναμη' },
  { value: 'in' as const, label: 'Ξαναμπαίνει στη δύναμη' },
];

/** The «Λόγος» buttons, with a text box for «Άλλο…». */
function WhyField(a: { why: string; setWhy: (v: string) => void; other: string; setOther: (v: string) => void }) {
  return (
    <div className="field">
      <span className="field__label">Λόγος</span>
      <Segmented value={a.why} onChange={a.setWhy} items={WHYS.map((w) => ({ value: w, label: WHY_LBL[w] }))} />
      {a.why === 'ΑΛΛΟ' && (
        <input
          className="ui-input"
          aria-label="Λόγος"
          data-autofocus=""
          placeholder="π.χ. ΝΟΣΟΚΟΜΕΙΟ"
          value={a.other}
          onChange={(e) => a.setOther(e.target.value)}
        />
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

/**
 * Adds a move of strength for one soldier.
 * @decision Michael 13/11: a move on a later day waits and applies by itself on that day.
 */
export function MoveDialog({ p, onClose }: MoveDialogProps) {
  const { run, today } = useStore();
  const toast = useToast();
  const pend = (p.moves || []).filter((m: Move) => !m.done);
  const [dir, setDir] = useState<'out' | 'in'>(p.active ? 'out' : 'in');
  const [why, setWhy] = useState('ΜΕΤΑΘΕΣΗ');
  const [other, setOther] = useState('');
  const [where, setWhere] = useState('');
  const [on, setOn] = useState<ISODate>(today);
  const [back, setBack] = useState('');
  const reason = why === 'ΑΛΛΟ' ? other.trim() : why;
  const miss =
    dir === 'out' && !reason
      ? 'Λείπει: Λόγος'
      : back && back <= on
        ? 'Η επιστροφή πρέπει να είναι μετά την ημέρα που φεύγει'
        : '';
  const save = async () => {
    const out = dir === 'out';
    const move = { pid: p.id, dir, why: out ? reason : undefined, where: where.trim() || undefined, on };
    if (!(await run({ t: 'addMove', ...move, back: out && back ? back : undefined }, false))) return;
    toast({ text: rkShort(p) + moveToast(dir, on, today) });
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
      {dir === 'out' && <WhyField why={why} setWhy={setWhy} other={other} setOther={setOther} />}
      <WhenFields {...{ dir, today, where, setWhere, on, setOn, back, setBack }} />
      <div className="note">{moveInfo(dir, on, back, today)}</div>
      {pend.length > 0 && (
        <Alert tone="warn">
          <span>Έχει ήδη προγραμματισμένη κίνηση: {pend.map(moveTxt).join(' · ')}</span>
        </Alert>
      )}
      <MovesHistory p={p} />
    </Dialog>
  );
}
